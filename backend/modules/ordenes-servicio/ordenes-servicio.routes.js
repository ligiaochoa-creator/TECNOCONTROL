const express = require('express');
const router = express.Router();
const { requireRole } = require('../../middlewares/auth');
const controller = require('./ordenes-servicio.controller');

router.get('/', controller.listarOrdenes);
router.post(
  '/',
  requireRole('Administrador', 'Recepcionista'),
  controller.crearOrden
);
router.patch('/:id/estado', controller.actualizarEstado);

module.exports = router;