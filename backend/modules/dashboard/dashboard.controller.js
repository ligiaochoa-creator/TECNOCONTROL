const pool = require('../../config/db');

const normalizarRol = (rol) => String(rol || '').trim().toLowerCase();

const obtenerResumenDashboard = async (req, res) => {
  try {
    const rol = normalizarRol(req.user?.nombre_rol);
    const esTecnico = rol === 'técnico' || rol === 'tecnico';
    const idUsuario = Number(req.user?.id_usuario);

    if (esTecnico && (!Number.isInteger(idUsuario) || idUsuario <= 0)) {
      return res.status(403).json({ status: 'ERROR', message: 'Usuario técnico sin identificador válido.' });
    }

    const periodoSolicitado = String(req.query.periodo || '30');
    const diasPeriodo = ['7', '30', '90', '365'].includes(periodoSolicitado)
      ? Number(periodoSolicitado)
      : 30;
    const estadoFiltro = String(req.query.estado || '').trim().toUpperCase();
    const tecnicoSolicitado = Number(req.query.tecnicoId);

    const condiciones = ['os.fecha_ingreso >= DATE_SUB(CURDATE(), INTERVAL ? DAY)'];
    const parametros = [diasPeriodo];

    if (esTecnico) {
      condiciones.push(`EXISTS (
        SELECT 1 FROM servicio_tecnico stf
        WHERE stf.id_orden_serv = os.id_orden_serv
          AND stf.id_usuario = ?
      )`);
      parametros.push(idUsuario);
    } else if (Number.isInteger(tecnicoSolicitado) && tecnicoSolicitado > 0) {
      condiciones.push(`EXISTS (
        SELECT 1 FROM servicio_tecnico stf
        WHERE stf.id_orden_serv = os.id_orden_serv
          AND stf.id_usuario = ? AND stf.estado_asignacion = 'ACTIVA'
      )`);
      parametros.push(tecnicoSolicitado);
    }

    if (estadoFiltro) {
      condiciones.push('es.estado = ?');
      parametros.push(estadoFiltro);
    }

    const whereAnalitica = condiciones.join(' AND ');
    const [ordenesPorEstado] = await pool.query(`
      SELECT es.estado, COUNT(os.id_orden_serv) AS total
      FROM estado_servicio es
      LEFT JOIN orden_servicio os ON os.id_estado = es.id_estado
        AND os.fecha_ingreso >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
        ${esTecnico ? `AND EXISTS (
          SELECT 1 FROM servicio_tecnico stf
          WHERE stf.id_orden_serv = os.id_orden_serv AND stf.id_usuario = ?
        )` : Number.isInteger(tecnicoSolicitado) && tecnicoSolicitado > 0 ? `AND EXISTS (
          SELECT 1 FROM servicio_tecnico stf
          WHERE stf.id_orden_serv = os.id_orden_serv AND stf.id_usuario = ? AND stf.estado_asignacion = 'ACTIVA'
        )` : ''}
        ${estadoFiltro ? 'AND es.estado = ?' : ''}
      GROUP BY es.id_estado, es.estado
      ORDER BY es.id_estado
    `, [diasPeriodo, ...(esTecnico ? [idUsuario] : Number.isInteger(tecnicoSolicitado) && tecnicoSolicitado > 0 ? [tecnicoSolicitado] : []), ...(estadoFiltro ? [estadoFiltro] : [])]);

    const [indicadoresRows] = await pool.query(`
      SELECT
        SUM(es.estado IN ('REGISTRADA', 'EN_DIAGNOSTICO', 'EN_REPARACION', 'PENDIENTE_DE_REPUESTOS', 'FINALIZADA')) AS totalOrdenes,
        SUM(es.estado = 'REGISTRADA') AS registradas,
        SUM(es.estado = 'EN_DIAGNOSTICO') AS diagnostico,
        SUM(es.estado = 'EN_REPARACION') AS reparacion,
        SUM(es.estado = 'PENDIENTE_DE_REPUESTOS') AS pendientesRepuestos,
        SUM(es.estado = 'FINALIZADA') AS listasEntrega,
        SUM(es.estado = 'ENTREGADA') AS entregadas,
        SUM(es.estado = 'ANULADA') AS anuladas
      FROM orden_servicio os
      INNER JOIN estado_servicio es ON es.id_estado = os.id_estado
      WHERE ${whereAnalitica}
    `, parametros);

    // Las alertas operativas no se limitan por periodo: un vehículo antiguo no debe desaparecer del radar.
    const condicionesTecnico = esTecnico
      ? 'AND EXISTS (SELECT 1 FROM servicio_tecnico stf WHERE stf.id_orden_serv = os.id_orden_serv AND stf.id_usuario = ?)'
      : '';
    const paramsTecnico = esTecnico ? [idUsuario] : [];

    const [vehiculosListos] = await pool.query(`
      SELECT os.id_orden_serv AS numeroOrden, v.placa, v.marca, v.linea,
             TRIM(CONCAT_WS(' ', c.nombres, c.apellidos)) AS cliente,
             c.telefono, os.fecha_finalizacion,
             DATEDIFF(NOW(), COALESCE(os.fecha_finalizacion, os.fecha_ingreso)) AS diasListo,
             TRIM(CONCAT_WS(' ', u.nombres, u.apellidos)) AS tecnico
      FROM orden_servicio os
      INNER JOIN estado_servicio es ON es.id_estado = os.id_estado
      INNER JOIN vehiculo v ON v.id_vehiculo = os.id_vehiculo
      INNER JOIN cliente c ON c.id_cliente = os.id_cliente
      LEFT JOIN (
        SELECT st1.id_orden_serv, MAX(st1.id_servicio_tecnico) AS id_servicio_tecnico
        FROM servicio_tecnico st1
        WHERE st1.estado_asignacion = 'FINALIZADA'
        GROUP BY st1.id_orden_serv
      ) stx ON stx.id_orden_serv = os.id_orden_serv
      LEFT JOIN servicio_tecnico st ON st.id_servicio_tecnico = stx.id_servicio_tecnico
      LEFT JOIN usuarios u ON u.id_usuario = st.id_usuario
      WHERE es.estado = 'FINALIZADA' ${condicionesTecnico}
      ORDER BY os.fecha_finalizacion ASC, os.id_orden_serv ASC
      LIMIT 10
    `, paramsTecnico);

    const [alertasDemora] = await pool.query(`
      SELECT os.id_orden_serv AS numeroOrden, v.placa, v.marca, v.linea,
             TRIM(CONCAT_WS(' ', c.nombres, c.apellidos)) AS cliente,
             es.estado,
             COALESCE(ult.fecha_registro, os.fecha_ingreso) AS desdeEstado,
             DATEDIFF(NOW(), COALESCE(ult.fecha_registro, os.fecha_ingreso)) AS diasEnEstado,
             COALESCE(NULLIF(TRIM(CONCAT_WS(' ', u.nombres, u.apellidos)), ''), 'Sin técnico asignado') AS tecnico
      FROM orden_servicio os
      INNER JOIN estado_servicio es ON es.id_estado = os.id_estado
      INNER JOIN vehiculo v ON v.id_vehiculo = os.id_vehiculo
      INNER JOIN cliente c ON c.id_cliente = os.id_cliente
      LEFT JOIN servicio_tecnico st ON st.id_orden_serv = os.id_orden_serv AND st.estado_asignacion = 'ACTIVA'
      LEFT JOIN usuarios u ON u.id_usuario = st.id_usuario
      LEFT JOIN (
        SELECT h.id_orden_serv, h.estado_nuevo, MAX(h.fecha_registro) AS fecha_registro
        FROM historial_orden h
        WHERE h.tipo_evento = 'CAMBIO_ESTADO'
        GROUP BY h.id_orden_serv, h.estado_nuevo
      ) ult ON ult.id_orden_serv = os.id_orden_serv AND ult.estado_nuevo = es.estado
      WHERE es.estado IN ('EN_DIAGNOSTICO', 'EN_REPARACION', 'PENDIENTE_DE_REPUESTOS')
        AND DATEDIFF(NOW(), COALESCE(ult.fecha_registro, os.fecha_ingreso)) >= 7
        ${condicionesTecnico}
      ORDER BY diasEnEstado DESC, os.fecha_ingreso ASC
      LIMIT 10
    `, paramsTecnico);

    const [conteosOperativos] = await pool.query(`
      SELECT
        SUM(es.estado = 'FINALIZADA') AS vehiculosListos,
        SUM(es.estado IN ('EN_DIAGNOSTICO', 'EN_REPARACION', 'PENDIENTE_DE_REPUESTOS')
          AND DATEDIFF(NOW(), COALESCE(ult.fecha_registro, os.fecha_ingreso)) >= 7) AS ordenesDemoradas
      FROM orden_servicio os
      INNER JOIN estado_servicio es ON es.id_estado = os.id_estado
      LEFT JOIN (
        SELECT h.id_orden_serv, h.estado_nuevo, MAX(h.fecha_registro) AS fecha_registro
        FROM historial_orden h
        WHERE h.tipo_evento = 'CAMBIO_ESTADO'
        GROUP BY h.id_orden_serv, h.estado_nuevo
      ) ult ON ult.id_orden_serv = os.id_orden_serv AND ult.estado_nuevo = es.estado
      WHERE es.estado <> 'ANULADA' ${condicionesTecnico}
    `, paramsTecnico);

    const [ordenesRecientes] = await pool.query(`
      SELECT os.id_orden_serv AS numeroOrden, v.placa, v.marca, v.linea,
             TRIM(CONCAT_WS(' ', c.nombres, c.apellidos)) AS cliente,
             es.estado,
             TRIM(CONCAT_WS(' ', u.nombres, u.apellidos)) AS tecnico,
             os.fecha_ingreso
      FROM orden_servicio os
      INNER JOIN cliente c ON c.id_cliente = os.id_cliente
      INNER JOIN vehiculo v ON v.id_vehiculo = os.id_vehiculo
      INNER JOIN estado_servicio es ON es.id_estado = os.id_estado
      LEFT JOIN servicio_tecnico st ON st.id_orden_serv = os.id_orden_serv AND st.estado_asignacion = 'ACTIVA'
      LEFT JOIN usuarios u ON u.id_usuario = st.id_usuario
      WHERE ${whereAnalitica}
      ORDER BY os.fecha_ingreso DESC, os.id_orden_serv DESC
      LIMIT 8
    `, parametros);

    const [tecnicos] = esTecnico ? [[]] : await pool.query(`
      SELECT u.id_usuario AS id,
             TRIM(CONCAT_WS(' ', u.nombres, u.apellidos)) AS nombre
      FROM usuarios u
      INNER JOIN rol r ON r.id_rol = u.id_rol
      WHERE u.estado = 'ACTIVO' AND r.nombre_rol = 'Técnico'
      ORDER BY u.nombres, u.apellidos
    `);

    const [tecnicoCarga] = await pool.query(`
      SELECT TRIM(CONCAT_WS(' ', u.nombres, u.apellidos)) AS tecnico,
             COUNT(DISTINCT os.id_orden_serv) AS ordenesActivas
      FROM servicio_tecnico st
      INNER JOIN usuarios u ON u.id_usuario = st.id_usuario
      INNER JOIN orden_servicio os ON os.id_orden_serv = st.id_orden_serv
      INNER JOIN estado_servicio es ON es.id_estado = os.id_estado
      WHERE st.estado_asignacion = 'ACTIVA'
        AND es.estado IN ('EN_DIAGNOSTICO', 'EN_REPARACION', 'PENDIENTE_DE_REPUESTOS')
        ${esTecnico ? 'AND st.id_usuario = ?' : Number.isInteger(tecnicoSolicitado) && tecnicoSolicitado > 0 ? 'AND st.id_usuario = ?' : ''}
      GROUP BY st.id_usuario, u.nombres, u.apellidos
      ORDER BY ordenesActivas DESC, tecnico ASC
    `, esTecnico ? [idUsuario] : Number.isInteger(tecnicoSolicitado) && tecnicoSolicitado > 0 ? [tecnicoSolicitado] : []);

    const indicadores = indicadoresRows[0] || {};
    const total = Number(indicadores.totalOrdenes) || 0;

    return res.status(200).json({
      status: 'OK',
      data: {
        indicadores: {
          totalOrdenes: total,
          ordenesPendientes: Number(indicadores.registradas) || 0,
          enDiagnostico: Number(indicadores.diagnostico) || 0,
          enReparacion: Number(indicadores.reparacion) || 0,
          pendientesRepuestos: Number(indicadores.pendientesRepuestos) || 0,
          listasEntrega: Number(indicadores.listasEntrega) || 0,
          entregadas: Number(indicadores.entregadas) || 0,
          anuladas: Number(indicadores.anuladas) || 0,
          vehiculosListosTotal: Number(conteosOperativos[0]?.vehiculosListos) || 0,
          alertasDemoraTotal: Number(conteosOperativos[0]?.ordenesDemoradas) || 0,
        },
        ordenesPorEstado: ordenesPorEstado.map((item) => ({ estado: item.estado, total: Number(item.total) })),
        vehiculosListos,
        alertasDemora,
        ordenesRecientes,
        cargaTecnicos: tecnicoCarga,
        filtros: { tecnicos, periodo: diasPeriodo, estado: estadoFiltro },
      },
    });
  } catch (error) {
    console.error('Error al consultar el Dashboard:', error.message);
    return res.status(500).json({ status: 'ERROR', message: 'No fue posible obtener la información del Dashboard.' });
  }
};

module.exports = { obtenerResumenDashboard };
