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
  REGISTRADA: 'Pendiente',
  EN_DIAGNOSTICO: 'En proceso',
  EN_REPARACION: 'En proceso',
  PENDIENTE_DE_REPUESTOS: 'En proceso',
  FINALIZADA: 'Finalizada',
  ENTREGADA: 'Finalizada',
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

    if (rol === 'técnico' || rol === 'tecnico') {
      if (userId === null) {
        return res.status(403).json({ error: 'Usuario técnico sin identificador válido' });
      }
      sql += `
        WHERE EXISTS (
          SELECT 1
          FROM servicio_tecnico stf
          WHERE stf.id_orden_serv = o.id_orden_serv
            AND stf.id_usuario = ?
            AND stf.estado_asignacion = 'ACTIVA'
        )
      `;
      params.push(userId);
    }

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
      estado = 'REGISTRADA',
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

    let codigoEstado = resolverEstadoBD(estado, 'REGISTRADA');
    if (!codigoEstado) {
      await conn.rollback();
      return res.status(400).json({ error: 'Estado de orden no válido' });
    }
    if (codigoEstado === 'ANULADA') {
      codigoEstado = 'REGISTRADA';
    }

    const estadoRow = await obtenerIdEstadoPorCodigo(codigoEstado);
    if (!estadoRow) {
      await conn.rollback();
      return res.status(400).json({ error: `No existe el estado '${codigoEstado}' en estado_servicio` });
    }

    const rawTecnico = tecnico_asignado_id ?? tecnicoAsignadoId ?? null;
    const tecnicoId =
      rawTecnico === null || rawTecnico === '' ? null : Number(rawTecnico);

    if (tecnicoId !== null && Number.isNaN(tecnicoId)) {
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

    if (codigoNuevo === 'ANULADA') {
      if (rol !== 'administrador') {
        return res.status(403).json({ error: 'Solo Administrador puede anular órdenes' });
      }
    } else if (rol === 'administrador') {
      // Permitido
    } else if (rol === 'técnico' || rol === 'tecnico') {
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

    if (codigoNuevo === 'ANULADA') {
      await pool.query(
        `UPDATE orden_servicio
         SET id_estado = ?, fecha_anulacion = NOW(), motivo_anulacion = ?
         WHERE id_orden_serv = ?`,
        [
          estadoRow.id_estado,
          motivo_anulacion ? String(motivo_anulacion).trim() : 'Anulada por administración',
          idOrden,
        ]
      );
    } else if (codigoNuevo === 'FINALIZADA' || codigoNuevo === 'ENTREGADA') {
      await pool.query(
        `UPDATE orden_servicio
         SET id_estado = ?, fecha_finalizacion = COALESCE(fecha_finalizacion, NOW())
         WHERE id_orden_serv = ?`,
        [estadoRow.id_estado, idOrden]
      );
    } else {
      await pool.query(
        'UPDATE orden_servicio SET id_estado = ? WHERE id_orden_serv = ?',
        [estadoRow.id_estado, idOrden]
      );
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

module.exports = {
  listarOrdenes,
  crearOrden,
  actualizarEstado,
};