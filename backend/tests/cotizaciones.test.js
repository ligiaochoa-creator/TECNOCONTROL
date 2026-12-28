const request = require('supertest');

jest.mock('../config/db', () => ({
  query: jest.fn(),
  getConnection: jest.fn(),
}));

jest.mock('../middlewares/auth', () => ({
  requireAuth: (req, res, next) => {
    // Las cabeceras HTTP se mantienen en ASCII en esta prueba.
    // Se traduce la etiqueta corta al nombre de rol que devuelve MySQL.
    const rolHeader = String(req.headers['x-role'] || 'administrador').toLowerCase();
    const roles = {
      administrador: 'Administrador',
      recepcionista: 'Recepcionista',
      tecnico: 'Técnico',
      consulta: 'Consulta',
    };
    req.user = {
      id_usuario: Number(req.headers['x-user-id'] || 1),
      nombre_rol: roles[rolHeader] || rolHeader,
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

function crearConexion(implementacion) {
  const conn = {
    beginTransaction: jest.fn().mockResolvedValue(),
    commit: jest.fn().mockResolvedValue(),
    rollback: jest.fn().mockResolvedValue(),
    release: jest.fn(),
    query: jest.fn(implementacion),
  };
  pool.getConnection.mockResolvedValue(conn);
  return conn;
}

beforeEach(() => jest.clearAllMocks());

describe('Cotización de mano de obra', () => {
  test('rechaza enviar una cotización sin servicios', async () => {
    const response = await request(app)
      .post('/api/ordenes/9/cotizacion')
      .send({ servicios: [] });

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/al menos un servicio/i);
    expect(pool.getConnection).not.toHaveBeenCalled();
  });

  test('calcula la mano de obra desde la tarifa y horas del catálogo y guarda la versión pendiente', async () => {
    const conn = crearConexion(async (sql) => {
      if (sql.includes('SELECT o.id_orden_serv')) return [[{ id_orden_serv: 9, estado: 'EN_DIAGNOSTICO' }]];
      if (sql.includes('SELECT id_cotizacion, numero_version, tipo, estado')) return [[]];
      if (sql.includes('SELECT tarifa_hora FROM configuracion_taller')) return [[{ tarifa_hora: '60000.00' }]];
      if (sql.includes('FROM servicio WHERE activo = 1')) return [[{
        id_servicio: 3,
        nombre: 'Diagnóstico general',
        descripcion: 'Evaluación inicial',
        horas_estandar: '1.50',
      }]];
      if (sql.includes('INSERT INTO cotizacion\n')) return [{ insertId: 41 }];
      if (sql.includes('INSERT INTO cotizacion_detalle')) return [{ insertId: 99 }];
      if (sql.includes('INSERT INTO historial_orden')) return [{ insertId: 12 }];
      throw new Error(`Consulta no simulada: ${sql}`);
    });

    const response = await request(app)
      .post('/api/ordenes/9/cotizacion')
      .send({ servicios: [{ id_servicio: 3, cantidad: 1 }] });

    expect(response.status).toBe(201);
    expect(response.body.cotizacion.estado).toBe('PENDIENTE_APROBACION');
    expect(response.body.cotizacion.numero_version).toBe(1);
    expect(response.body.cotizacion.total_mano_obra).toBe(90000);
    expect(conn.commit).toHaveBeenCalled();
    expect(conn.release).toHaveBeenCalled();
  });

  test('impide que un técnico no asignado elabore la cotización', async () => {
    const conn = crearConexion(async (sql) => {
      if (sql.includes('SELECT o.id_orden_serv')) return [[{ id_orden_serv: 9, estado: 'EN_DIAGNOSTICO' }]];
      if (sql.includes('FROM servicio_tecnico')) return [[]];
      throw new Error(`Consulta no simulada: ${sql}`);
    });

    const response = await request(app)
      .post('/api/ordenes/9/cotizacion')
      .set('x-role', 'tecnico')
      .set('x-user-id', '22')
      .send({ servicios: [{ id_servicio: 3, cantidad: 1 }] });

    expect(response.status).toBe(403);
    expect(response.body.error).toMatch(/técnico asignado/i);
    expect(conn.rollback).toHaveBeenCalled();
  });

  test('registra la aprobación del cliente y actualiza el total de mano de obra de la orden', async () => {
    const conn = crearConexion(async (sql) => {
      if (sql.includes('SELECT es.estado, o.precio_mano_obra FROM orden_servicio')) return [[{ estado: 'EN_DIAGNOSTICO' }]];
      if (sql.includes('SELECT id_cotizacion, numero_version, tipo, estado, total_mano_obra')) return [[{
        id_cotizacion: 41,
        numero_version: 1,
        tipo: 'INICIAL',
        estado: 'PENDIENTE_APROBACION',
        total_mano_obra: '90000.00',
      }]];
      if (sql.includes('UPDATE cotizacion')) return [{ affectedRows: 1 }];
      if (sql.includes('UPDATE orden_servicio SET precio_mano_obra')) return [{ affectedRows: 1 }];
      if (sql.includes('INSERT INTO historial_orden')) return [{ insertId: 13 }];
      throw new Error(`Consulta no simulada: ${sql}`);
    });

    const response = await request(app)
      .patch('/api/ordenes/9/cotizacion/41/respuesta')
      .send({ estado: 'APROBADA', observacion_respuesta: 'Cliente aprobó por teléfono.' });

    expect(response.status).toBe(200);
    expect(response.body.cotizacion.estado).toBe('APROBADA');
    expect(conn.query).toHaveBeenCalledWith(
      expect.stringContaining('UPDATE orden_servicio SET precio_mano_obra'),
      [90000, 9]
    );
    expect(conn.commit).toHaveBeenCalled();
  });

  test('no permite iniciar la reparación si la cotización inicial sigue pendiente', async () => {
    pool.query
      .mockResolvedValueOnce([[{ id_orden_serv: 9, cotizacion_requerida: 1, estado_actual: 'EN_DIAGNOSTICO' }]])
      .mockResolvedValueOnce([[
        { estado: 'PENDIENTE_APROBACION', tipo: 'INICIAL', numero_version: 1 },
      ]]);

    const response = await request(app)
      .patch('/api/ordenes/9/estado')
      .send({ estado: 'EN_REPARACION' });

    expect(response.status).toBe(409);
    expect(response.body.error).toMatch(/cotización inicial aprobada/i);
    expect(pool.getConnection).not.toHaveBeenCalled();
  });

  test('permite reanudar EN_REPARACION desde PENDIENTE_DE_REPUESTOS si la cotización inicial y la más reciente están aprobadas', async () => {
    pool.query
      .mockResolvedValueOnce([[
        { id_orden_serv: 9, cotizacion_requerida: 1, estado_actual: 'PENDIENTE_DE_REPUESTOS' },
      ]])
      .mockResolvedValueOnce([[
        { estado: 'APROBADA', tipo: 'INICIAL', numero_version: 1 },
        { estado: 'APROBADA', tipo: 'ADICIONAL', numero_version: 2 },
      ]])
      .mockResolvedValueOnce([[{ id_estado: 3, estado: 'EN_REPARACION' }]])
      .mockResolvedValueOnce([[{ id: 9, estadoCodigo: 'EN_REPARACION' }]]);

    const conn = crearConexion(async () => [{ affectedRows: 1 }]);

    const response = await request(app)
      .patch('/api/ordenes/9/estado')
      .send({ estado: 'EN_REPARACION' });

    expect(response.status).toBe(200);
    expect(response.body.orden.estadoCodigo).toBe('EN_REPARACION');
    expect(conn.commit).toHaveBeenCalled();
    expect(conn.rollback).not.toHaveBeenCalled();
  });

  test('no permite reanudar la reparación si una cotización complementaria sigue pendiente', async () => {
    pool.query
      .mockResolvedValueOnce([[
        { id_orden_serv: 9, cotizacion_requerida: 1, estado_actual: 'PENDIENTE_DE_REPUESTOS' },
      ]])
      .mockResolvedValueOnce([[
        { estado: 'APROBADA', tipo: 'INICIAL', numero_version: 1 },
        { estado: 'PENDIENTE_APROBACION', tipo: 'ADICIONAL', numero_version: 2 },
      ]]);

    const response = await request(app)
      .patch('/api/ordenes/9/estado')
      .send({ estado: 'EN_REPARACION' });

    expect(response.status).toBe(409);
    expect(response.body.error).toMatch(/cotización más reciente.*aprobada/i);
    expect(pool.getConnection).not.toHaveBeenCalled();
  });

  test('bloquea el salto directo de REGISTRADA a EN_REPARACION en órdenes nuevas', async () => {
    pool.query
      .mockResolvedValueOnce([[{ id_orden_serv: 9, cotizacion_requerida: 1, estado_actual: 'REGISTRADA' }]])
      .mockResolvedValueOnce([[]]);

    const response = await request(app)
      .patch('/api/ordenes/9/estado')
      .send({ estado: 'EN_REPARACION' });

    expect(response.status).toBe(409);
    expect(response.body.error).toMatch(/cotización inicial aprobada/i);
  });

  test('permite cotizaciones complementarias durante la reparación y conserva su tipo', async () => {
    const conn = crearConexion(async (sql) => {
      if (sql.includes('SELECT o.id_orden_serv')) return [[{ id_orden_serv: 9, estado: 'EN_REPARACION' }]];
      if (sql.includes('SELECT id_cotizacion, numero_version, tipo, estado')) return [[{
        id_cotizacion: 41,
        numero_version: 1,
        tipo: 'INICIAL',
        estado: 'APROBADA',
      }]];
      if (sql.includes('SELECT tarifa_hora FROM configuracion_taller')) return [[{ tarifa_hora: '60000.00' }]];
      if (sql.includes('FROM servicio WHERE activo = 1')) return [[{
        id_servicio: 6,
        nombre: 'Diagnóstico con escáner',
        descripcion: null,
        horas_estandar: '1.00',
      }]];
      if (sql.includes('INSERT INTO cotizacion\n')) return [{ insertId: 42 }];
      if (sql.includes('INSERT INTO cotizacion_detalle')) return [{ insertId: 100 }];
      if (sql.includes('INSERT INTO historial_orden')) return [{ insertId: 14 }];
      throw new Error(`Consulta no simulada: ${sql}`);
    });

    const response = await request(app)
      .post('/api/ordenes/9/cotizacion')
      .send({ servicios: [{ id_servicio: 6, cantidad: 1 }] });

    expect(response.status).toBe(201);
    expect(response.body.cotizacion.tipo).toBe('ADICIONAL');
    expect(response.body.cotizacion.total_mano_obra).toBe(60000);
    expect(conn.commit).toHaveBeenCalled();
  });

  test('suma una cotización complementaria al valor de mano de obra ya aprobado', async () => {
    const conn = crearConexion(async (sql) => {
      if (sql.includes('SELECT es.estado, o.precio_mano_obra')) return [[{
        estado: 'EN_REPARACION',
        precio_mano_obra: '90000.00',
      }]];
      if (sql.includes('SELECT id_cotizacion, numero_version, tipo, estado, total_mano_obra')) return [[{
        id_cotizacion: 42,
        numero_version: 2,
        tipo: 'ADICIONAL',
        estado: 'PENDIENTE_APROBACION',
        total_mano_obra: '60000.00',
      }]];
      if (sql.includes('UPDATE cotizacion')) return [{ affectedRows: 1 }];
      if (sql.includes('UPDATE orden_servicio SET precio_mano_obra')) return [{ affectedRows: 1 }];
      if (sql.includes('INSERT INTO historial_orden')) return [{ insertId: 15 }];
      throw new Error(`Consulta no simulada: ${sql}`);
    });

    const response = await request(app)
      .patch('/api/ordenes/9/cotizacion/42/respuesta')
      .send({ estado: 'APROBADA', observacion_respuesta: 'Cliente autorizó el escáner.' });

    expect(response.status).toBe(200);
    expect(conn.query).toHaveBeenCalledWith(
      expect.stringContaining('UPDATE orden_servicio SET precio_mano_obra'),
      [150000, 9]
    );
  });
});
