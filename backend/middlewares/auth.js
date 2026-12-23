const jwt = require('jsonwebtoken');
const pool = require('../config/db');

async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const [scheme, token] = authHeader.split(' ');

    if (!scheme || scheme.toLowerCase() !== 'bearer' || !token) {
      return res.status(401).json({ error: 'Token requerido' });
    }

    const payload = jwt.verify(token, process.env.JWT_SECRET);

    const [rows] = await pool.query(
      `SELECT u.id_usuario, u.nombres, u.apellidos, u.correo, u.estado, r.nombre_rol
       FROM usuarios u
       INNER JOIN rol r ON r.id_rol = u.id_rol
       WHERE u.id_usuario = ?
       LIMIT 1`,
      [payload.id_usuario]
    );

    const user = rows[0];
    if (!user) {
      return res.status(401).json({ error: 'Usuario no válido' });
    }

    if (user.estado !== 'ACTIVO') {
      return res.status(403).json({ error: 'Usuario inactivo' });
    }

    req.user = {
      ...user,
      nombre_rol: (user.nombre_rol || '').trim(),
    };
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Token inválido o expirado' });
  }
}

function requireRole(...rolesPermitidos) {
  const permitidos = rolesPermitidos.map((r) => r.trim());
  return (req, res, next) => {
    const rolUsuario = (req.user?.nombre_rol || '').trim();
    if (!req.user || !permitidos.includes(rolUsuario)) {
      return res.status(403).json({ error: 'Sin permisos para esta acción' });
    }
    return next();
  };
}

module.exports = { requireAuth, requireRole };