const express = require('express');
const cors = require('cors');
const pool = require('./config/db');
const dashboardRoutes = require('./modules/dashboard/dashboard.routes');
const authRoutes = require('./modules/auth/auth.routes');
const { requireAuth, requirePasswordChanged, requireRole } = require('./middlewares/auth');
const usuariosRoutes = require('./modules/usuarios/usuarios.routes');
const ordenesServicioRoutes = require('./modules/ordenes-servicio/ordenes-servicio.routes');
const clientesVehiculosRoutes = require('./modules/clientes-vehiculos/clientes-vehiculos.routes');
const catalogoServiciosRoutes = require('./modules/catalogo-servicios/catalogo.routes');

const app = express();

app.use(cors());
app.use(express.json());

// Rutas públicas
app.get('/api/health', (req, res) => {
    res.status(200).json({
        status: 'OK',
        message: 'API de TECNOCONTROL funcionando correctamente'
    });
});

app.use('/api/auth', authRoutes);

// A partir de aquí, TODO requiere usuario autenticado y ACTIVO
app.use('/api', requireAuth, requirePasswordChanged);

// Rutas protegidas
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/usuarios', usuariosRoutes);
app.use('/api/ordenes', ordenesServicioRoutes);
app.use('/api/clientes-vehiculos', clientesVehiculosRoutes);
app.use('/api/catalogo', catalogoServiciosRoutes);

// Diagnóstico de BD restringido a Administrador
app.get('/api/db-status', requireRole('Administrador'), async (req, res) => {
    try {
        await pool.query('SELECT 1');
        res.status(200).json({ status: 'OK', database: 'connected' });
    } catch (error) {
        console.error('Error de conexión con MySQL:', error.message);
        res.status(500).json({ status: 'ERROR', database: 'disconnected' });
    }
});

module.exports = app;
