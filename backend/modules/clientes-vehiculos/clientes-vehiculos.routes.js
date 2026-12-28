const express = require('express');
const { requireRole } = require('../../middlewares/auth');
const controller = require('./clientes-vehiculos.controller');

const router = express.Router();

router.get('/buscar', controller.buscarClientes);
router.get('/:id/vehiculos', controller.listarVehiculosPorCliente);
router.get('/', controller.listar);
router.post('/clientes', requireRole('Administrador', 'Recepcionista'), controller.crearCliente);
router.post('/vehiculos', requireRole('Administrador', 'Recepcionista'), controller.crearVehiculo);

module.exports = router;
