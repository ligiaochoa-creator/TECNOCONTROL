const request = require('supertest');

jest.mock('../config/db', () => ({
  query: jest.fn(),
  getConnection: jest.fn(),
}));

// En esta suite se aísla la autenticación para probar controladores y reglas
// de negocio. La autenticación real ya se cubre en auth.test.js.
jest.mock('../middlewares/auth', () => ({
  requireAuth: (req, res, next) => {
    req.user = {
      id_usuario: Number(req.headers['x-user-id'] || 1),
      nombre_rol: req.headers['x-role'] || 'Administrador',
      estado: 'ACTIVO',
      debe_cambiar_password: false,
    };
    next();
  },
  requirePasswordChanged: (req, res, next) => next(),
  requireRole: (...roles) => (req, res, next) => {
    if (!roles.includes(req.user?.nombre_rol)) {
      return res.status(403).json({ error: 'Sin permisos para esta acción' });
    }
    next();
  },
}));

const pool = require('../config/db');
const app = require('../app');

function mockConnection(queryImplementation) {
  const conn = {
    beginTransaction: jest.fn().mockResolvedValue(),
    commit: jest.fn().mockResolvedValue(),
    rollback: jest.fn().mockResolvedValue(),
    release: jest.fn(),
    query: jest.fn(queryImplementation),
  };
  pool.getConnection.mockResolvedValue(conn);
  return conn;
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('Clientes y vehículos', () => {
  test('rechaza registrar un cliente sin documento, nombres y apellidos', async () => {
    const response = await request(app)
      .post('/api/clientes-vehiculos/clientes')
      .send({ nombres: 'Ana' });

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/obligatorios/i);
    expect(pool.query).not.toHaveBeenCalled();
  });

  test('registra un cliente nuevo', async () => {
    pool.query
      .mockResolvedValueOnce([[]])
      .mockResolvedValueOnce([{ insertId: 25 }]);

    const response = await request(app)
      .post('/api/clientes-vehiculos/clientes')
      .send({ documento: '10203040', nombres: 'Ana', apellidos: 'Pérez', correo: 'ANA@MAIL.COM' });

    expect(response.status).toBe(201);
    expect(response.body.cliente.id).toBe(25);
    expect(response.body.cliente.correo).toBe('ana@mail.com');
  });

  test('evita registrar dos clientes con el mismo documento', async () => {
    pool.query.mockResolvedValueOnce([[{ id_cliente: 3 }]]);

    const response = await request(app)
      .post('/api/clientes-vehiculos/clientes')
      .send({ documento: '10203040', nombres: 'Ana', apellidos: 'Pérez' });

    expect(response.status).toBe(409);
    expect(response.body.error).toMatch(/ya existe/i);
  });

  test('asocia un vehículo al cliente en una transacción', async () => {
    const conn = mockConnection();
    conn.query
      .mockImplementationOnce(async (sql) => sql.includes('FROM cliente') ? [[{ id_cliente: 7 }]] : [[]])
      .mockImplementationOnce(async (sql) => sql.includes('FROM vehiculo') ? [[]] : [[]])
      .mockImplementationOnce(async () => [{ insertId: 41 }])
      .mockImplementationOnce(async () => [{ affectedRows: 1 }]);

    const response = await request(app)
      .post('/api/clientes-vehiculos/vehiculos')
      .send({ id_cliente: 7, placa: 'abc123', marca: 'Mazda', linea: '3', modelo: 2020 });

    expect(response.status).toBe(201);
    expect(response.body.vehiculo.placa).toBe('ABC123');
    expect(conn.beginTransaction).toHaveBeenCalled();
    expect(conn.commit).toHaveBeenCalled();
    expect(conn.release).toHaveBeenCalled();
  });

  test('rechaza una placa ya registrada', async () => {
    const conn = mockConnection();
    conn.query
      .mockResolvedValueOnce([[{ id_cliente: 7 }]])
      .mockResolvedValueOnce([[{ id_vehiculo: 41 }]]);

    const response = await request(app)
      .post('/api/clientes-vehiculos/vehiculos')
      .send({ id_cliente: 7, placa: 'ABC123', marca: 'Mazda', linea: '3', modelo: 2020 });

    expect(response.status).toBe(409);
    expect(conn.rollback).toHaveBeenCalled();
  });
});

describe('Órdenes de servicio, técnicos e historial', () => {
  test('consulta órdenes y normaliza el estado para la interfaz', async () => {
    pool.query.mockResolvedValueOnce([[{
      id_orden_serv: 12,
      estadoCodigo: 'EN_REPARACION',
      estado: 'EN_REPARACION',
    }]]);

    const response = await request(app).get('/api/ordenes');

    expect(response.status).toBe(200);
    expect(response.body.ordenes[0].estado).toBe('En reparación');
  });

  test('rechaza crear una orden sin identificar cliente o vehículo', async () => {
    const conn = mockConnection();

    const response = await request(app).post('/api/ordenes').send({ diagnostico: 'Revisión' });

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/id_cliente o cliente/i);
    expect(conn.rollback).toHaveBeenCalled();
  });

  test('rechaza una transición a un estado no reconocido', async () => {
    const response = await request(app)
      .patch('/api/ordenes/12/estado')
      .send({ estado: 'En espera especial' });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Estado no válido');
    expect(pool.query).not.toHaveBeenCalled();
  });

  test('actualiza el estado y registra el cambio en historial_orden', async () => {
    pool.query
      .mockResolvedValueOnce([[{ id_orden_serv: 12, estado_actual: 'REGISTRADA' }]])
      .mockResolvedValueOnce([[{ id_estado: 2, estado: 'EN_DIAGNOSTICO' }]])
      .mockResolvedValueOnce([[{ id_orden_serv: 12, estadoCodigo: 'EN_DIAGNOSTICO' }]]);
    const conn = mockConnection();
    conn.query
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    const response = await request(app)
      .patch('/api/ordenes/12/estado')
      .send({ estado: 'en_diagnostico' });

    expect(response.status).toBe(200);
    expect(response.body.orden.estado).toBe('En diagnóstico');
    expect(conn.query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO historial_orden'),
      [12, 'REGISTRADA', 'EN_DIAGNOSTICO', 1]
    );
    expect(conn.commit).toHaveBeenCalled();
  });

  test('impide asignar un técnico si la orden ya tiene una asignación activa', async () => {
    const conn = mockConnection();
    conn.query
      .mockResolvedValueOnce([[{ id_orden_serv: 12, estado: 'EN_REPARACION' }]])
      .mockResolvedValueOnce([[{ id_usuario: 8 }]])
      .mockResolvedValueOnce([[{ id_servicio_tecnico: 5 }]]);

    const response = await request(app)
      .post('/api/ordenes/12/asignaciones')
      .send({ idUsuario: 8, actividadRealizada: 'Diagnóstico' });

    expect(response.status).toBe(409);
    expect(response.body.error).toMatch(/ya tiene un técnico asignado/i);
    expect(conn.rollback).toHaveBeenCalled();
  });

  test('registra una observación en el historial de la orden', async () => {
    const conn = mockConnection();
    conn.query
      .mockResolvedValueOnce([[{ estado: 'EN_REPARACION' }]])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    const response = await request(app)
      .post('/api/ordenes/12/observaciones')
      .set('x-user-id', '4')
      .send({ observacion: 'Se verificó el sistema de frenos.' });

    expect(response.status).toBe(201);
    expect(conn.query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO historial_orden'),
      expect.arrayContaining([12, 'EN_REPARACION', 'EN_REPARACION', 'Se verificó el sistema de frenos.', 4])
    );
    expect(conn.commit).toHaveBeenCalled();
  });

  test('bloquea la consulta de asignaciones para roles no autorizados', async () => {
    const response = await request(app)
      .get('/api/ordenes/12/asignaciones')
      .set('x-role', 'Recepcionista');

    expect(response.status).toBe(403);
    expect(response.body.error).toMatch(/permiso/i);
  });
});
