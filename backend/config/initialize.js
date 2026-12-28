const bcrypt = require('bcryptjs');
const pool = require('./db');

/**
 * Crea el administrador solo cuando no existe.
 * La contraseña inicial se lee de backend/.env y nunca se escribe en el repositorio.
 */
async function initializeAdmin() {
  const email = String(process.env.ADMIN_INITIAL_EMAIL || 'admin.local@tecnocontrol.com')
    .trim().toLowerCase();

  const [existing] = await pool.query(
    'SELECT id_usuario FROM usuarios WHERE LOWER(correo) = ? LIMIT 1',
    [email]
  );
  if (existing.length) {
    console.log('Administrador inicial ya existente; no se modificaron sus credenciales.');
    return;
  }

  const initialPassword = process.env.ADMIN_INITIAL_PASSWORD;
  if (!initialPassword) {
    throw new Error('Falta ADMIN_INITIAL_PASSWORD en backend/.env para crear el administrador inicial.');
  }
  if (initialPassword.length < 10) {
    throw new Error('ADMIN_INITIAL_PASSWORD debe tener al menos 10 caracteres.');
  }

  const [roles] = await pool.query(
    "SELECT id_rol FROM rol WHERE nombre_rol = 'Administrador' LIMIT 1"
  );
  if (!roles.length) {
    throw new Error("No existe el rol 'Administrador'. Importa primero los catálogos de la base de datos.");
  }

  const passwordHash = await bcrypt.hash(initialPassword, 10);
  await pool.query(
    `INSERT INTO usuarios
       (id_rol, nombres, apellidos, correo, password_hash, debe_cambiar_password, estado)
     VALUES (?, 'Administrador', 'Local', ?, ?, TRUE, 'ACTIVO')`,
    [roles[0].id_rol, email, passwordHash]
  );
  console.log(`Administrador inicial creado: ${email}`);
}

module.exports = initializeAdmin;
