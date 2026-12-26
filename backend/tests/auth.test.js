// Pruebas de autenticación aisladas de MySQL.
// La base de datos se simula para que estas pruebas no creen ni modifiquen usuarios reales.
process.env.JWT_SECRET = 'clave_de_prueba_tecnocontrol_2026';

jest.mock('../config/db', () => ({
  query: jest.fn(),
}));

jest.mock('bcryptjs', () => ({
  compare: jest.fn(),
  hash: jest.fn(),
}));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const bcrypt = require('bcryptjs');
const app = require('../app');

const usuarioActivo = {
  id_usuario: 7,
  nombres: 'Usuario',
  apellidos: 'Prueba',
  correo: 'prueba@tecnocontrol.local',
  password_hash: 'hash-de-prueba',
  estado: 'ACTIVO',
  debe_cambiar_password: 0,
  nombre_rol: 'Administrador',
};

describe('Autenticación de TECNOCONTROL (MySQL simulado)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /api/auth/login', () => {
    it('rechaza la solicitud si faltan correo o contraseña', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({ correo: 'prueba@tecnocontrol.local' });

      expect(response.status).toBe(400);
      expect(response.body.error).toMatch(/requeridos/i);
      expect(pool.query).not.toHaveBeenCalled();
    });

    it('permite iniciar sesión con credenciales válidas', async () => {
      pool.query.mockResolvedValueOnce([[usuarioActivo]]);
      bcrypt.compare.mockResolvedValueOnce(true);

      const response = await request(app)
        .post('/api/auth/login')
        .send({ correo: ' PRUEBA@TECNOCONTROL.LOCAL ', password: 'ClaveSegura123' });

      expect(response.status).toBe(200);
      expect(response.body.token).toBeTruthy();
      expect(response.body.user.correo).toBe(usuarioActivo.correo);
      expect(response.body.user.nombre_rol).toBe('Administrador');
    });

    it('rechaza una contraseña incorrecta', async () => {
      pool.query.mockResolvedValueOnce([[usuarioActivo]]);
      bcrypt.compare.mockResolvedValueOnce(false);

      const response = await request(app)
        .post('/api/auth/login')
        .send({ correo: usuarioActivo.correo, password: 'incorrecta' });

      expect(response.status).toBe(401);
      expect(response.body.error).toBe('Credenciales inválidas');
    });

    it('rechaza un usuario inexistente', async () => {
      pool.query.mockResolvedValueOnce([[]]);

      const response = await request(app)
        .post('/api/auth/login')
        .send({ correo: 'noexiste@tecnocontrol.local', password: 'ClaveSegura123' });

      expect(response.status).toBe(401);
      expect(response.body.error).toBe('Credenciales inválidas');
      expect(bcrypt.compare).not.toHaveBeenCalled();
    });

    it('rechaza usuarios inactivos', async () => {
      pool.query.mockResolvedValueOnce([[{ ...usuarioActivo, estado: 'INACTIVO' }]]);

      const response = await request(app)
        .post('/api/auth/login')
        .send({ correo: usuarioActivo.correo, password: 'ClaveSegura123' });

      expect(response.status).toBe(403);
      expect(response.body.error).toBe('Usuario inactivo');
      expect(bcrypt.compare).not.toHaveBeenCalled();
    });
  });

  describe('Rutas protegidas de autenticación', () => {
    it('rechaza /me cuando no se envía token', async () => {
      const response = await request(app).get('/api/auth/me');

      expect(response.status).toBe(401);
      expect(response.body.error).toBe('Token requerido');
    });

    it('rechaza /me cuando el token es inválido', async () => {
      const response = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer token-invalido');

      expect(response.status).toBe(401);
      expect(response.body.error).toBe('Token inválido o expirado');
    });

    it('bloquea rutas protegidas si el usuario debe cambiar su contraseña', async () => {
      const token = jwt.sign(
        { id_usuario: usuarioActivo.id_usuario },
        process.env.JWT_SECRET
      );
      pool.query.mockResolvedValueOnce([[
        { ...usuarioActivo, debe_cambiar_password: 1 }
      ]]);

      const response = await request(app)
        .get('/api/usuarios')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(403);
      expect(response.body.code).toBe('PASSWORD_CHANGE_REQUIRED');
    });
  });

  describe('POST /api/auth/change-password', () => {
    const tokenConCambioPendiente = () => jwt.sign(
      { id_usuario: usuarioActivo.id_usuario },
      process.env.JWT_SECRET
    );

    it('exige completar los tres campos', async () => {
      pool.query.mockResolvedValueOnce([[
        { ...usuarioActivo, debe_cambiar_password: 1 }
      ]]);

      const response = await request(app)
        .post('/api/auth/change-password')
        .set('Authorization', `Bearer ${tokenConCambioPendiente()}`)
        .send({ currentPassword: 'Actual12345' });

      expect(response.status).toBe(400);
      expect(response.body.error).toMatch(/todos los campos/i);
    });

    it('rechaza una contraseña nueva de menos de 10 caracteres', async () => {
      pool.query.mockResolvedValueOnce([[
        { ...usuarioActivo, debe_cambiar_password: 1 }
      ]]);

      const response = await request(app)
        .post('/api/auth/change-password')
        .set('Authorization', `Bearer ${tokenConCambioPendiente()}`)
        .send({
          currentPassword: 'Actual12345',
          newPassword: 'Corta123',
          confirmPassword: 'Corta123',
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toMatch(/10 caracteres/i);
    });

    it('rechaza cuando la confirmación no coincide', async () => {
      pool.query.mockResolvedValueOnce([[
        { ...usuarioActivo, debe_cambiar_password: 1 }
      ]]);

      const response = await request(app)
        .post('/api/auth/change-password')
        .set('Authorization', `Bearer ${tokenConCambioPendiente()}`)
        .send({
          currentPassword: 'Actual12345',
          newPassword: 'NuevaClave123',
          confirmPassword: 'OtraClave123',
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toMatch(/confirmación no coincide/i);
    });
  });
});
