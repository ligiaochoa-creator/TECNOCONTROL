const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../../config/db');
const { requireRole } = require('../../middlewares/auth');

const router = express.Router();

function normalizarEstado(estado) {
  const valor = String(estado || 'ACTIVO').toUpperCase();
  return valor === 'INACTIVO' ? 'INACTIVO' : 'ACTIVO';
}

// GET /api/usuarios
router.get('/', requireRole('Administrador'), async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT
         u.id_usuario,
         u.nombres,
         u.apellidos,
         CONCAT_WS(' ', u.nombres, u.apellidos) AS nombre_completo,
         u.correo,
         u.estado,
         u.id_rol,
         r.nombre_rol AS nombre_rol
       FROM usuarios u
       LEFT JOIN rol r ON r.id_rol = u.id_rol
       ORDER BY u.id_usuario DESC`
    );
    return res.json({ usuarios: rows });
  } catch (error) {
    console.error('Error al listar usuarios:', error);
    return res.status(500).json({ message: 'Error interno al obtener usuarios.' });
  }
});

// POST /api/usuarios
router.post('/', requireRole('Administrador'), async (req, res) => {
  try {
    const { nombres, apellidos, nombre_completo, correo, password, rol, estado } = req.body || {};
    const correoLimpio = String(correo || '').trim().toLowerCase();

    let nom = String(nombres || '').trim();
    let ape = String(apellidos || '').trim();
    if (!nom && nombre_completo) {
      const partes = String(nombre_completo).trim().split(/\s+/);
      nom = partes.shift() || '';
      ape = partes.join(' ');
    }

    if (!nom || !correoLimpio || !password || String(password).length < 10) {
      return res.status(400).json({
        message: 'Nombre, correo y contraseña (mínimo 10 caracteres) son obligatorios.',
      });
    }

    const [existe] = await pool.query(
      'SELECT id_usuario FROM usuarios WHERE correo = ? LIMIT 1',
      [correoLimpio]
    );
    if (existe.length > 0) {
      return res.status(409).json({ message: 'Ya existe un usuario con ese correo.' });
    }

    const nombreRol = String(rol || 'Técnico').trim();
    const [rolesRows] = await pool.query(
      'SELECT id_rol, nombre_rol FROM rol WHERE nombre_rol = ? LIMIT 1',
      [nombreRol]
    );
    if (rolesRows.length === 0) {
      return res.status(400).json({ message: `Rol no válido: ${nombreRol}` });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const estadoNormalizado = normalizarEstado(estado);

    const [result] = await pool.query(
      `INSERT INTO usuarios (nombres, apellidos, correo, password_hash, debe_cambiar_password, id_rol, estado)
       VALUES (?, ?, ?, ?, TRUE, ?, ?)`,
      [nom, ape, correoLimpio, passwordHash, rolesRows[0].id_rol, estadoNormalizado]
    );

    return res.status(201).json({
      usuario: {
        id_usuario: result.insertId,
        nombres: nom,
        apellidos: ape,
        nombre_completo: `${nom} ${ape}`.trim(),
        correo: correoLimpio,
        id_rol: rolesRows[0].id_rol,
        nombre_rol: rolesRows[0].nombre_rol,
        estado: estadoNormalizado,
      },
    });
  } catch (error) {
    console.error('Error al crear usuario:', error);
    return res.status(500).json({ message: 'Error interno al crear usuario.' });
  }
});

// PUT /api/usuarios/:id
router.put('/:id', requireRole('Administrador'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { nombres, apellidos, nombre_completo, correo, password, rol, estado } = req.body || {};
    const correoLimpio = String(correo || '').trim().toLowerCase();

    let nom = String(nombres || '').trim();
    let ape = String(apellidos || '').trim();
    if (!nom && nombre_completo) {
      const partes = String(nombre_completo).trim().split(/\s+/);
      nom = partes.shift() || '';
      ape = partes.join(' ');
    }

    if (!Number.isInteger(id) || id <= 0 || !nom || !correoLimpio) {
      return res.status(400).json({ message: 'Datos inválidos para actualizar usuario.' });
    }

    const [duplicado] = await pool.query(
      'SELECT id_usuario FROM usuarios WHERE correo = ? AND id_usuario <> ? LIMIT 1',
      [correoLimpio, id]
    );
    if (duplicado.length > 0) {
      return res.status(409).json({ message: 'Ese correo ya está en uso por otro usuario.' });
    }

    const nombreRol = String(rol || 'Técnico').trim();
    const [rolesRows] = await pool.query(
      'SELECT id_rol FROM rol WHERE nombre_rol = ? LIMIT 1',
      [nombreRol]
    );
    if (rolesRows.length === 0) {
      return res.status(400).json({ message: `Rol no válido: ${nombreRol}` });
    }

    const estadoNormalizado = normalizarEstado(estado);

    if (password && String(password).trim().length > 0) {
      if (String(password).trim().length < 10) {
        return res.status(400).json({ message: 'La nueva contraseña debe tener al menos 10 caracteres.' });
      }
      const passwordHash = await bcrypt.hash(String(password).trim(), 10);
      await pool.query(
        `UPDATE usuarios
         SET nombres = ?, apellidos = ?, correo = ?, password_hash = ?,
             debe_cambiar_password = TRUE, id_rol = ?, estado = ?
         WHERE id_usuario = ?`,
        [nom, ape, correoLimpio, passwordHash, rolesRows[0].id_rol, estadoNormalizado, id]
      );
    } else {
      await pool.query(
        `UPDATE usuarios
         SET nombres = ?, apellidos = ?, correo = ?, id_rol = ?, estado = ?
         WHERE id_usuario = ?`,
        [nom, ape, correoLimpio, rolesRows[0].id_rol, estadoNormalizado, id]
      );
    }

    return res.json({ message: 'Usuario actualizado.' });
  } catch (error) {
    console.error('Error al actualizar usuario:', error);
    return res.status(500).json({ message: 'Error interno al actualizar usuario.' });
  }
});

// PATCH /api/usuarios/:id/estado
router.patch('/:id/estado', requireRole('Administrador'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const estadoNormalizado = normalizarEstado(req.body?.estado);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: 'ID de usuario inválido.' });
    }

    const [result] = await pool.query(
      'UPDATE usuarios SET estado = ? WHERE id_usuario = ?',
      [estadoNormalizado, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Usuario no encontrado.' });
    }

    return res.json({ id_usuario: id, estado: estadoNormalizado });
  } catch (error) {
    console.error('Error al cambiar estado:', error);
    return res.status(500).json({ message: 'Error interno al cambiar el estado.' });
  }
});

module.exports = router;