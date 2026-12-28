
const express = require('express');

const router = express.Router();

const {
    obtenerResumenDashboard
} = require('./dashboard.controller');

// Consultar información del Dashboard.
router.get('/', obtenerResumenDashboard);
router.get('/resumen', obtenerResumenDashboard);

module.exports = router;
