const pool = require('../../config/db');

async function listarServicios(req, res) {
  try {
    const incluirInactivos = String(req.query.incluirInactivos || '').toLowerCase() === 'true';
    const [rows] = await pool.query(
      `SELECT id_servicio, nombre, descripcion, horas_estandar, activo,
              fecha_creacion, fecha_actualizacion
       FROM servicio ${incluirInactivos ? '' : 'WHERE activo = 1'}
       ORDER BY nombre ASC`
    );
    return res.json({ servicios: rows });
  } catch (error) {
    console.error('Error al listar catálogo de servicios:', error);
    return res.status(500).json({ error: 'No fue posible consultar el catálogo de servicios.' });
  }
}

async function crearServicio(req, res) {
  try {
    const { nombre, descripcion = '', horas_estandar, horasEstandar } = req.body || {};
    const nombreLimpio = String(nombre || '').trim();
    const horas = Number(horas_estandar ?? horasEstandar);
    if (!nombreLimpio || nombreLimpio.length > 120 || !Number.isFinite(horas) || horas <= 0) {
      return res.status(400).json({ error: 'Indica un nombre válido y horas estándar mayores que cero.' });
    }
    const [result] = await pool.query(
      `INSERT INTO servicio (nombre, descripcion, horas_estandar, activo)
       VALUES (?, ?, ?, 1)`,
      [nombreLimpio, String(descripcion || '').trim() || null, horas]
    );
    const [rows] = await pool.query('SELECT * FROM servicio WHERE id_servicio = ?', [result.insertId]);
    return res.status(201).json({ servicio: rows[0] });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Ya existe un servicio con ese nombre.' });
    console.error('Error al crear servicio:', error);
    return res.status(500).json({ error: 'No fue posible crear el servicio.' });
  }
}

async function actualizarServicio(req, res) {
  try {
    const id = Number(req.params.id);
    const { nombre, descripcion = '', horas_estandar, horasEstandar, activo } = req.body || {};
    const nombreLimpio = String(nombre || '').trim();
    const horas = Number(horas_estandar ?? horasEstandar);
    if (!Number.isInteger(id) || id <= 0 || !nombreLimpio || nombreLimpio.length > 120 || !Number.isFinite(horas) || horas <= 0) {
      return res.status(400).json({ error: 'Datos inválidos. Verifica nombre y horas estándar.' });
    }
    const activoNormalizado = activo === undefined ? 1 : (activo === true || activo === 1 || activo === '1' ? 1 : 0);
    const [result] = await pool.query(
      `UPDATE servicio SET nombre = ?, descripcion = ?, horas_estandar = ?, activo = ?
       WHERE id_servicio = ?`,
      [nombreLimpio, String(descripcion || '').trim() || null, horas, activoNormalizado, id]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Servicio no encontrado.' });
    const [rows] = await pool.query('SELECT * FROM servicio WHERE id_servicio = ?', [id]);
    return res.json({ servicio: rows[0] });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Ya existe un servicio con ese nombre.' });
    console.error('Error al actualizar servicio:', error);
    return res.status(500).json({ error: 'No fue posible actualizar el servicio.' });
  }
}

async function obtenerConfiguracion(req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT c.id_configuracion, c.tarifa_hora, c.fecha_actualizacion,
              c.actualizado_por,
              CONCAT_WS(' ', u.nombres, u.apellidos) AS actualizado_por_nombre
       FROM configuracion_taller c
       LEFT JOIN usuarios u ON u.id_usuario = c.actualizado_por
       WHERE c.id_configuracion = 1 LIMIT 1`
    );
    if (!rows.length) return res.status(404).json({ error: 'No existe la configuración de tarifa del taller.' });
    return res.json({ configuracion: rows[0] });
  } catch (error) {
    console.error('Error al consultar configuración:', error);
    return res.status(500).json({ error: 'No fue posible consultar la configuración del taller.' });
  }
}

async function actualizarConfiguracion(req, res) {
  try {
    const tarifa = Number(req.body?.tarifa_hora ?? req.body?.tarifaHora);
    if (!Number.isFinite(tarifa) || tarifa <= 0 || tarifa > 9999999999) {
      return res.status(400).json({ error: 'La tarifa por hora debe ser un valor mayor que cero.' });
    }
    const idUsuario = Number(req.user?.id_usuario ?? req.user?.id) || null;
    await pool.query(
      `UPDATE configuracion_taller
       SET tarifa_hora = ?, actualizado_por = ?
       WHERE id_configuracion = 1`,
      [tarifa, idUsuario]
    );
    const [rows] = await pool.query('SELECT * FROM configuracion_taller WHERE id_configuracion = 1');
    return res.json({ configuracion: rows[0], message: 'Tarifa del taller actualizada correctamente.' });
  } catch (error) {
    console.error('Error al actualizar configuración:', error);
    return res.status(500).json({ error: 'No fue posible actualizar la tarifa del taller.' });
  }
}

module.exports = { listarServicios, crearServicio, actualizarServicio, obtenerConfiguracion, actualizarConfiguracion };
