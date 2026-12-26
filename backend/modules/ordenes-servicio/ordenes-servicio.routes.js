const express = require('express');
const router = express.Router();
const { requireRole } = require('../../middlewares/auth');
const controller = require('./ordenes-servicio.controller');

// Todos los roles autenticados pueden consultar órdenes; el controlador limita
// al Técnico a sus órdenes con asignación activa.
router.get('/', controller.listarOrdenes);
router.get('/:id/detalle', controller.consultarDetalleOrden);
router.post('/:id/observaciones', controller.agregarObservacion);
router.post('/:id/repuestos-cliente', controller.agregarRepuestoCliente);

// Cotización de mano de obra durante el diagnóstico.
router.post('/:id/cotizacion', requireRole('Administrador', 'Recepcionista', 'Técnico'), controller.crearCotizacion);
router.patch('/:id/cotizacion/:idCotizacion/respuesta', requireRole('Administrador', 'Recepcionista'), controller.responderCotizacion);

// Administrador y Recepcionista pueden registrar órdenes.
router.post('/', requireRole('Administrador', 'Recepcionista'), controller.crearOrden);

// Solo Administrador y Técnico pueden actualizar estados; el controlador
// comprueba que el Técnico tenga una asignación activa sobre esa orden.
router.patch('/:id/estado', requireRole('Administrador', 'Técnico'), controller.actualizarEstado);

// Anulación: exclusiva del Administrador y con motivo obligatorio.
router.patch('/:id/anular', requireRole('Administrador'), controller.anularOrden);

// Historial: Administrador o Técnico que haya participado en la orden.
router.get('/:id/asignaciones', controller.listarAsignaciones);

// Gestión de asignaciones: exclusiva del Administrador.
router.post('/:id/asignaciones', requireRole('Administrador'), controller.asignarTecnico);

module.exports = router;
