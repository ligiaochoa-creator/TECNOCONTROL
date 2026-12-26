const express = require('express');
const { requireRole } = require('../../middlewares/auth');
const controller = require('./catalogo.controller');
const router = express.Router();

// Lectura disponible para usuarios autenticados.
router.get('/servicios', controller.listarServicios);
router.get('/configuracion', controller.obtenerConfiguracion);

// Solo Administrador administra catálogo y tarifa del taller.
router.post('/servicios', requireRole('Administrador'), controller.crearServicio);
router.put('/servicios/:id', requireRole('Administrador'), controller.actualizarServicio);
router.put('/configuracion', requireRole('Administrador'), controller.actualizarConfiguracion);

module.exports = router;
