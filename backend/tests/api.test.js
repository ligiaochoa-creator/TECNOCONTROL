const request = require('supertest');
const app = require('../app');

describe('API de TECNOCONTROL', () => {
  describe('GET /api/health', () => {
    it('responde correctamente y confirma que la API está activa', async () => {
      const response = await request(app).get('/api/health');

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        status: 'OK',
        message: 'API de TECNOCONTROL funcionando correctamente',
      });
    });
  });

  describe('Protección de rutas privadas', () => {
    const rutasProtegidas = [
      '/api/usuarios',
      '/api/clientes-vehiculos',
      '/api/ordenes',
    ];

    it.each(rutasProtegidas)(
      'rechaza el acceso a %s cuando no se envía token',
      async (ruta) => {
        const response = await request(app).get(ruta);

        expect(response.status).toBe(401);
        expect(response.body).toEqual({ error: 'Token requerido' });
      }
    );
  });
});
