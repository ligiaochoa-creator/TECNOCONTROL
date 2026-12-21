const express = require('express');
const pool = require('./config/db');
const app = express();
const dashboardRoutes = require('./modules/dashboard/dashboard.routes');
const cors = require('cors');

// Middleware para habilitar solicitudes HTTP desde el frontend,
// permitiendo la comunicación entre React y el backend.
app.use(cors());

// Middleware para recibir y procesar datos JSON.
app.use(express.json());

// Rutas del módulo Dashboard.
app.use('/api/dashboard', dashboardRoutes);

// Ruta inicial para comprobar que la API funciona.
app.get('/api/health', (req, res) => {
    res.status(200).json({
        status: 'OK',
        message: 'API de TECNOCONTROL funcionando correctamente'
    });
});
// Ruta para verificar la conexión con MySQL.
app.get('/api/db-status', async (req, res) => {
    try {
        await pool.query('SELECT 1');

        res.status(200).json({
            status: 'OK',
            database: 'connected'
        });

    } catch (error) {
        console.error('Error de conexión con MySQL:', error.message);

        res.status(500).json({
            status: 'ERROR',
            database: 'disconnected'
        });
    }
});
module.exports = app;

