const express = require('express');

const app = express();

// Middleware para recibir y procesar datos JSON.
app.use(express.json());

// Ruta inicial para comprobar que la API funciona.
app.get('/api/health', (req, res) => {
    res.status(200).json({
        status: 'OK',
        message: 'API de TECNOCONTROL funcionando correctamente'
    });
});

module.exports = app;

