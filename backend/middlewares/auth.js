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
      `SELECT u.id_usuario, u.nombres, u.apellidos, u.correo, u.estado,
              u.debe_cambiar_password, r.nombre_rol
       FROM usuarios u
       INNER JOIN rol r ON r.id_rol = u.id_rol
       WHERE u.id_usuario = ?
       LIMIT 1`,
      [payload.id_usuario]
    );

    const user = rows[0];
    if (!user) return res.status(401).json({ error: 'Usuario no válido' });
    if (user.estado !== 'ACTIVO') {
      return res.status(403).json({ error: 'Usuario inactivo' });
    }

    req.user = {
      ...user,
      debe_cambiar_password: Boolean(user.debe_cambiar_password),
      nombre_rol: (user.nombre_rol || '').trim(),
    };
    return next();
  } catch (err) {
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token inválido o expirado' });
    }
    console.error('Error validando sesión:', err.message);
    return res.status(500).json({ error: 'Error al validar la sesión' });
  }
}

// Se aplica después de montar las rutas públicas de autenticación.
// Así /me y /change-password siguen disponibles para completar el primer ingreso.
function requirePasswordChanged(req, res, next) {
  if (req.user?.debe_cambiar_password) {
    return res.status(403).json({
      code: 'PASSWORD_CHANGE_REQUIRED',
      error: 'Debes cambiar tu contraseña antes de continuar.',
    });
  }
  return next();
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

module.exports = { requireAuth, requirePasswordChanged, requireRole };
