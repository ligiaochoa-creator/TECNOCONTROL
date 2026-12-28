const pool = require('../../config/db');

const SELECT_CLIENTES_VEHICULOS = `
  SELECT
    c.id_cliente,
    c.documento,
    c.nombres,
    c.apellidos,
    c.telefono,
    c.correo,
    v.id_vehiculo,
    v.placa,
    v.marca,
    v.linea,
    v.modelo,
    o.id_orden_serv,
    o.fecha_ingreso,
    o.diagnostico,
    es.estado AS estado_servicio
  FROM cliente c
  LEFT JOIN cliente_vehiculo cv ON cv.id_cliente = c.id_cliente AND cv.estado = 'ACTIVO'
  LEFT JOIN vehiculo v ON v.id_vehiculo = cv.id_vehiculo
  LEFT JOIN orden_servicio o ON o.id_cliente = c.id_cliente AND o.id_vehiculo = v.id_vehiculo
  LEFT JOIN estado_servicio es ON es.id_estado = o.id_estado
`;

async function listar(req, res) {
  try {
    const [rows] = await pool.query(`${SELECT_CLIENTES_VEHICULOS} ORDER BY c.id_cliente DESC, v.id_vehiculo DESC, o.fecha_ingreso DESC`);
    const clientes = new Map();

    for (const row of rows) {
      if (!clientes.has(row.id_cliente)) {
        clientes.set(row.id_cliente, {
          id: row.id_cliente,
          documento: row.documento,
          nombres: row.nombres,
          apellidos: row.apellidos,
          cliente: `${row.nombres} ${row.apellidos}`.trim(),
          telefono: row.telefono || '',
          correo: row.correo || '',
          vehiculos: new Map(),
        });
      }

      if (row.id_vehiculo) {
        const cliente = clientes.get(row.id_cliente);
        if (!cliente.vehiculos.has(row.id_vehiculo)) {
          cliente.vehiculos.set(row.id_vehiculo, {
            id: row.id_vehiculo,
            placa: row.placa,
            marca: row.marca,
            linea: row.linea,
            modelo: row.modelo,
            historial: [],
          });
        }
        if (row.id_orden_serv) {
          cliente.vehiculos.get(row.id_vehiculo).historial.push({
            id: row.id_orden_serv,
            fecha: row.fecha_ingreso,
            servicio: row.diagnostico || 'Servicio registrado',
            estado: row.estado_servicio || 'Sin estado',
          });
        }
      }
    }

    const resultado = [...clientes.values()].map((cliente) => ({
      ...cliente,
      vehiculos: [...cliente.vehiculos.values()],
    }));
    return res.json({ clientes: resultado });
  } catch (error) {
    console.error('Error al listar clientes y vehículos:', error);
    return res.status(500).json({ error: 'No fue posible consultar clientes y vehículos.' });
  }
}

async function buscarClientes(req, res) {
  try {
    const termino = String(req.query.q || '').trim();
    if (termino.length < 2) {
      return res.json({ clientes: [] });
    }

    const patron = `%${termino}%`;
    const [rows] = await pool.query(
      `SELECT id_cliente AS id, documento, nombres, apellidos, telefono, correo
       FROM cliente
       WHERE CAST(documento AS CHAR) LIKE ?
          OR CONCAT(nombres, ' ', apellidos) LIKE ?
          OR nombres LIKE ?
          OR apellidos LIKE ?
       ORDER BY nombres ASC, apellidos ASC
       LIMIT 10`,
      [patron, patron, patron, patron]
    );

    const clientes = rows.map((row) => ({
      ...row,
      cliente: `${row.nombres} ${row.apellidos}`.trim(),
    }));

    return res.json({ clientes });
  } catch (error) {
    console.error('Error al buscar clientes:', error);
    return res.status(500).json({ error: 'No fue posible buscar clientes.' });
  }
}

async function listarVehiculosPorCliente(req, res) {
  try {
    const idCliente = Number(req.params.id);
    if (!Number.isInteger(idCliente) || idCliente <= 0) {
      return res.status(400).json({ error: 'Identificador de cliente no válido.' });
    }

    const [cliente] = await pool.query(
      'SELECT id_cliente FROM cliente WHERE id_cliente = ? LIMIT 1',
      [idCliente]
    );
    if (!cliente.length) {
      return res.status(404).json({ error: 'El cliente indicado no existe.' });
    }

    const [vehiculos] = await pool.query(
      `SELECT v.id_vehiculo AS id, v.placa, v.marca, v.linea, v.modelo
       FROM cliente_vehiculo cv
       INNER JOIN vehiculo v ON v.id_vehiculo = cv.id_vehiculo
       WHERE cv.id_cliente = ? AND cv.estado = 'ACTIVO'
       ORDER BY v.placa ASC`,
      [idCliente]
    );

    return res.json({ vehiculos });
  } catch (error) {
    console.error('Error al consultar vehículos del cliente:', error);
    return res.status(500).json({ error: 'No fue posible consultar los vehículos del cliente.' });
  }
}

async function crearCliente(req, res) {
  try {
    const documento = String(req.body?.documento || '').trim();
    const nombres = String(req.body?.nombres || '').trim();
    const apellidos = String(req.body?.apellidos || '').trim();
    const telefono = String(req.body?.telefono || '').trim() || null;
    const correo = String(req.body?.correo || '').trim().toLowerCase() || null;

    if (!documento || !/^\d+$/.test(documento) || !nombres || !apellidos) {
      return res.status(400).json({ error: 'Documento numérico, nombres y apellidos son obligatorios.' });
    }
    if (Number(documento) > 2147483647) {
      return res.status(400).json({ error: 'El documento supera la capacidad del campo actual en la base de datos.' });
    }

    const [existente] = await pool.query('SELECT id_cliente FROM cliente WHERE documento = ? LIMIT 1', [Number(documento)]);
    if (existente.length) return res.status(409).json({ error: 'Ya existe un cliente con ese documento.' });

    const [result] = await pool.query(
      'INSERT INTO cliente (documento, nombres, apellidos, telefono, correo) VALUES (?, ?, ?, ?, ?)',
      [Number(documento), nombres, apellidos, telefono, correo]
    );
    return res.status(201).json({
      cliente: { id: result.insertId, documento, nombres, apellidos, cliente: `${nombres} ${apellidos}`, telefono: telefono || '', correo: correo || '', vehiculos: [] },
      message: 'Cliente registrado correctamente.',
    });
  } catch (error) {
    console.error('Error al crear cliente:', error);
    return res.status(500).json({ error: 'No fue posible registrar el cliente.' });
  }
}

async function crearVehiculo(req, res) {
  const conn = await pool.getConnection();
  try {
    const idCliente = Number(req.body?.id_cliente);
    const placa = String(req.body?.placa || '').trim().toUpperCase();
    const marca = String(req.body?.marca || '').trim();
    const linea = String(req.body?.linea || '').trim();
    const modelo = Number(req.body?.modelo);

    if (!Number.isInteger(idCliente) || idCliente <= 0 || !placa || !marca || !linea || !Number.isInteger(modelo) || modelo < 1900 || modelo > 2100) {
      return res.status(400).json({ error: 'Selecciona un cliente e ingresa placa, marca, línea y año válido.' });
    }
    if (marca.length > 20) return res.status(400).json({ error: 'La marca no puede superar 20 caracteres según la estructura actual de la BD.' });

    await conn.beginTransaction();
    const [cliente] = await conn.query('SELECT id_cliente FROM cliente WHERE id_cliente = ? LIMIT 1', [idCliente]);
    if (!cliente.length) {
      await conn.rollback();
      return res.status(404).json({ error: 'El cliente seleccionado no existe.' });
    }

    const [duplicado] = await conn.query('SELECT id_vehiculo FROM vehiculo WHERE UPPER(placa) = ? LIMIT 1', [placa]);
    if (duplicado.length) {
      await conn.rollback();
      return res.status(409).json({ error: 'Ya existe un vehículo registrado con esa placa.' });
    }

    const [insertVehiculo] = await conn.query(
      'INSERT INTO vehiculo (placa, marca, linea, modelo) VALUES (?, ?, ?, ?)',
      [placa, marca, linea, modelo]
    );
    await conn.query(
      "INSERT INTO cliente_vehiculo (id_cliente, id_vehiculo, estado) VALUES (?, ?, 'ACTIVO')",
      [idCliente, insertVehiculo.insertId]
    );
    await conn.commit();

    return res.status(201).json({
      vehiculo: { id: insertVehiculo.insertId, id_cliente: idCliente, placa, marca, linea, modelo, historial: [] },
      message: 'Vehículo asociado al cliente correctamente.',
    });
  } catch (error) {
    await conn.rollback();
    console.error('Error al crear vehículo:', error);
    return res.status(500).json({ error: 'No fue posible registrar el vehículo.' });
  } finally {
    conn.release();
  }
}

module.exports = { listar, buscarClientes, listarVehiculosPorCliente, crearCliente, crearVehiculo };
