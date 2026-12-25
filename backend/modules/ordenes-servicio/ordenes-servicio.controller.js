const pool = require('../../config/db');

const MAPA_ESTADO_A_BD = {
  pendiente: 'REGISTRADA',
  registrada: 'REGISTRADA',
  en_diagnostico: 'EN_DIAGNOSTICO',
  'en diagnóstico': 'EN_DIAGNOSTICO',
  'en diagnostico': 'EN_DIAGNOSTICO',
  'en proceso': 'EN_REPARACION',
  en_proceso: 'EN_REPARACION',
  en_reparacion: 'EN_REPARACION',
  'en reparación': 'EN_REPARACION',
  'en reparacion': 'EN_REPARACION',
  pendiente_de_repuestos: 'PENDIENTE_DE_REPUESTOS',
  'pendiente de repuestos': 'PENDIENTE_DE_REPUESTOS',
  finalizada: 'FINALIZADA',
  entregada: 'ENTREGADA',
  anulada: 'ANULADA',
};

const MAPA_ESTADO_A_UI = {
  REGISTRADA: 'Registrada',
  EN_DIAGNOSTICO: 'En diagnóstico',
  EN_REPARACION: 'En reparación',
  PENDIENTE_DE_REPUESTOS: 'Pendiente de repuestos',
  FINALIZADA: 'Finalizada',
  ENTREGADA: 'Entregada',
  ANULADA: 'Anulada',
};

function normalizarRol(rol) {
  return String(rol || '').trim().toLowerCase();
}

function obtenerRolUsuario(req) {
  return req.user?.nombre_rol ?? req.user?.rol ?? '';
}

function obtenerIdUsuario(req) {
  const id = req.user?.id_usuario ?? req.user?.id;
  const num = Number(id);
  return Number.isNaN(num) ? null : num;
}

function resolverEstadoBD(estadoEntrada, fallback = 'REGISTRADA') {
  if (!estadoEntrada) return fallback;
  const clave = String(estadoEntrada).trim().toLowerCase();
  return MAPA_ESTADO_A_BD[clave] || null;
}

async function obtenerIdEstadoPorCodigo(codigoEstado) {
  const [rows] = await pool.query(
    'SELECT id_estado, estado FROM estado_servicio WHERE UPPER(estado) = UPPER(?) LIMIT 1',
    [codigoEstado]
  );
  return rows.length ? rows[0] : null;
}

const SELECT_ORDENES_BASE = `
  SELECT
    o.id_orden_serv AS id,
    COALESCE(v.placa, '') AS placa,
    TRIM(CONCAT(COALESCE(c.nombres, ''), ' ', COALESCE(c.apellidos, ''))) AS cliente,
    c.documento AS documentoCliente,
    COALESCE(o.diagnostico, '') AS diagnostico,
    es.estado AS estadoCodigo,
    COALESCE(es.estado, 'REGISTRADA') AS estado,
    st.id_usuario AS tecnicoAsignadoId,
    COALESCE(
      NULLIF(TRIM(CONCAT(COALESCE(u.nombres, ''), ' ', COALESCE(u.apellidos, ''))), ''),
      u.correo,
      ''
    ) AS tecnicoAsignadoNombre,
    o.fecha_ingreso
  FROM orden_servicio o
  INNER JOIN cliente c ON c.id_cliente = o.id_cliente
  LEFT JOIN vehiculo v ON v.id_vehiculo = o.id_vehiculo
  INNER JOIN estado_servicio es ON es.id_estado = o.id_estado
  LEFT JOIN servicio_tecnico st
    ON st.id_orden_serv = o.id_orden_serv
   AND st.estado_asignacion = 'ACTIVA'
  LEFT JOIN usuarios u ON u.id_usuario = st.id_usuario
`;

function formatearOrden(row) {
  if (!row) return row;
  const codigo = String(row.estadoCodigo || row.estado || '').toUpperCase();
  return {
    ...row,
    estadoCodigo: codigo,
    estado: MAPA_ESTADO_A_UI[codigo] || codigo,
  };
}

async function listarOrdenes(req, res) {
  try {
    const rol = normalizarRol(obtenerRolUsuario(req));
    const userId = obtenerIdUsuario(req);

    let sql = SELECT_ORDENES_BASE;
    const params = [];

    const condiciones = [];
    if (rol === 'técnico' || rol === 'tecnico') {
      if (userId === null) return res.status(403).json({ error: 'Usuario técnico sin identificador válido' });
      condiciones.push(`EXISTS (SELECT 1 FROM servicio_tecnico stf WHERE stf.id_orden_serv = o.id_orden_serv AND stf.id_usuario = ?)`);
      params.push(userId);
    }
    const { numero, placa, cliente, estado, fechaDesde, fechaHasta } = req.query;
    if (numero && /^\d+$/.test(String(numero))) { condiciones.push('o.id_orden_serv = ?'); params.push(Number(numero)); }
    if (placa) { condiciones.push('UPPER(v.placa) LIKE UPPER(?)'); params.push(`%${String(placa).trim()}%`); }
    if (cliente) { condiciones.push(`(CAST(c.documento AS CHAR) LIKE ? OR CONCAT_WS(' ', c.nombres, c.apellidos) LIKE ?)`); params.push(`%${cliente}%`, `%${cliente}%`); }
    if (estado) { condiciones.push('es.estado = ?'); params.push(String(estado).toUpperCase()); }
    if (fechaDesde) { condiciones.push('DATE(o.fecha_ingreso) >= ?'); params.push(fechaDesde); }
    if (fechaHasta) { condiciones.push('DATE(o.fecha_ingreso) <= ?'); params.push(fechaHasta); }
    if (condiciones.length) sql += ` WHERE ${condiciones.join(' AND ')}`;
    sql += ' ORDER BY o.id_orden_serv DESC';

    const [rows] = await pool.query(sql, params);
    return res.status(200).json({ ordenes: rows.map(formatearOrden) });
  } catch (error) {
    console.error('Error al listar órdenes:', error);
    return res.status(500).json({ error: 'Error interno al consultar órdenes' });
  }
}

async function resolverClienteId(conn, { id_cliente, idCliente, cliente }) {
  const rawId = id_cliente ?? idCliente;
  if (rawId !== undefined && rawId !== null && String(rawId).trim() !== '') {
    const id = Number(rawId);
    if (Number.isNaN(id) || id <= 0) return { error: 'id_cliente no válido' };
    const [rows] = await conn.query('SELECT id_cliente FROM cliente WHERE id_cliente = ? LIMIT 1', [id]);
    return rows.length ? { id: rows[0].id_cliente } : { error: 'El cliente indicado no existe' };
  }

  const texto = String(cliente || '').trim();
  if (!texto) return { error: 'Debes indicar id_cliente o cliente' };

  if (/^\d+$/.test(texto)) {
    const [byDoc] = await conn.query('SELECT id_cliente FROM cliente WHERE documento = ? LIMIT 1', [Number(texto)]);
    if (byDoc.length) return { id: byDoc[0].id_cliente };
  }

  const [byName] = await conn.query(
    `SELECT id_cliente
     FROM cliente
     WHERE LOWER(TRIM(CONCAT(nombres, ' ', apellidos))) = LOWER(?)
        OR LOWER(nombres) LIKE LOWER(?)
     LIMIT 1`,
    [texto, `%${texto}%`]
  );
  if (byName.length) return { id: byName[0].id_cliente };

  return { error: `No se encontró el cliente "${texto}". Créalo primero en Clientes y vehículos.` };
}

async function resolverVehiculoId(conn, { id_vehiculo, idVehiculo, placa }) {
  const rawId = id_vehiculo ?? idVehiculo;
  if (rawId !== undefined && rawId !== null && String(rawId).trim() !== '') {
    const id = Number(rawId);
    if (Number.isNaN(id) || id <= 0) return { error: 'id_vehiculo no válido' };
    const [rows] = await conn.query('SELECT id_vehiculo FROM vehiculo WHERE id_vehiculo = ? LIMIT 1', [id]);
    return rows.length ? { id: rows[0].id_vehiculo } : { error: 'El vehículo indicado no existe' };
  }

  const placaNorm = String(placa || '').trim().toUpperCase();
  if (!placaNorm) return { error: 'Debes indicar id_vehiculo o placa' };

  const [rows] = await conn.query(
    'SELECT id_vehiculo FROM vehiculo WHERE UPPER(placa) = ? LIMIT 1',
    [placaNorm]
  );
  if (rows.length) return { id: rows[0].id_vehiculo };

  return { error: `No se encontró el vehículo con placa "${placaNorm}". Regístralo primero en Clientes y vehículos.` };
}

async function crearOrden(req, res) {
  const conn = await pool.getConnection();
  try {
    const body = req.body || {};
    const {
      diagnostico,
      observaciones,
      tecnico_asignado_id,
      tecnicoAsignadoId,
    } = body;

    await conn.beginTransaction();

    const clienteRes = await resolverClienteId(conn, body);
    if (clienteRes.error) {
      await conn.rollback();
      return res.status(400).json({ error: clienteRes.error });
    }

    const vehiculoRes = await resolverVehiculoId(conn, body);
    if (vehiculoRes.error) {
      await conn.rollback();
      return res.status(400).json({ error: vehiculoRes.error });
    }

    // La orden solo puede asociar un vehículo activo del cliente seleccionado.
    const [relacionValida] = await conn.query(
      `SELECT 1
       FROM cliente_vehiculo
       WHERE id_cliente = ? AND id_vehiculo = ? AND estado = 'ACTIVO'
       LIMIT 1`,
      [clienteRes.id, vehiculoRes.id]
    );
    if (!relacionValida.length) {
      await conn.rollback();
      return res.status(400).json({
        error: 'El vehículo seleccionado no está asociado actualmente a este cliente.',
      });
    }

    // Toda orden nueva comienza en REGISTRADA. Los cambios posteriores
    // se realizan mediante el endpoint de actualización con autorización.
    const codigoEstado = 'REGISTRADA';

    const estadoRow = await obtenerIdEstadoPorCodigo(codigoEstado);
    if (!estadoRow) {
      await conn.rollback();
      return res.status(400).json({ error: `No existe el estado '${codigoEstado}' en estado_servicio` });
    }

    const rawTecnico = tecnico_asignado_id ?? tecnicoAsignadoId ?? null;
    const tecnicoId =
      rawTecnico === null || rawTecnico === '' ? null : Number(rawTecnico);
    const rolSolicitante = normalizarRol(obtenerRolUsuario(req));

    if (tecnicoId !== null && rolSolicitante !== 'administrador') {
      await conn.rollback();
      return res.status(403).json({ error: 'Solo Administrador puede asignar técnicos.' });
    }
    if (tecnicoId !== null && (!Number.isInteger(tecnicoId) || tecnicoId <= 0)) {
      await conn.rollback();
      return res.status(400).json({ error: 'ID de técnico asignado no válido' });
    }

    const [result] = await conn.query(
      `INSERT INTO orden_servicio
        (id_cliente, id_vehiculo, id_estado, fecha_ingreso, diagnostico, observaciones, precio_mano_obra)
       VALUES (?, ?, ?, NOW(), ?, ?, 0.00)`,
      [
        clienteRes.id,
        vehiculoRes.id,
        estadoRow.id_estado,
        diagnostico ? String(diagnostico).trim() : null,
        observaciones ? String(observaciones).trim() : null,
      ]
    );

    const ordenId = result.insertId;

    await conn.query(
      `INSERT INTO historial_orden
        (id_orden_serv, tipo_evento, estado_anterior, estado_nuevo, observacion, id_usuario)
       VALUES (?, 'CAMBIO_ESTADO', NULL, ?, ?, ?)`,
      [ordenId, 'REGISTRADA', 'Orden de servicio creada.', obtenerIdUsuario(req)]
    );

    if (tecnicoId !== null) {
      await conn.query(
        `INSERT INTO servicio_tecnico
          (id_usuario, id_orden_serv, fecha_asignacion, estado_asignacion)
         VALUES (?, ?, NOW(), 'ACTIVA')`,
        [tecnicoId, ordenId]
      );
    }

    await conn.commit();

    const [rows] = await pool.query(
      `${SELECT_ORDENES_BASE} WHERE o.id_orden_serv = ?`,
      [ordenId]
    );

    return res.status(201).json({ orden: formatearOrden(rows[0]) });
  } catch (error) {
    await conn.rollback();
    if (error?.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        error: 'El técnico ya tiene una asignación activa o existe un registro duplicado.',
      });
    }
    console.error('Error al crear orden:', error);
    return res.status(500).json({ error: 'Error interno al crear la orden' });
  } finally {
    conn.release();
  }
}

async function actualizarEstado(req, res) {
  try {
    const idOrden = Number(req.params.id);
    const { estado, motivo_anulacion } = req.body || {};

    if (Number.isNaN(idOrden)) {
      return res.status(400).json({ error: 'ID de orden no válido' });
    }

    const codigoNuevo = resolverEstadoBD(estado, null);
    if (!codigoNuevo) {
      return res.status(400).json({ error: 'Estado no válido' });
    }

    const [rows] = await pool.query(
      `SELECT
        o.id_orden_serv,
        es.estado AS estado_actual
       FROM orden_servicio o
       INNER JOIN estado_servicio es ON es.id_estado = o.id_estado
       WHERE o.id_orden_serv = ?`,
      [idOrden]
    );

    if (!rows.length) {
      return res.status(404).json({ error: 'Orden no encontrada' });
    }

    const orden = rows[0];
    const rol = normalizarRol(obtenerRolUsuario(req));
    const userId = obtenerIdUsuario(req);

    if (orden.estado_actual === 'ANULADA') {
      return res.status(403).json({ error: 'Una orden anulada no se puede modificar' });
    }
    if (orden.estado_actual === 'ENTREGADA' && codigoNuevo !== 'ENTREGADA') {
      return res.status(409).json({ error: 'Una orden entregada no puede cambiar de estado.' });
    }
    if (orden.estado_actual === 'FINALIZADA' && !['FINALIZADA', 'ENTREGADA'].includes(codigoNuevo)) {
      return res.status(409).json({ error: 'Una orden finalizada solo puede pasar a ENTREGADA.' });
    }

    if (codigoNuevo === 'ANULADA') {
      return res.status(400).json({
        error: 'La anulación debe realizarse mediante la operación específica de anulación.'
      });
    }

    if (rol === 'administrador') {
      // El Administrador puede actualizar el ciclo de vida de cualquier orden.
    } else if (rol === 'técnico' || rol === 'tecnico') {
      if (!['EN_DIAGNOSTICO', 'EN_REPARACION', 'PENDIENTE_DE_REPUESTOS', 'FINALIZADA'].includes(codigoNuevo)) {
        return res.status(403).json({ error: 'El Técnico no puede aplicar ese estado a la orden.' });
      }
      if (userId === null) {
        return res.status(403).json({ error: 'Usuario técnico sin identificador válido' });
      }
      const [asignacion] = await pool.query(
        `SELECT 1
         FROM servicio_tecnico
         WHERE id_orden_serv = ?
           AND id_usuario = ?
           AND estado_asignacion = 'ACTIVA'
         LIMIT 1`,
        [idOrden, userId]
      );
      if (!asignacion.length) {
        return res.status(403).json({ error: 'Solo puedes actualizar órdenes asignadas a ti' });
      }
    } else {
      return res.status(403).json({ error: 'Tu rol no tiene permiso para actualizar órdenes' });
    }

    const estadoRow = await obtenerIdEstadoPorCodigo(codigoNuevo);
    if (!estadoRow) {
      return res.status(400).json({ error: `No existe el estado '${codigoNuevo}' en estado_servicio` });
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      if (codigoNuevo === 'FINALIZADA') {
        await conn.query(
          `UPDATE orden_servicio
           SET id_estado = ?, fecha_finalizacion = COALESCE(fecha_finalizacion, NOW())
           WHERE id_orden_serv = ?`,
          [estadoRow.id_estado, idOrden]
        );
        await conn.query(
          `UPDATE servicio_tecnico
           SET estado_asignacion = 'FINALIZADA', fecha_finalizacion = COALESCE(fecha_finalizacion, NOW())
           WHERE id_orden_serv = ? AND estado_asignacion = 'ACTIVA'`,
          [idOrden]
        );
      } else if (codigoNuevo === 'ENTREGADA') {
        await conn.query(
          `UPDATE orden_servicio
           SET id_estado = ?,
               fecha_finalizacion = COALESCE(fecha_finalizacion, NOW()),
               fecha_entrega = COALESCE(fecha_entrega, NOW())
           WHERE id_orden_serv = ?`,
          [estadoRow.id_estado, idOrden]
        );
      } else {
        await conn.query(
          'UPDATE orden_servicio SET id_estado = ? WHERE id_orden_serv = ?',
          [estadoRow.id_estado, idOrden]
        );
      }
      await conn.query(
        `INSERT INTO historial_orden
          (id_orden_serv, tipo_evento, estado_anterior, estado_nuevo, observacion, id_usuario)
         VALUES (?, 'CAMBIO_ESTADO', ?, ?, NULL, ?)`,
        [idOrden, orden.estado_actual, codigoNuevo, userId]
      );
      await conn.commit();
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }

    const [actualizadas] = await pool.query(
      `${SELECT_ORDENES_BASE} WHERE o.id_orden_serv = ?`,
      [idOrden]
    );

    return res.status(200).json({ orden: formatearOrden(actualizadas[0]) });
  } catch (error) {
    console.error('Error al actualizar estado:', error);
    return res.status(500).json({ error: 'Error interno al actualizar la orden' });
  }
}

async function anularOrden(req, res) {
  const idOrden = Number(req.params.id);
  const motivo = String(req.body?.motivoAnulacion ?? req.body?.motivo_anulacion ?? '').trim();

  if (!Number.isInteger(idOrden) || idOrden <= 0) {
    return res.status(400).json({ error: 'ID de orden no válido.' });
  }
  if (!motivo) {
    return res.status(400).json({ error: 'El motivo de anulación es obligatorio.' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [ordenes] = await conn.query(
      `SELECT o.id_orden_serv, es.estado
       FROM orden_servicio o
       INNER JOIN estado_servicio es ON es.id_estado = o.id_estado
       WHERE o.id_orden_serv = ?
       FOR UPDATE`,
      [idOrden]
    );
    if (!ordenes.length) {
      await conn.rollback();
      return res.status(404).json({ error: 'Orden no encontrada.' });
    }
    if (ordenes[0].estado === 'ANULADA') {
      await conn.rollback();
      return res.status(409).json({ error: 'La orden ya se encuentra anulada.' });
    }
    if (['FINALIZADA', 'ENTREGADA'].includes(ordenes[0].estado)) {
      await conn.rollback();
      return res.status(409).json({ error: 'No se puede anular una orden finalizada o entregada.' });
    }

    const estadoAnulada = await obtenerIdEstadoPorCodigo('ANULADA');
    if (!estadoAnulada) {
      await conn.rollback();
      return res.status(500).json({ error: 'No está configurado el estado ANULADA.' });
    }

    await conn.query(
      `UPDATE servicio_tecnico
       SET estado_asignacion = 'CANCELADA',
           fecha_finalizacion = NOW(),
           actividad_realizada = CONCAT(
             COALESCE(actividad_realizada, ''),
             CASE WHEN COALESCE(actividad_realizada, '') = '' THEN '' ELSE '\n' END,
             'Asignación cancelada por anulación de la orden: ', ?
           )
       WHERE id_orden_serv = ? AND estado_asignacion = 'ACTIVA'`,
      [motivo, idOrden]
    );
    await conn.query(
      `UPDATE orden_servicio
       SET id_estado = ?, fecha_anulacion = NOW(), motivo_anulacion = ?
       WHERE id_orden_serv = ?`,
      [estadoAnulada.id_estado, motivo, idOrden]
    );
    await conn.query(
      `INSERT INTO historial_orden
        (id_orden_serv, tipo_evento, estado_anterior, estado_nuevo, observacion, id_usuario)
       VALUES (?, 'CAMBIO_ESTADO', ?, 'ANULADA', ?, ?)`,
      [idOrden, ordenes[0].estado, motivo, obtenerIdUsuario(req)]
    );
    await conn.commit();

    const [actualizadas] = await pool.query(
      `${SELECT_ORDENES_BASE} WHERE o.id_orden_serv = ?`,
      [idOrden]
    );
    return res.status(200).json({ orden: formatearOrden(actualizadas[0]), message: 'Orden anulada correctamente.' });
  } catch (error) {
    await conn.rollback();
    console.error('Error al anular orden:', error);
    return res.status(500).json({ error: 'No fue posible anular la orden.' });
  } finally {
    conn.release();
  }
}

async function listarAsignaciones(req, res) {
  const idOrden = Number(req.params.id);
  if (!Number.isInteger(idOrden) || idOrden <= 0) {
    return res.status(400).json({ error: 'ID de orden no válido.' });
  }
  try {
    const rol = normalizarRol(obtenerRolUsuario(req));
    const userId = obtenerIdUsuario(req);
    if (rol !== 'administrador' && !(rol === 'técnico' || rol === 'tecnico')) {
      return res.status(403).json({ error: 'No tienes permiso para consultar asignaciones.' });
    }
    if (rol !== 'administrador') {
      const [propia] = await pool.query(
        `SELECT 1 FROM servicio_tecnico
         WHERE id_orden_serv = ? AND id_usuario = ? LIMIT 1`,
        [idOrden, userId]
      );
      if (!propia.length) return res.status(403).json({ error: 'Solo puedes consultar el historial de tus órdenes asignadas.' });
    }
    const [rows] = await pool.query(
      `SELECT st.id_servicio_tecnico, st.id_orden_serv, st.id_usuario,
              CONCAT_WS(' ', u.nombres, u.apellidos) AS tecnico,
              st.fecha_asignacion, st.fecha_finalizacion,
              st.actividad_realizada, st.estado_asignacion
       FROM servicio_tecnico st
       INNER JOIN usuarios u ON u.id_usuario = st.id_usuario
       WHERE st.id_orden_serv = ?
       ORDER BY st.fecha_asignacion ASC, st.id_servicio_tecnico ASC`,
      [idOrden]
    );
    return res.json({ asignaciones: rows });
  } catch (error) {
    console.error('Error al consultar historial de asignaciones:', error);
    return res.status(500).json({ error: 'No fue posible consultar las asignaciones.' });
  }
}

async function asignarTecnico(req, res) {
  const idOrden = Number(req.params.id);
  const idUsuario = Number(req.body?.idUsuario ?? req.body?.id_usuario);
  const actividad = String(req.body?.actividadRealizada ?? req.body?.actividad_realizada ?? '').trim() || null;
  const motivoCambio = String(req.body?.motivoCambio ?? req.body?.motivo_cambio ?? '').trim();

  if (!Number.isInteger(idOrden) || idOrden <= 0 || !Number.isInteger(idUsuario) || idUsuario <= 0) {
    return res.status(400).json({ error: 'Debes indicar una orden y un técnico válidos.' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [ordenes] = await conn.query(
      `SELECT o.id_orden_serv, es.estado
       FROM orden_servicio o
       INNER JOIN estado_servicio es ON es.id_estado = o.id_estado
       WHERE o.id_orden_serv = ? FOR UPDATE`,
      [idOrden]
    );
    if (!ordenes.length) {
      await conn.rollback();
      return res.status(404).json({ error: 'Orden no encontrada.' });
    }
    if (['ANULADA', 'FINALIZADA', 'ENTREGADA'].includes(ordenes[0].estado)) {
      await conn.rollback();
      return res.status(409).json({ error: 'No se puede asignar o cambiar el técnico de una orden anulada, finalizada o entregada.' });
    }

    const [tecnicos] = await conn.query(
      `SELECT u.id_usuario
       FROM usuarios u
       INNER JOIN rol r ON r.id_rol = u.id_rol
       WHERE u.id_usuario = ? AND u.estado = 'ACTIVO'
         AND r.nombre_rol = 'Técnico' LIMIT 1`,
      [idUsuario]
    );
    if (!tecnicos.length) {
      await conn.rollback();
      return res.status(400).json({ error: 'La asignación requiere un usuario activo con rol Técnico.' });
    }

    // Bloquea la asignación vigente para permitir una reasignación atómica,
    // conservando el registro anterior en el historial.
    const [asignacionesActivas] = await conn.query(
      `SELECT id_servicio_tecnico, id_usuario
       FROM servicio_tecnico
       WHERE id_orden_serv = ? AND estado_asignacion = 'ACTIVA'
       LIMIT 1 FOR UPDATE`,
      [idOrden]
    );

    const asignacionActual = asignacionesActivas[0] || null;
    if (asignacionActual && Number(asignacionActual.id_usuario) === idUsuario) {
      await conn.rollback();
      return res.status(409).json({ error: 'Ese técnico ya está asignado a esta orden. Selecciona uno diferente.' });
    }

    if (asignacionActual && !motivoCambio) {
      await conn.rollback();
      return res.status(400).json({ error: 'Debes indicar el motivo del cambio de técnico.' });
    }

    if (asignacionActual) {
      const [cierre] = await conn.query(
        `UPDATE servicio_tecnico
         SET estado_asignacion = 'CANCELADA',
             fecha_finalizacion = NOW(),
             actividad_realizada = CONCAT_WS('\n',
               NULLIF(TRIM(actividad_realizada), ''),
               CONCAT('Asignación cerrada por reasignación. Motivo: ', ?)
             )
         WHERE id_servicio_tecnico = ? AND estado_asignacion = 'ACTIVA'`,
        [motivoCambio, asignacionActual.id_servicio_tecnico]
      );
      if (!cierre.affectedRows) {
        await conn.rollback();
        return res.status(409).json({ error: 'La asignación vigente cambió durante la operación. Actualiza las órdenes e inténtalo nuevamente.' });
      }
    }

    const [result] = await conn.query(
      `INSERT INTO servicio_tecnico
        (id_usuario, id_orden_serv, fecha_asignacion, actividad_realizada, estado_asignacion)
       VALUES (?, ?, NOW(), ?, 'ACTIVA')`,
      [idUsuario, idOrden, actividad]
    );
    await conn.commit();

    return res.status(201).json({
      message: asignacionActual ? 'Técnico cambiado correctamente.' : 'Técnico asignado correctamente.',
      reasignacion: Boolean(asignacionActual),
      asignacionAnteriorId: asignacionActual?.id_servicio_tecnico ?? null,
      asignacion: {
        id_servicio_tecnico: result.insertId,
        id_usuario: idUsuario,
        id_orden_serv: idOrden,
        estado_asignacion: 'ACTIVA',
      },
    });
  } catch (error) {
    await conn.rollback();
    if (error?.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'La orden ya tiene una asignación activa. Actualiza la lista e inténtalo nuevamente.' });
    }
    console.error('Error al asignar o cambiar técnico:', error);
    return res.status(500).json({ error: 'No fue posible asignar o cambiar el técnico.' });
  } finally {
    conn.release();
  }
}

async function finalizarAsignacion(req, res) {
  const idAsignacion = Number(req.params.id);
  const actividad = String(req.body?.actividadRealizada ?? req.body?.actividad_realizada ?? '').trim();
  if (!Number.isInteger(idAsignacion) || idAsignacion <= 0) {
    return res.status(400).json({ error: 'ID de asignación no válido.' });
  }
  if (!actividad) {
    return res.status(400).json({ error: 'Debes documentar la actividad realizada al finalizar la asignación.' });
  }
  try {
    const rol = normalizarRol(obtenerRolUsuario(req));
    const userId = obtenerIdUsuario(req);
    const [asignaciones] = await pool.query(
      `SELECT id_usuario FROM servicio_tecnico
       WHERE id_servicio_tecnico = ? AND estado_asignacion = 'ACTIVA' LIMIT 1`,
      [idAsignacion]
    );
    if (!asignaciones.length) {
      return res.status(404).json({ error: 'No se encontró una asignación activa con ese identificador.' });
    }
    if (rol !== 'administrador' && !((rol === 'técnico' || rol === 'tecnico') && Number(asignaciones[0].id_usuario) === userId)) {
      return res.status(403).json({ error: 'Solo el Administrador o el Técnico asignado pueden finalizar esta asignación.' });
    }

    const [result] = await pool.query(
      `UPDATE servicio_tecnico
       SET estado_asignacion = 'FINALIZADA', fecha_finalizacion = NOW(), actividad_realizada = ?
       WHERE id_servicio_tecnico = ? AND estado_asignacion = 'ACTIVA'`,
      [actividad, idAsignacion]
    );
    if (!result.affectedRows) {
      return res.status(409).json({ error: 'La asignación ya fue modificada por otro proceso.' });
    }
    return res.json({ message: 'Asignación finalizada correctamente.' });
  } catch (error) {
    console.error('Error al finalizar asignación:', error);
    return res.status(500).json({ error: 'No fue posible finalizar la asignación.' });
  }
}


async function consultarDetalleOrden(req, res) {
  const idOrden = Number(req.params.id);
  if (!Number.isInteger(idOrden) || idOrden <= 0) return res.status(400).json({ error: 'ID de orden no válido.' });
  try {
    const rol = normalizarRol(obtenerRolUsuario(req));
    const userId = obtenerIdUsuario(req);
    if (rol === 'técnico' || rol === 'tecnico') {
      const [permitida] = await pool.query(
        `SELECT 1 FROM servicio_tecnico WHERE id_orden_serv = ? AND id_usuario = ? LIMIT 1`,
        [idOrden, userId]
      );
      if (!permitida.length) return res.status(403).json({ error: 'No tienes acceso al detalle de esta orden.' });
    }
    const [ordenes] = await pool.query(
      `SELECT o.id_orden_serv AS id, o.fecha_ingreso, o.fecha_finalizacion, o.fecha_entrega,
              o.diagnostico, o.trabajo_realizado, o.observaciones AS observaciones_generales,
              o.precio_mano_obra, o.motivo_anulacion,
              es.estado AS estadoCodigo,
              v.placa, v.marca, v.linea, v.modelo,
              c.id_cliente, c.documento,
              TRIM(CONCAT_WS(' ', c.nombres, c.apellidos)) AS cliente
       FROM orden_servicio o
       INNER JOIN estado_servicio es ON es.id_estado = o.id_estado
       INNER JOIN cliente c ON c.id_cliente = o.id_cliente
       LEFT JOIN vehiculo v ON v.id_vehiculo = o.id_vehiculo
       WHERE o.id_orden_serv = ? LIMIT 1`, [idOrden]
    );
    if (!ordenes.length) return res.status(404).json({ error: 'Orden no encontrada.' });
    const [historial] = await pool.query(
      `SELECT h.id_historial, h.tipo_evento, h.estado_anterior, h.estado_nuevo,
              h.observacion, h.fecha_registro, h.id_usuario,
              TRIM(CONCAT_WS(' ', u.nombres, u.apellidos)) AS usuario
       FROM historial_orden h LEFT JOIN usuarios u ON u.id_usuario = h.id_usuario
       WHERE h.id_orden_serv = ? ORDER BY h.fecha_registro ASC, h.id_historial ASC`, [idOrden]
    );
    const [repuestos] = await pool.query(
      `SELECT r.id_repuesto_cliente, r.descripcion, r.cantidad, r.observaciones,
              r.fecha_recepcion, r.id_usuario,
              TRIM(CONCAT_WS(' ', u.nombres, u.apellidos)) AS recibido_por
       FROM repuestos_cliente r LEFT JOIN usuarios u ON u.id_usuario = r.id_usuario
       WHERE r.id_orden_serv = ? ORDER BY r.fecha_recepcion ASC, r.id_repuesto_cliente ASC`, [idOrden]
    );
    const [asignaciones] = await pool.query(
      `SELECT st.id_servicio_tecnico, st.fecha_asignacion, st.fecha_finalizacion,
              st.actividad_realizada, st.estado_asignacion,
              TRIM(CONCAT_WS(' ', u.nombres, u.apellidos)) AS tecnico
       FROM servicio_tecnico st INNER JOIN usuarios u ON u.id_usuario = st.id_usuario
       WHERE st.id_orden_serv = ? ORDER BY st.fecha_asignacion ASC, st.id_servicio_tecnico ASC`, [idOrden]
    );
    return res.json({ orden: { ...ordenes[0], estado: MAPA_ESTADO_A_UI[ordenes[0].estadoCodigo] || ordenes[0].estadoCodigo }, historial, repuestos, asignaciones });
  } catch (error) {
    console.error('Error al consultar detalle de orden:', error);
    return res.status(500).json({ error: 'No fue posible consultar el detalle de la orden.' });
  }
}

async function agregarObservacion(req, res) {
  const idOrden = Number(req.params.id);
  const observacion = String(req.body?.observacion || '').trim();
  if (!Number.isInteger(idOrden) || idOrden <= 0) return res.status(400).json({ error: 'ID de orden no válido.' });
  if (!observacion) return res.status(400).json({ error: 'La observación es obligatoria.' });
  if (observacion.length > 5000) return res.status(400).json({ error: 'La observación supera el máximo de 5000 caracteres.' });
  const rol = normalizarRol(obtenerRolUsuario(req));
  const userId = obtenerIdUsuario(req);
  if (!['administrador', 'recepcionista', 'técnico', 'tecnico'].includes(rol)) return res.status(403).json({ error: 'Tu rol no puede registrar observaciones.' });
  try {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [ordenes] = await conn.query(
        `SELECT es.estado FROM orden_servicio o INNER JOIN estado_servicio es ON es.id_estado = o.id_estado WHERE o.id_orden_serv = ? FOR UPDATE`, [idOrden]
      );
      if (!ordenes.length) { await conn.rollback(); return res.status(404).json({ error: 'Orden no encontrada.' }); }
      if (['ANULADA', 'ENTREGADA'].includes(ordenes[0].estado)) { await conn.rollback(); return res.status(409).json({ error: 'No se pueden agregar observaciones a una orden anulada o entregada.' }); }
      if (rol === 'técnico' || rol === 'tecnico') {
        const [asig] = await conn.query(`SELECT 1 FROM servicio_tecnico WHERE id_orden_serv = ? AND id_usuario = ? LIMIT 1`, [idOrden, userId]);
        if (!asig.length) { await conn.rollback(); return res.status(403).json({ error: 'Solo puedes documentar órdenes en las que has participado.' }); }
      }
      await conn.query(
        `INSERT INTO historial_orden (id_orden_serv, tipo_evento, estado_anterior, estado_nuevo, observacion, id_usuario)
         VALUES (?, 'OBSERVACION', ?, ?, ?, ?)`,
        [idOrden, ordenes[0].estado, ordenes[0].estado, observacion, userId]
      );
      await conn.commit();
    } catch (error) { await conn.rollback(); throw error; } finally { conn.release(); }
    return res.status(201).json({ message: 'Observación registrada correctamente.' });
  } catch (error) {
    console.error('Error al registrar observación:', error);
    return res.status(500).json({ error: 'No fue posible registrar la observación.' });
  }
}

async function agregarRepuestoCliente(req, res) {
  const idOrden = Number(req.params.id);
  const descripcion = String(req.body?.descripcion || '').trim();
  const cantidad = Number(req.body?.cantidad);
  const observaciones = String(req.body?.observaciones || '').trim() || null;
  if (!Number.isInteger(idOrden) || idOrden <= 0) return res.status(400).json({ error: 'ID de orden no válido.' });
  if (!descripcion || descripcion.length > 200) return res.status(400).json({ error: 'La descripción es obligatoria y admite máximo 200 caracteres.' });
  if (!Number.isInteger(cantidad) || cantidad <= 0) return res.status(400).json({ error: 'La cantidad debe ser un entero mayor que cero.' });
  const rol = normalizarRol(obtenerRolUsuario(req));
  if (!['administrador', 'recepcionista'].includes(rol)) return res.status(403).json({ error: 'Solo Administrador o Recepcionista pueden registrar repuestos recibidos del cliente.' });
  try {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [ordenes] = await conn.query(
        `SELECT es.estado FROM orden_servicio o INNER JOIN estado_servicio es ON es.id_estado = o.id_estado WHERE o.id_orden_serv = ? FOR UPDATE`, [idOrden]
      );
      if (!ordenes.length) { await conn.rollback(); return res.status(404).json({ error: 'Orden no encontrada.' }); }
      if (['ANULADA', 'FINALIZADA', 'ENTREGADA'].includes(ordenes[0].estado)) { await conn.rollback(); return res.status(409).json({ error: 'No se pueden agregar repuestos a una orden finalizada, anulada o entregada.' }); }
      await conn.query(
        `INSERT INTO repuestos_cliente (id_orden_serv, descripcion, cantidad, observaciones, id_usuario)
         VALUES (?, ?, ?, ?, ?)`, [idOrden, descripcion, cantidad, observaciones, obtenerIdUsuario(req)]
      );
      await conn.commit();
    } catch (error) { await conn.rollback(); throw error; } finally { conn.release(); }
    return res.status(201).json({ message: 'Repuesto del cliente registrado correctamente.' });
  } catch (error) {
    console.error('Error al registrar repuesto del cliente:', error);
    return res.status(500).json({ error: 'No fue posible registrar el repuesto.' });
  }
}

module.exports = {
  listarOrdenes,
  crearOrden,
  actualizarEstado,
  anularOrden,
  listarAsignaciones,
  asignarTecnico,
  finalizarAsignacion,
  consultarDetalleOrden,
  agregarObservacion,
  agregarRepuestoCliente,
};