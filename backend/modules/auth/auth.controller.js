const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const pool = require('../../config/db');

function signToken(user) {
  return jwt.sign(
    { id_usuario: user.id_usuario, nombre_rol: user.nombre_rol },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
  );
}

async function login(req, res) {
  try {
    const { correo, password } = req.body || {};
    if (!correo || !password) {
      return res.status(400).json({ error: 'Correo y contraseña requeridos' });
    }

    const correoNormalizado = String(correo).trim().toLowerCase();
    const [rows] = await pool.query(
      `SELECT u.id_usuario, u.nombres, u.apellidos, u.correo,
              u.password_hash, u.estado, u.debe_cambiar_password, r.nombre_rol
       FROM usuarios u
       INNER JOIN rol r ON r.id_rol = u.id_rol
       WHERE LOWER(u.correo) = ? LIMIT 1`,
      [correoNormalizado]
    );

    const user = rows[0];
    if (!user) return res.status(401).json({ error: 'Credenciales inválidas' });
    if (user.estado !== 'ACTIVO') return res.status(403).json({ error: 'Usuario inactivo' });

    const passwordValida = await bcrypt.compare(String(password), user.password_hash);
    if (!passwordValida) return res.status(401).json({ error: 'Credenciales inválidas' });

    return res.status(200).json({
      token: signToken(user),
      user: {
        id_usuario: user.id_usuario,
        nombres: user.nombres,
        apellidos: user.apellidos,
        correo: user.correo,
        estado: user.estado,
        nombre_rol: user.nombre_rol,
        debe_cambiar_password: Boolean(user.debe_cambiar_password),
      },
    });
  } catch (error) {
    console.error('Error en login:', error.message);
    return res.status(500).json({ error: 'Error interno al autenticar' });
  }
}

async function me(req, res) {
  return res.status(200).json({ user: req.user });
}

async function changePassword(req, res) {
  const { currentPassword, newPassword, confirmPassword } = req.body || {};
  if (!currentPassword || !newPassword || !confirmPassword) {
    return res.status(400).json({ error: 'Debes completar todos los campos.' });
  }
  if (String(newPassword).length < 10) {
    return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 10 caracteres.' });
  }
  if (newPassword !== confirmPassword) {
    return res.status(400).json({ error: 'La confirmación no coincide con la nueva contraseña.' });
  }
  if (currentPassword === newPassword) {
    return res.status(400).json({ error: 'La nueva contraseña debe ser diferente a la actual.' });
  }

  try {
    const [rows] = await pool.query(
      'SELECT password_hash, debe_cambiar_password FROM usuarios WHERE id_usuario = ? LIMIT 1',
      [req.user.id_usuario]
    );
    if (!rows.length) return res.status(404).json({ error: 'Usuario no encontrado.' });

    const actualValida = await bcrypt.compare(String(currentPassword), rows[0].password_hash);
    if (!actualValida) return res.status(401).json({ error: 'La contraseña actual no es correcta.' });

    const nuevoHash = await bcrypt.hash(String(newPassword), 10);
    await pool.query(
      `UPDATE usuarios
       SET password_hash = ?, debe_cambiar_password = FALSE
       WHERE id_usuario = ?`,
      [nuevoHash, req.user.id_usuario]
    );

    return res.json({
      message: 'Contraseña actualizada correctamente.',
      debe_cambiar_password: false,
    });
  } catch (error) {
    console.error('Error al cambiar contraseña:', error.message);
    return res.status(500).json({ error: 'No fue posible actualizar la contraseña.' });
  }
}

module.exports = { login, me, changePassword };
