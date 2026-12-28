import { useEffect, useMemo, useState } from 'react';
import { Activity, ClipboardList, Eye, Package, Plus, Search, Wrench, X } from 'lucide-react';
import './OrdenesServicio.css';
import { buscarClientes } from '../services/clientesVehiculosService.js';
import {
  listarOrdenes,
  crearOrden,
  actualizarEstadoOrden,
  anularOrden as anularOrdenApi,
  listarTecnicosActivos,
  listarVehiculosCliente,
  asignarTecnico,
  consultarDetalleOrden,
  agregarObservacionOrden,
  agregarRepuestoCliente,
  crearCotizacionOrden,
  responderCotizacionOrden,
  listarCatalogoServicios,
  obtenerConfiguracionTaller,
} from '../services/ordenesService.js';

const ESTADOS_ORDEN = [
  { codigo: 'REGISTRADA', nombre: 'Registrada' },
  { codigo: 'EN_DIAGNOSTICO', nombre: 'En diagnóstico' },
  { codigo: 'EN_REPARACION', nombre: 'En reparación' },
  { codigo: 'PENDIENTE_DE_REPUESTOS', nombre: 'Pendiente de repuestos' },
  { codigo: 'FINALIZADA', nombre: 'Finalizada' },
  { codigo: 'ENTREGADA', nombre: 'Entregada' },
  { codigo: 'ANULADA', nombre: 'Anulada' },
];

const TRANSICIONES_ESTADO = {
  REGISTRADA: ['EN_DIAGNOSTICO'],
  EN_DIAGNOSTICO: ['EN_REPARACION', 'PENDIENTE_DE_REPUESTOS'],
  EN_REPARACION: ['PENDIENTE_DE_REPUESTOS', 'FINALIZADA'],
  PENDIENTE_DE_REPUESTOS: ['EN_REPARACION'],
  FINALIZADA: ['ENTREGADA'],
  ENTREGADA: [],
  ANULADA: [],
};

const COLORES_ESTADO = {
  REGISTRADA: { backgroundColor: '#f59e0b', color: '#212529' },
  EN_DIAGNOSTICO: { backgroundColor: '#0d6efd', color: '#ffffff' },
  EN_REPARACION: { backgroundColor: '#8b5cf6', color: '#ffffff' },
  PENDIENTE_DE_REPUESTOS: { backgroundColor: '#f97316', color: '#ffffff' },
  FINALIZADA: { backgroundColor: '#16a34a', color: '#ffffff' },
  ENTREGADA: { backgroundColor: '#0f766e', color: '#ffffff' },
  ANULADA: { backgroundColor: '#dc2626', color: '#ffffff' },
};

function normalizarRol(rolActual) {
  return (rolActual || '').trim().toLowerCase();
}

function formatearFechaIngreso(fecha) {
  if (!fecha) return 'No disponible';
  const partes = String(fecha).slice(0, 10).split('-');
  if (partes.length !== 3) return String(fecha);
  const [anio, mes, dia] = partes;
  return `${dia}/${mes}/${anio}`;
}

function formatearMoneda(valor) {
  const numero = Number(valor || 0);
  return numero.toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
}

function obtenerIdTecnico(orden) {
  const raw =
    orden?.tecnicoAsignadoId ??
    orden?.id_tecnico_asignado ??
    orden?.id_tecnico ??
    orden?.tecnico_id ??
    orden?.usuario_tecnico_id ??
    null;

  if (raw === null || raw === undefined || raw === '') return null;
  const num = Number(raw);
  return Number.isNaN(num) ? null : num;
}

function OrdenesServicio({
  rolActual = 'Consulta',
  usuarioId = null,
  tecnicos = null,
}) {
  const rol = normalizarRol(rolActual);
  const idUsuarioActual =
    usuarioId !== null && usuarioId !== undefined && usuarioId !== ''
      ? Number(usuarioId)
      : null;

  const esAdministrador = rol === 'administrador';
  const esRecepcionista = rol === 'recepcionista';
  const esTecnico = rol === 'técnico' || rol === 'tecnico';
  const esConsulta = rol === 'consulta';

  const puedeCrearOrden = esAdministrador || esRecepcionista;
  const puedeAsignarTecnico = esAdministrador;
  const puedeAnularOrden = esAdministrador;

  const [ordenes, setOrdenes] = useState([]);
  const [tecnicosApi, setTecnicosApi] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [actualizandoId, setActualizandoId] = useState(null);
  const [asignacionesSeleccionadas, setAsignacionesSeleccionadas] = useState({});
  const [motivosCambioAsignacion, setMotivosCambioAsignacion] = useState({});

  const [busquedaCliente, setBusquedaCliente] = useState('');
  const [resultadosClientes, setResultadosClientes] = useState([]);
  const [clienteSeleccionado, setClienteSeleccionado] = useState(null);
  const [vehiculosCliente, setVehiculosCliente] = useState([]);
  const [vehiculoSeleccionadoId, setVehiculoSeleccionadoId] = useState('');
  const [buscandoClientes, setBuscandoClientes] = useState(false);
  const [cargandoVehiculos, setCargandoVehiculos] = useState(false);
  const [diagnostico, setDiagnostico] = useState('');
  const [tecnicoAsignadoId, setTecnicoAsignadoId] = useState('');
  const [avisoPermiso, setAvisoPermiso] = useState('');
  const [vista, setVista] = useState('buscar');
  const [filtros, setFiltros] = useState({ numero: '', placa: '', cliente: '', estado: '', fechaDesde: '', fechaHasta: '' });
  const [ordenDetalle, setOrdenDetalle] = useState(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const [modalDetalleAbierto, setModalDetalleAbierto] = useState(false);
  const [errorDetalle, setErrorDetalle] = useState('');
  const [ordenTecnicoModal, setOrdenTecnicoModal] = useState(null);
  const [ordenAnularModal, setOrdenAnularModal] = useState(null);
  const [motivoAnulacion, setMotivoAnulacion] = useState('');
  const [nuevaObservacion, setNuevaObservacion] = useState('');
  const [nuevoRepuesto, setNuevoRepuesto] = useState({ descripcion: '', cantidad: '1', observaciones: '' });
  const [catalogoServicios, setCatalogoServicios] = useState([]);
  const [tarifaHora, setTarifaHora] = useState(0);
  const [serviciosSeleccionados, setServiciosSeleccionados] = useState([]);
  const [busquedaServicios, setBusquedaServicios] = useState('');
  const [selectorServiciosAbierto, setSelectorServiciosAbierto] = useState(false);
  const [observacionesCotizacion, setObservacionesCotizacion] = useState('');
  const [observacionRespuestaCotizacion, setObservacionRespuestaCotizacion] = useState('');
  const [guardandoCotizacion, setGuardandoCotizacion] = useState(false);
  const [respondiendoCotizacion, setRespondiendoCotizacion] = useState(false);
  const [errorCotizacion, setErrorCotizacion] = useState('');
  const [mensajeCotizacion, setMensajeCotizacion] = useState('');

  const fuenteTecnicos = Array.isArray(tecnicos) ? tecnicos : tecnicosApi;
  const serviciosCotizacionSeleccionados = useMemo(() => serviciosSeleccionados
    .map((seleccion) => {
      const servicio = catalogoServicios.find((item) => Number(item.id_servicio) === Number(seleccion.id_servicio));
      if (!servicio) return null;
      const cantidad = Number(seleccion.cantidad || 1);
      const horas = Number(servicio.horas_estandar || 0);
      const subtotal = horas * cantidad * Number(tarifaHora || 0);
      return { ...servicio, cantidad, horas, subtotal };
    })
    .filter(Boolean), [serviciosSeleccionados, catalogoServicios, tarifaHora]);
  const totalCotizacionLocal = serviciosCotizacionSeleccionados.reduce((total, item) => total + item.subtotal, 0);
  const serviciosCatalogoDisponibles = useMemo(() => {
    const texto = busquedaServicios.trim().toLocaleLowerCase('es-CO');
    const idsSeleccionados = new Set(serviciosSeleccionados.map((item) => Number(item.id_servicio)));
    return catalogoServicios.filter((servicio) => {
      if (idsSeleccionados.has(Number(servicio.id_servicio))) return false;
      const textoServicio = `${servicio.nombre || ''} ${servicio.descripcion || ''}`.toLocaleLowerCase('es-CO');
      return !texto || textoServicio.includes(texto);
    });
  }, [catalogoServicios, busquedaServicios, serviciosSeleccionados]);
  const hayModalAbierto = vista === 'crear' || modalDetalleAbierto || Boolean(ordenTecnicoModal) || Boolean(ordenAnularModal);

  useEffect(() => {
    if (!hayModalAbierto) return undefined;
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const manejarEscape = (evento) => {
      if (evento.key !== 'Escape') return;
      if (ordenAnularModal) setOrdenAnularModal(null);
      else if (ordenTecnicoModal) setOrdenTecnicoModal(null);
      else if (modalDetalleAbierto) setModalDetalleAbierto(false);
      else if (vista === 'crear') setVista('buscar');
    };
    window.addEventListener('keydown', manejarEscape);
    return () => {
      document.body.style.overflow = overflowAnterior;
      window.removeEventListener('keydown', manejarEscape);
    };
  }, [hayModalAbierto, ordenAnularModal, ordenTecnicoModal, modalDetalleAbierto, vista]);

  // Regla de negocio: solo el rol Técnico activo es asignable como técnico
  const tecnicosAsignables = useMemo(
    () =>
      (fuenteTecnicos || []).filter((u) => {
        const rolU = normalizarRol(u?.rol || u?.nombre_rol);
        const activo = !u?.estado || String(u.estado).toUpperCase() === 'ACTIVO';
        return activo && (rolU === 'técnico' || rolU === 'tecnico');
      }),
    [fuenteTecnicos]
  );

  useEffect(() => {
    let activo = true;

    async function cargarDatos() {
      setCargando(true);
      setAvisoPermiso('');

      try {
        const listaOrdenes = await listarOrdenes();
        if (!activo) return;
        setOrdenes(listaOrdenes);

        if (puedeAsignarTecnico && !Array.isArray(tecnicos)) {
          const listaTecnicos = await listarTecnicosActivos();
          if (!activo) return;
          setTecnicosApi(listaTecnicos);
        }
      } catch (error) {
        if (!activo) return;
        setAvisoPermiso(
          error?.message || 'No se pudieron cargar las órdenes de servicio.'
        );
      } finally {
        if (activo) setCargando(false);
      }
    }

    cargarDatos();
    return () => {
      activo = false;
    };
  }, [puedeAsignarTecnico, rolActual, usuarioId, tecnicos]);

  useEffect(() => {
    const termino = busquedaCliente.trim();
    if (clienteSeleccionado || termino.length < 2) {
      setResultadosClientes([]);
      setBuscandoClientes(false);
      return undefined;
    }

    let cancelado = false;
    const temporizador = setTimeout(async () => {
      setBuscandoClientes(true);
      try {
        const coincidencias = await buscarClientes(termino);
        if (!cancelado) setResultadosClientes(coincidencias);
      } catch (error) {
        if (!cancelado) setAvisoPermiso(error?.message || 'No fue posible buscar clientes.');
      } finally {
        if (!cancelado) setBuscandoClientes(false);
      }
    }, 300);

    return () => {
      cancelado = true;
      clearTimeout(temporizador);
    };
  }, [busquedaCliente, clienteSeleccionado]);

  async function seleccionarCliente(clienteEncontrado) {
    setClienteSeleccionado(clienteEncontrado);
    setBusquedaCliente('');
    setResultadosClientes([]);
    setVehiculosCliente([]);
    setVehiculoSeleccionadoId('');
    setAvisoPermiso('');
    setCargandoVehiculos(true);
    try {
      const lista = await listarVehiculosCliente(clienteEncontrado.id);
      setVehiculosCliente(lista);
      if (lista.length) setVehiculoSeleccionadoId(String(lista[0].id));
    } catch (error) {
      setAvisoPermiso(error?.message || 'No fue posible consultar los vehículos del cliente.');
    } finally {
      setCargandoVehiculos(false);
    }
  }

  function cambiarCliente() {
    setClienteSeleccionado(null);
    setVehiculosCliente([]);
    setVehiculoSeleccionadoId('');
    setBusquedaCliente('');
    setResultadosClientes([]);
  }

  useEffect(() => {
    if (!tecnicoAsignadoId && tecnicosAsignables.length > 0) {
      setTecnicoAsignadoId(String(tecnicosAsignables[0].id));
    }
  }, [tecnicosAsignables, tecnicoAsignadoId]);

  // El Backend ya filtra las órdenes de Técnico por su historial de asignaciones.
  // No se vuelve a filtrar aquí porque una asignación finalizada sigue siendo consultable,
  // aunque ya no sea editable por ese técnico.
  const ordenesVisibles = ordenes;

  function puedeActualizarReparacion(orden) {
    const estado = orden.estadoCodigo;
    if (estado === 'ANULADA' || estado === 'ENTREGADA') return false;

    // Una orden finalizada solo puede pasar a entregada y esa acción es administrativa.
    if (estado === 'FINALIZADA') return esAdministrador;

    // La asignación debe existir antes de iniciar diagnóstico o reparación.
    if (obtenerIdTecnico(orden) === null) return false;
    if (esAdministrador) return true;

    if (esTecnico) {
      const idAsignado = obtenerIdTecnico(orden);
      return idUsuarioActual !== null &&
        !Number.isNaN(idUsuarioActual) &&
        idAsignado !== null &&
        idAsignado === idUsuarioActual;
    }
    return false;
  }

  function abrirModalAsignacion(orden) {
    const tecnicoActualId = obtenerIdTecnico(orden);
    const primerDisponible = tecnicosAsignables.find((item) => Number(item.id) !== tecnicoActualId);
    setAsignacionesSeleccionadas((prev) => ({ ...prev, [orden.id]: primerDisponible ? String(primerDisponible.id) : '' }));
    setMotivosCambioAsignacion((prev) => ({ ...prev, [orden.id]: '' }));
    setOrdenTecnicoModal(orden);
    setAvisoPermiso('');
  }

  async function asignarTecnicoAOrden(orden) {
    if (!puedeAsignarTecnico) {
      setAvisoPermiso('Solo Administrador puede asignar técnicos.');
      return;
    }

    const idTecnico = Number(asignacionesSeleccionadas[orden.id]);
    const tecnico = tecnicosAsignables.find((item) => Number(item.id) === idTecnico);
    const tecnicoActualId = obtenerIdTecnico(orden);
    const esReasignacion = tecnicoActualId !== null;
    const motivoCambio = String(motivosCambioAsignacion[orden.id] || '').trim();

    if (!Number.isInteger(idTecnico) || idTecnico <= 0 || !tecnico) {
      setAvisoPermiso('Selecciona un técnico activo para asignar a la orden.');
      return;
    }
    if (esReasignacion && idTecnico === tecnicoActualId) {
      setAvisoPermiso('Selecciona un técnico diferente al que ya está asignado.');
      return;
    }
    if (esReasignacion && !motivoCambio) {
      setAvisoPermiso('Indica el motivo del cambio de técnico para conservar la trazabilidad.');
      return;
    }

    setActualizandoId(orden.id);
    setAvisoPermiso('');
    try {
      await asignarTecnico(orden.id, idTecnico, '', motivoCambio);
      setOrdenes((prev) => prev.map((item) => item.id === orden.id
        ? { ...item, tecnicoAsignadoId: idTecnico, tecnicoAsignadoNombre: tecnico.nombre }
        : item));
      setAsignacionesSeleccionadas((prev) => ({ ...prev, [orden.id]: '' }));
      setMotivosCambioAsignacion((prev) => ({ ...prev, [orden.id]: '' }));
      setOrdenTecnicoModal(null);
      setAvisoPermiso(esReasignacion
        ? `Técnico cambiado correctamente. La asignación anterior de ${orden.tecnicoAsignadoNombre || 'el técnico anterior'} quedó en el historial como CANCELADA.`
        : 'Técnico asignado correctamente. La orden ya puede avanzar a diagnóstico.');
    } catch (error) {
      setAvisoPermiso(error?.message || 'No fue posible asignar el técnico.');
    } finally {
      setActualizandoId(null);
    }
  }

  async function agregarOrden(evento) {
    evento.preventDefault();
    setAvisoPermiso('');

    if (!puedeCrearOrden) {
      setAvisoPermiso('Tu rol no tiene permiso para crear órdenes de servicio.');
      return;
    }

    if (!clienteSeleccionado?.id || !vehiculoSeleccionadoId || !diagnostico.trim()) {
      setAvisoPermiso('Selecciona un cliente, uno de sus vehículos e ingresa una descripción.');
      return;
    }

    const tecnicoSeleccionado = tecnicosAsignables.find(
      (t) => Number(t.id) === Number(tecnicoAsignadoId)
    );

    const payload = {
      id_cliente: Number(clienteSeleccionado.id),
      id_vehiculo: Number(vehiculoSeleccionadoId),
      diagnostico: diagnostico.trim(),
      tecnico_asignado_id: puedeAsignarTecnico && tecnicoSeleccionado
        ? Number(tecnicoSeleccionado.id)
        : null,
    };

    setGuardando(true);
    try {
      const creada = await crearOrden(payload);
      const ordenNormalizada = {
        ...creada,
        tecnicoAsignadoId:
          creada?.tecnicoAsignadoId ?? payload.tecnico_asignado_id,
        tecnicoAsignadoNombre:
          creada?.tecnicoAsignadoNombre ||
          tecnicoSeleccionado?.nombre ||
          'Sin asignar',
      };

      setOrdenes((prev) => [ordenNormalizada, ...prev]);
      cambiarCliente();
      setDiagnostico('');
      setVista('buscar');
      setTecnicoAsignadoId(
        tecnicosAsignables[0]?.id ? String(tecnicosAsignables[0].id) : ''
      );
    } catch (error) {
      setAvisoPermiso(
        error?.message || 'No se pudo guardar la orden de servicio.'
      );
    } finally {
      setGuardando(false);
    }
  }

  async function cambiarEstado(orden, nuevoEstadoCodigo) {
    setAvisoPermiso('');

    if (nuevoEstadoCodigo === 'ANULADA') {
      setAvisoPermiso('La anulación debe realizarse mediante el botón Anular.');
      return;
    }

    const estadoActual = orden.estadoCodigo;
    const transicionesPermitidas = TRANSICIONES_ESTADO[estadoActual] || [];
    if (!transicionesPermitidas.includes(nuevoEstadoCodigo)) {
      setAvisoPermiso('El cambio solicitado no corresponde al flujo permitido de la orden.');
      return;
    }

    if (nuevoEstadoCodigo !== 'ENTREGADA' && obtenerIdTecnico(orden) === null) {
      setAvisoPermiso('Primero debes asignar un técnico a esta orden.');
      return;
    }

    if (!puedeActualizarReparacion(orden)) {
      setAvisoPermiso('No tienes permiso para actualizar esta reparación.');
      return;
    }

    setActualizandoId(orden.id);
    try {
      const actualizada = await actualizarEstadoOrden(orden.id, nuevoEstadoCodigo);
      const estadoFinal = actualizada?.estado || nuevoEstadoCodigo;

      setOrdenes((prev) =>
        prev.map((item) =>
          item.id === orden.id
            ? { ...item, ...actualizada, estadoCodigo: actualizada?.estadoCodigo || nuevoEstadoCodigo, estado: estadoFinal }
            : item
        )
      );
    } catch (error) {
      setAvisoPermiso(
        error?.message || 'No se pudo actualizar el estado de la orden.'
      );
    } finally {
      setActualizandoId(null);
    }
  }

  function anularOrden(orden) {
    if (!puedeAnularOrden) {
      setAvisoPermiso('Solo Administrador puede anular órdenes.');
      return;
    }
    setMotivoAnulacion('');
    setOrdenAnularModal(orden);
    setAvisoPermiso('');
  }

  async function confirmarAnulacion(evento) {
    evento.preventDefault();
    if (!ordenAnularModal || !motivoAnulacion.trim()) return;

    const orden = ordenAnularModal;
    setActualizandoId(orden.id);
    setAvisoPermiso('');
    try {
      const actualizada = await anularOrdenApi(orden.id, motivoAnulacion.trim());
      setOrdenes((prev) => prev.map((item) => item.id === orden.id
        ? { ...item, ...actualizada, estadoCodigo: actualizada?.estadoCodigo || 'ANULADA', estado: actualizada?.estado || 'Anulada' }
        : item));
      setOrdenAnularModal(null);
      setMotivoAnulacion('');
      setAvisoPermiso('La orden fue anulada y el motivo quedó registrado.');
    } catch (error) {
      setAvisoPermiso(error?.message || 'No se pudo anular la orden.');
    } finally {
      setActualizandoId(null);
    }
  }

  async function buscarConFiltros(evento) {
    evento?.preventDefault();
    setCargando(true);
    setAvisoPermiso('');
    try {
      const resultados = await listarOrdenes(filtros);
      setOrdenes(resultados);
    } catch (error) {
      setAvisoPermiso(error?.message || 'No fue posible buscar las órdenes.');
    } finally { setCargando(false); }
  }

  async function abrirDetalle(orden) {
    setModalDetalleAbierto(true);
    setCargandoDetalle(true);
    setErrorDetalle('');
    setErrorCotizacion('');
    setMensajeCotizacion('');
    setOrdenDetalle(null);
    setNuevaObservacion('');
    setNuevoRepuesto({ descripcion: '', cantidad: '1', observaciones: '' });
    setServiciosSeleccionados([]);
    setObservacionesCotizacion('');
    setObservacionRespuestaCotizacion('');
    try {
      const detalle = await consultarDetalleOrden(orden.id);
      setOrdenDetalle(detalle);
      const [catalogo, configuracion] = await Promise.all([
        listarCatalogoServicios().catch(() => []),
        obtenerConfiguracionTaller().catch(() => null),
      ]);
      setCatalogoServicios(Array.isArray(catalogo) ? catalogo.filter((item) => Number(item.activo) === 1) : []);
      setTarifaHora(Number(configuracion?.tarifa_hora || 0));
    } catch (error) {
      setErrorDetalle(error?.message || 'No fue posible consultar el detalle de la orden.');
    } finally {
      setCargandoDetalle(false);
    }
  }

  async function recargarDetalleActual() {
    if (!ordenDetalle?.orden?.id) return;
    const detalle = await consultarDetalleOrden(ordenDetalle.orden.id);
    setOrdenDetalle(detalle);
  }

  function alternarServicioCotizacion(idServicio) {
    const id = Number(idServicio);
    setServiciosSeleccionados((actuales) => actuales.some((item) => Number(item.id_servicio) === id)
      ? actuales.filter((item) => Number(item.id_servicio) !== id)
      : [...actuales, { id_servicio: id, cantidad: 1 }]);
  }

  function actualizarCantidadCotizacion(idServicio, cantidad) {
    setServiciosSeleccionados((actuales) => actuales.map((item) =>
      Number(item.id_servicio) === Number(idServicio) ? { ...item, cantidad } : item
    ));
  }

  async function enviarCotizacion(evento) {
    evento.preventDefault();
    if (!ordenDetalle?.orden?.id || serviciosSeleccionados.length === 0) return;
    setGuardandoCotizacion(true);
    setErrorCotizacion('');
    setMensajeCotizacion('');
    try {
      await crearCotizacionOrden(ordenDetalle.orden.id, {
        servicios: serviciosSeleccionados.map((item) => ({
          id_servicio: Number(item.id_servicio),
          cantidad: Number(item.cantidad),
        })),
        observaciones: observacionesCotizacion.trim(),
      });
      setServiciosSeleccionados([]);
      setObservacionesCotizacion('');
      setMensajeCotizacion('Cotización enviada para aprobación del cliente.');
      await recargarDetalleActual();
      await buscarConFiltros();
    } catch (error) {
      setErrorCotizacion(error?.message || 'No fue posible enviar la cotización.');
    } finally {
      setGuardandoCotizacion(false);
    }
  }

  async function registrarRespuestaCotizacion(estado) {
    const cotizacion = ordenDetalle?.cotizacion;
    if (!cotizacion?.id_cotizacion) return;
    if (!observacionRespuestaCotizacion.trim()) {
      setErrorCotizacion('Indica cómo respondió el cliente antes de registrar la respuesta.');
      return;
    }
    setRespondiendoCotizacion(true);
    setErrorCotizacion('');
    setMensajeCotizacion('');
    try {
      await responderCotizacionOrden(ordenDetalle.orden.id, cotizacion.id_cotizacion, {
        estado,
        observacion_respuesta: observacionRespuestaCotizacion.trim(),
      });
      setObservacionRespuestaCotizacion('');
      setMensajeCotizacion(estado === 'APROBADA'
        ? 'Aprobación del cliente registrada. La orden puede avanzar a En reparación.'
        : 'Rechazo del cliente registrado. Puedes preparar una nueva versión de la cotización.');
      await recargarDetalleActual();
      await buscarConFiltros();
    } catch (error) {
      setErrorCotizacion(error?.message || 'No fue posible registrar la respuesta del cliente.');
    } finally {
      setRespondiendoCotizacion(false);
    }
  }

  async function guardarObservacion(evento) {
    evento.preventDefault();
    if (!ordenDetalle || !nuevaObservacion.trim()) return;
    try {
      await agregarObservacionOrden(ordenDetalle.orden.id, nuevaObservacion.trim());
      setNuevaObservacion('');
      await recargarDetalleActual();
    } catch (error) { setAvisoPermiso(error?.message || 'No fue posible guardar la observación.'); }
  }

  async function guardarRepuesto(evento) {
    evento.preventDefault();
    if (!ordenDetalle) return;
    try {
      await agregarRepuestoCliente(ordenDetalle.orden.id, { ...nuevoRepuesto, cantidad: Number(nuevoRepuesto.cantidad) });
      setNuevoRepuesto({ descripcion: '', cantidad: '1', observaciones: '' });
      await recargarDetalleActual();
    } catch (error) { setAvisoPermiso(error?.message || 'No fue posible registrar el repuesto.'); }
  }

  const totalOrdenes = ordenesVisibles.length;
  const ordenesEnDiagnostico = ordenesVisibles.filter((orden) => orden.estadoCodigo === 'EN_DIAGNOSTICO').length;
  const ordenesEnReparacion = ordenesVisibles.filter((orden) => orden.estadoCodigo === 'EN_REPARACION').length;
  const ordenesPendientes = ordenesVisibles.filter((orden) => orden.estadoCodigo === 'PENDIENTE_DE_REPUESTOS').length;

  return (
    <div className="os-page">
      {avisoPermiso && (
        <div className="os-feedback" role="status">
          <span>{avisoPermiso}</span>
          <button type="button" aria-label="Cerrar aviso" onClick={() => setAvisoPermiso('')}><X size={18} aria-hidden="true" /></button>
        </div>
      )}

      <header className="os-page-header">
        <div>
          <span className="os-eyebrow">CENTRO DE CONTROL DEL TALLER</span>
          <h1>Órdenes de servicio</h1>
          <p>Administra el ingreso, seguimiento y atención de los vehículos del taller.</p>
        </div>
        {puedeCrearOrden && (
          <button type="button" className="os-primary-button" onClick={() => { setVista('crear'); setAvisoPermiso(''); }}>
            <Plus size={17} aria-hidden="true" /> Nueva orden
          </button>
        )}
      </header>

      <section className="os-metrics" aria-label="Resumen de órdenes">
        <article className="os-metric-card">
          <span className="os-metric-icon os-metric-icon--blue" aria-hidden="true"><ClipboardList size={19} /></span>
          <div><strong>{totalOrdenes}</strong><span>Órdenes visibles</span></div>
        </article>
        <article className="os-metric-card">
          <span className="os-metric-icon os-metric-icon--cyan" aria-hidden="true"><Activity size={19} /></span>
          <div><strong>{ordenesEnDiagnostico}</strong><span>En diagnóstico</span></div>
        </article>
        <article className="os-metric-card">
          <span className="os-metric-icon os-metric-icon--violet" aria-hidden="true"><Wrench size={19} /></span>
          <div><strong>{ordenesEnReparacion}</strong><span>En reparación</span></div>
        </article>
        <article className="os-metric-card">
          <span className="os-metric-icon os-metric-icon--amber" aria-hidden="true"><Package size={19} /></span>
          <div><strong>{ordenesPendientes}</strong><span>Pendientes de repuestos</span></div>
        </article>
      </section>

      <section className="os-panel">
        <div className="os-panel-heading">
          <div>
            <span className="os-eyebrow">SEGUIMIENTO OPERATIVO</span>
            <h2>Órdenes registradas <span>({totalOrdenes})</span></h2>
          </div>
          {esConsulta && <span className="os-readonly-tag">Solo consulta</span>}
        </div>

        <form className="os-filter-form" onSubmit={buscarConFiltros}>
          <label className="os-search-field">
            <Search size={15} aria-hidden="true" />
            <input aria-label="Número de orden" placeholder="N.º de orden" value={filtros.numero} onChange={(e) => setFiltros((p) => ({ ...p, numero: e.target.value }))} />
          </label>
          <label className="os-search-field">
            <Search size={15} aria-hidden="true" />
            <input aria-label="Placa" placeholder="Placa" value={filtros.placa} onChange={(e) => setFiltros((p) => ({ ...p, placa: e.target.value }))} />
          </label>
          <label className="os-search-field os-search-field--wide">
            <Search size={15} aria-hidden="true" />
            <input aria-label="Cliente o documento" placeholder="Cliente o documento" value={filtros.cliente} onChange={(e) => setFiltros((p) => ({ ...p, cliente: e.target.value }))} />
          </label>
          <select aria-label="Filtrar por estado" className="os-filter-select" value={filtros.estado} onChange={(e) => setFiltros((p) => ({ ...p, estado: e.target.value }))}>
            <option value="">Todos los estados</option>
            {ESTADOS_ORDEN.map((estado) => <option key={estado.codigo} value={estado.codigo}>{estado.nombre}</option>)}
          </select>
          <label className="os-date-field"><span>Desde</span><input type="date" aria-label="Fecha desde" value={filtros.fechaDesde} onChange={(e) => setFiltros((p) => ({ ...p, fechaDesde: e.target.value }))} /></label>
          <label className="os-date-field"><span>Hasta</span><input type="date" aria-label="Fecha hasta" value={filtros.fechaHasta} onChange={(e) => setFiltros((p) => ({ ...p, fechaHasta: e.target.value }))} /></label>
          <div className="os-filter-actions">
            <button className="os-primary-button os-primary-button--small" type="submit" disabled={cargando}>Buscar</button>
            <button className="os-secondary-button os-secondary-button--small" type="button" onClick={() => {
              const vacios = { numero: '', placa: '', cliente: '', estado: '', fechaDesde: '', fechaHasta: '' };
              setFiltros(vacios);
              setCargando(true);
              listarOrdenes().then(setOrdenes).catch((error) => setAvisoPermiso(error?.message || 'No fue posible cargar las órdenes.')).finally(() => setCargando(false));
            }}>Limpiar filtros</button>
          </div>
        </form>

        <div className="os-table-wrap">
          <table className="os-table">
            <thead>
              <tr>
                <th>Orden</th>
                <th>Vehículo</th>
                <th>Cliente</th>
                <th>Ingreso</th>
                <th>Descripción</th>
                <th>Técnico responsable</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {cargando ? (
                <tr><td colSpan="8" className="os-table-message"><span className="os-spinner" /> Cargando órdenes...</td></tr>
              ) : ordenesVisibles.map((orden) => {
                const editable = puedeActualizarReparacion(orden);
                const ocupada = actualizandoId === orden.id;
                const estadoStyle = COLORES_ESTADO[orden.estadoCodigo] || { backgroundColor: '#64748b', color: '#ffffff' };
                const permiteAsignacion = puedeAsignarTecnico && !['ANULADA', 'FINALIZADA', 'ENTREGADA'].includes(orden.estadoCodigo);
                return (
                  <tr key={orden.id}>
                    <td><span className="os-order-number">#{orden.id}</span></td>
                    <td><strong className="os-plate">{orden.placa || 'Sin placa'}</strong></td>
                    <td><span className="os-cell-primary">{orden.cliente || 'Cliente no disponible'}</span></td>
                    <td><span className="os-date-text">{formatearFechaIngreso(orden.fechaIngreso)}</span></td>
                    <td><span className="os-description">{orden.diagnostico || 'Sin descripción'}</span></td>
                    <td>
                      <span className="os-technician-name">{orden.tecnicoAsignadoNombre || 'Sin asignar'}</span>
                      {permiteAsignacion && (
                        <button type="button" className="os-text-action" disabled={ocupada || tecnicosAsignables.filter((tec) => Number(tec.id) !== obtenerIdTecnico(orden)).length === 0} onClick={() => abrirModalAsignacion(orden)}>
                          {obtenerIdTecnico(orden) !== null ? 'Cambiar técnico' : 'Asignar técnico'}
                        </button>
                      )}
                      {permiteAsignacion && tecnicosAsignables.filter((tec) => Number(tec.id) !== obtenerIdTecnico(orden)).length === 0 && (
                        <small className="os-inline-warning">{obtenerIdTecnico(orden) !== null ? 'No hay otro técnico activo.' : 'No hay técnicos activos.'}</small>
                      )}
                    </td>
                    <td><span className="os-status-pill" style={{ backgroundColor: estadoStyle.backgroundColor, color: estadoStyle.color }}>{orden.estado}</span></td>
                    <td>
                      <div className="os-row-actions">
                        <button type="button" className="os-icon-button os-detail-action" title="Ver detalle de la orden" aria-label={`Ver detalle de la orden ${orden.id}`} onClick={() => abrirDetalle(orden)}><Eye size={15} /><span>Ver</span></button>
                        <select className="os-state-select" aria-label={`Actualizar estado de la orden ${orden.id}`} value={orden.estadoCodigo} disabled={!editable || ocupada} title={!obtenerIdTecnico(orden) && orden.estadoCodigo !== 'FINALIZADA' ? 'Primero asigna un técnico' : 'Actualizar estado de la orden'} onChange={(e) => cambiarEstado(orden, e.target.value)}>
                          <option value={orden.estadoCodigo}>{orden.estado}</option>
                          {ESTADOS_ORDEN.filter((estado) => TRANSICIONES_ESTADO[orden.estadoCodigo]?.includes(estado.codigo) && estado.codigo !== 'ANULADA' && (estado.codigo !== 'ENTREGADA' || esAdministrador)).map((estado) => <option key={estado.codigo} value={estado.codigo}>{estado.nombre}</option>)}
                        </select>
                        {puedeAnularOrden && orden.estadoCodigo !== 'ANULADA' && !['FINALIZADA', 'ENTREGADA'].includes(orden.estadoCodigo) && (
                          <button type="button" className="os-icon-button os-icon-button--danger" title="Anular orden" aria-label={`Anular orden ${orden.id}`} disabled={ocupada} onClick={() => anularOrden(orden)}><X size={18} aria-hidden="true" /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!cargando && ordenesVisibles.length === 0 && (
                <tr><td colSpan="8" className="os-empty-state"><span className="os-empty-icon">▤</span><strong>No hay órdenes para mostrar</strong><span>Prueba cambiando los filtros o registra una nueva orden.</span></td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="os-panel-footer"><span>Los cambios de estado y las asignaciones se guardan en el sistema.</span><span>{totalOrdenes} registro(s)</span></div>
      </section>

      {vista === 'crear' && puedeCrearOrden && (
        <div className="os-modal-backdrop" onMouseDown={(evento) => { if (evento.target === evento.currentTarget && !guardando) setVista('buscar'); }}>
          <section className="os-modal os-modal--create" role="dialog" aria-modal="true" aria-labelledby="os-create-title">
            <header className="os-modal-header">
              <div><span className="os-eyebrow">RECEPCIÓN DEL VEHÍCULO</span><h2 id="os-create-title">Nueva orden de servicio</h2><p>Registra el ingreso del vehículo y el motivo de atención.</p></div>
              <button type="button" className="os-modal-close" aria-label="Cerrar" onClick={() => !guardando && setVista('buscar')}><X size={18} aria-hidden="true" /></button>
            </header>
            <form onSubmit={agregarOrden}>
              <div className="os-modal-body">
                <div className="os-form-section-title"><span>01</span><div><strong>Cliente y vehículo</strong><small>Selecciona quién solicita el servicio y el vehículo que ingresa.</small></div></div>
                <div className="os-form-grid">
                  <div className="os-form-group os-form-group--full os-client-search">
                    <label htmlFor="buscarClienteOrden">Buscar cliente <em>*</em></label>
                    {clienteSeleccionado ? (
                      <div className="os-selected-client">
                        <div className="os-avatar">{String(clienteSeleccionado.cliente || 'C').trim().charAt(0).toUpperCase()}</div>
                        <div className="os-selected-client-info"><strong>{clienteSeleccionado.cliente}</strong><span>Documento: {clienteSeleccionado.documento}{clienteSeleccionado.telefono ? ` · ${clienteSeleccionado.telefono}` : ''}</span></div>
                        <button type="button" className="os-link-button" onClick={cambiarCliente} disabled={guardando}>Cambiar</button>
                      </div>
                    ) : (
                      <>
                        <input id="buscarClienteOrden" type="search" className="os-input" placeholder="Documento, nombre o apellido..." value={busquedaCliente} onChange={(e) => setBusquedaCliente(e.target.value)} disabled={guardando} autoComplete="off" />
                        {buscandoClientes && <small className="os-field-hint">Buscando clientes...</small>}
                        {!buscandoClientes && busquedaCliente.trim().length >= 2 && (
                          <div className="os-client-results">
                            {resultadosClientes.length ? resultadosClientes.map((item) => (
                              <button key={item.id} type="button" className="os-client-result" onClick={() => seleccionarCliente(item)}>
                                <span className="os-avatar os-avatar--small">{String(item.cliente || 'C').trim().charAt(0).toUpperCase()}</span>
                                <span><strong>{item.cliente}</strong><small>Documento: {item.documento}{item.telefono ? ` · ${item.telefono}` : ''}</small></span>
                              </button>
                            )) : <div className="os-client-no-result">No se encontraron clientes.</div>}
                          </div>
                        )}
                        <small className="os-field-hint">Escribe al menos dos caracteres para buscar.</small>
                      </>
                    )}
                  </div>
                  <div className="os-form-group os-form-group--full">
                    <label htmlFor="vehiculoOrden">Vehículo asociado <em>*</em></label>
                    <select id="vehiculoOrden" className="os-input" value={vehiculoSeleccionadoId} onChange={(e) => setVehiculoSeleccionadoId(e.target.value)} disabled={!clienteSeleccionado || cargandoVehiculos || guardando || vehiculosCliente.length === 0}>
                      <option value="">{!clienteSeleccionado ? 'Primero selecciona un cliente' : cargandoVehiculos ? 'Cargando vehículos...' : vehiculosCliente.length ? 'Selecciona un vehículo' : 'El cliente no tiene vehículos activos'}</option>
                      {vehiculosCliente.map((vehiculo) => <option key={vehiculo.id} value={vehiculo.id}>{vehiculo.placa} · {vehiculo.marca} {vehiculo.linea} {vehiculo.modelo}</option>)}
                    </select>
                    {clienteSeleccionado && vehiculosCliente.length === 0 && !cargandoVehiculos && <small className="os-field-hint os-field-hint--error">Este cliente no tiene vehículos activos asociados.</small>}
                  </div>
                </div>

                <div className="os-form-section-title os-form-section-title--second"><span>02</span><div><strong>Motivo de ingreso</strong><small>Describe lo que reporta el cliente al entregar el vehículo.</small></div></div>
                <div className="os-form-group">
                  <label htmlFor="diagnostico">Descripción <em>*</em></label>
                  <textarea id="diagnostico" rows="4" className="os-input os-textarea" placeholder="Describe el motivo de ingreso o la solicitud inicial..." value={diagnostico} onChange={(e) => setDiagnostico(e.target.value)} disabled={guardando} />
                  <small className="os-field-hint">La fecha y hora de ingreso se registran automáticamente al guardar la orden.</small>
                </div>

                {puedeAsignarTecnico && (
                  <div className="os-form-group os-form-group--full os-optional-assignment">
                    <label htmlFor="tecnico">Asignar técnico <span>(opcional)</span></label>
                    <select id="tecnico" className="os-input" value={tecnicoAsignadoId} onChange={(e) => setTecnicoAsignadoId(e.target.value)} disabled={guardando}>
                      <option value="">Sin asignar por ahora</option>
                      {tecnicosAsignables.map((tec) => <option key={tec.id} value={tec.id}>{tec.nombre}</option>)}
                    </select>
                    <small className="os-field-hint">Puedes asignarlo ahora o hacerlo después desde el listado de órdenes.</small>
                  </div>
                )}
              </div>
              <footer className="os-modal-footer">
                <button type="button" className="os-secondary-button" onClick={() => setVista('buscar')} disabled={guardando}>Cancelar</button>
                <button type="submit" className="os-primary-button" disabled={guardando || !clienteSeleccionado || !vehiculoSeleccionadoId || !diagnostico.trim()}>{guardando ? 'Guardando orden...' : 'Guardar orden'}</button>
              </footer>
            </form>
          </section>
        </div>
      )}

      {modalDetalleAbierto && (
        <div className="os-modal-backdrop" onMouseDown={(evento) => { if (evento.target === evento.currentTarget) setModalDetalleAbierto(false); }}>
          <section className="os-modal os-modal--detail" role="dialog" aria-modal="true" aria-labelledby="os-detail-title">
            <header className="os-modal-header">
              <div><span className="os-eyebrow">SEGUIMIENTO Y TRAZABILIDAD</span><h2 id="os-detail-title">{ordenDetalle?.orden?.id ? `Orden #${ordenDetalle.orden.id}` : 'Detalle de orden'}</h2><p>Consulta el avance, las asignaciones y los registros asociados al servicio.</p></div>
              <button type="button" className="os-modal-close" aria-label="Cerrar detalle" onClick={() => setModalDetalleAbierto(false)}><X size={18} aria-hidden="true" /></button>
            </header>
            <div className="os-modal-body">
              {cargandoDetalle && <div className="os-loading-panel"><span className="os-spinner" /> Cargando detalle de la orden...</div>}
              {!cargandoDetalle && errorDetalle && <div className="os-inline-error" role="alert">{errorDetalle}</div>}
              {!cargandoDetalle && !errorDetalle && ordenDetalle && (
                <>
                  <div className="os-detail-summary">
                    <div className="os-detail-summary-item"><span>CLIENTE</span><strong>{ordenDetalle.orden.cliente}</strong><small>Documento: {ordenDetalle.orden.documento || 'No disponible'}</small></div>
                    <div className="os-detail-summary-item"><span>VEHÍCULO</span><strong>{ordenDetalle.orden.placa || 'Sin placa'}</strong><small>{[ordenDetalle.orden.marca, ordenDetalle.orden.linea, ordenDetalle.orden.modelo].filter(Boolean).join(' ') || 'Datos no disponibles'}</small></div>
                    <div className="os-detail-summary-item"><span>FECHA DE INGRESO</span><strong>{formatearFechaIngreso(ordenDetalle.orden.fecha_ingreso)}</strong><small>Registro automático</small></div>
                    <div className="os-detail-summary-item"><span>ESTADO ACTUAL</span><strong><span className="os-status-pill" style={COLORES_ESTADO[ordenDetalle.orden.estadoCodigo] || {}}>{ordenDetalle.orden.estado}</span></strong><small>Orden de servicio</small></div>
                  </div>
                  <div className="os-detail-description"><span>DESCRIPCIÓN DE INGRESO</span><p>{ordenDetalle.orden.diagnostico || 'Sin descripción registrada.'}</p></div>

                  {(() => {
                    const cotizacion = ordenDetalle.cotizacion;
                    const estadoOrden = ordenDetalle.orden.estadoCodigo;
                    const esTecnicoAsignado = (ordenDetalle.asignaciones || []).some((item) =>
                      Number(item.id_usuario) === Number(idUsuarioActual) && String(item.estado_asignacion).toUpperCase() === 'ACTIVA'
                    );
                    const puedeElaborarCotizacion = ['administrador', 'recepcionista'].includes(rol) || (esTecnico && esTecnicoAsignado);
                    const puedeResponderCotizacion = esAdministrador || esRecepcionista;
                    const puedeNuevaCotizacion = puedeElaborarCotizacion && (
                      (estadoOrden === 'EN_DIAGNOSTICO' && (!cotizacion || (cotizacion.estado === 'RECHAZADA' && cotizacion.tipo !== 'ADICIONAL')))
                      || (estadoOrden === 'EN_REPARACION' && cotizacion?.estado === 'APROBADA')
                      || (estadoOrden === 'EN_REPARACION' && cotizacion?.estado === 'RECHAZADA' && cotizacion.tipo === 'ADICIONAL')
                    );
                    const esCotizacionAdicional = puedeNuevaCotizacion && estadoOrden === 'EN_REPARACION';
                    const cotizacionPendiente = cotizacion?.estado === 'PENDIENTE_APROBACION';
                    const cotizacionAprobada = cotizacion?.estado === 'APROBADA';
                    const cotizacionRechazada = cotizacion?.estado === 'RECHAZADA';
                    return (
                      <section className="os-detail-section os-quote-section">
                        <div className="os-section-heading">
                          <div><span className="os-eyebrow">DIAGNÓSTICO Y COTIZACIÓN</span><h3>Servicios y mano de obra</h3><p>Selecciona los trabajos identificados durante la revisión técnica.</p></div>
                          {cotizacion && <span className={`os-quote-status os-quote-status--${cotizacion.estado.toLowerCase()}`}>{cotizacion.estado === 'PENDIENTE_APROBACION' ? 'Pendiente de aprobación' : cotizacion.estado === 'APROBADA' ? 'Aprobada' : 'Rechazada'}</span>}
                        </div>

                        {errorCotizacion && <div className="os-inline-error" role="alert">{errorCotizacion}</div>}
                        {mensajeCotizacion && <div className="os-quote-feedback" role="status">{mensajeCotizacion}</div>}

                        {cotizacion && (
                          <div className="os-quote-current">
                            <div className="os-quote-current-heading"><div><strong>{cotizacion.tipo === 'ADICIONAL' ? 'Cotización complementaria' : 'Cotización inicial'} v{cotizacion.numero_version}</strong><small>Tarifa aplicada: {formatearMoneda(cotizacion.tarifa_hora)} / hora</small></div><span>{new Date(cotizacion.fecha_creacion).toLocaleString('es-CO')}</span></div>
                            <div className="os-quote-table-wrap"><table className="os-quote-table"><thead><tr><th>Servicio</th><th>Cantidad</th><th>Horas</th><th>Mano de obra</th></tr></thead><tbody>{(cotizacion.detalles || []).map((item) => <tr key={item.id_cotizacion_detalle}><td><strong>{item.nombre_servicio}</strong>{item.descripcion && <small>{item.descripcion}</small>}</td><td>{Number(item.cantidad).toLocaleString('es-CO')}</td><td>{Number(item.horas_estandar).toLocaleString('es-CO')} h</td><td>{formatearMoneda(item.subtotal_mano_obra)}</td></tr>)}</tbody></table></div>
                            <div className="os-quote-total"><span>Total estimado de mano de obra</span><strong>{formatearMoneda(cotizacion.total_mano_obra)}</strong></div>
                            {cotizacion.observaciones && <p className="os-quote-note">Nota: {cotizacion.observaciones}</p>}
                            {cotizacion.observacion_respuesta && <p className="os-quote-note">Respuesta registrada por {cotizacion.respondido_por_nombre || 'personal del taller'}: {cotizacion.observacion_respuesta}</p>}
                            {cotizacionPendiente && puedeResponderCotizacion && (
                              <div className="os-quote-response">
                                <label htmlFor="osRespuestaCotizacion">Confirmación del cliente <em>*</em></label>
                                <textarea id="osRespuestaCotizacion" className="os-input os-textarea" rows="2" minLength="5" maxLength="500" value={observacionRespuestaCotizacion} onChange={(e) => setObservacionRespuestaCotizacion(e.target.value)} placeholder="Ej. Cliente aprueba por llamada telefónica / WhatsApp / firma..." />
                                <div className="os-quote-response-actions"><button type="button" className="os-secondary-button os-secondary-button--small" onClick={() => registrarRespuestaCotizacion('RECHAZADA')} disabled={respondiendoCotizacion || observacionRespuestaCotizacion.trim().length < 5}>Registrar rechazo</button><button type="button" className="os-primary-button os-primary-button--small" onClick={() => registrarRespuestaCotizacion('APROBADA')} disabled={respondiendoCotizacion || observacionRespuestaCotizacion.trim().length < 5}>{respondiendoCotizacion ? 'Registrando...' : 'Registrar aprobación'}</button></div>
                              </div>
                            )}
                            {cotizacionPendiente && !puedeResponderCotizacion && <p className="os-quote-hint">La cotización está pendiente. Administrador o Recepcionista debe registrar la respuesta del cliente.</p>}
                            {cotizacionAprobada && <p className="os-quote-approved-note">La cotización fue aprobada. La orden puede avanzar al estado <strong>En reparación</strong>.</p>}
                            {cotizacionRechazada && <p className="os-quote-rejected-note">El cliente rechazó esta versión. Puedes preparar una nueva versión durante la misma etapa de la orden.</p>}
                          </div>
                        )}

                        {puedeNuevaCotizacion && (
                          <form className="os-quote-builder" onSubmit={enviarCotizacion}>
                            <div className="os-quote-builder-heading"><div><strong>{cotizacionRechazada ? 'Preparar nueva versión' : esCotizacionAdicional ? 'Agregar trabajo adicional' : 'Agregar servicios identificados'}</strong><small>{esCotizacionAdicional ? 'Se añadirá al valor previamente aprobado si el cliente acepta estos trabajos adicionales. ' : ''}La tarifa actual del taller es {formatearMoneda(tarifaHora)} por hora. El servidor vuelve a calcular y conserva los valores al enviar.</small></div><span className="os-quote-rate">{formatearMoneda(tarifaHora)} <small>/ hora</small></span></div>
                            {!tarifaHora && <p className="os-quote-hint">El Administrador debe configurar una tarifa por hora válida en Catálogo de servicios antes de elaborar cotizaciones.</p>}
                            {catalogoServicios.length ? (
                              <>
                                <div
                                  className="os-service-picker"
                                  onBlur={(e) => {
                                    if (!e.currentTarget.contains(e.relatedTarget)) setSelectorServiciosAbierto(false);
                                  }}
                                >
                                  <label className="os-service-picker-label" htmlFor="osBuscarServicio">Buscar y agregar servicios</label>
                                  <div className="os-service-search">
                                    <Search size={16} aria-hidden="true" />
                                    <input
                                      id="osBuscarServicio"
                                      type="search"
                                      className="os-input"
                                      placeholder="Buscar por nombre o descripción..."
                                      value={busquedaServicios}
                                      onChange={(e) => {
                                        setBusquedaServicios(e.target.value);
                                        setSelectorServiciosAbierto(true);
                                      }}
                                      onFocus={() => setSelectorServiciosAbierto(true)}
                                      aria-expanded={selectorServiciosAbierto}
                                      aria-controls="osListaServiciosCatalogo"
                                      autoComplete="off"
                                    />
                                    {busquedaServicios && (
                                      <button type="button" className="os-service-clear" onClick={() => { setBusquedaServicios(''); setSelectorServiciosAbierto(true); }} aria-label="Limpiar búsqueda">
                                        <X size={14} />
                                      </button>
                                    )}
                                  </div>
                                  {selectorServiciosAbierto && (
                                    <div className="os-service-dropdown" id="osListaServiciosCatalogo" role="listbox" aria-label="Servicios disponibles">
                                      {serviciosCatalogoDisponibles.length ? serviciosCatalogoDisponibles.map((servicio) => {
                                        const horas = Number(servicio.horas_estandar || 0);
                                        const subtotal = horas * Number(tarifaHora || 0);
                                        return (
                                          <button
                                            type="button"
                                            role="option"
                                            aria-selected="false"
                                            className="os-service-option"
                                            key={servicio.id_servicio}
                                            onMouseDown={(e) => e.preventDefault()}
                                            onClick={() => {
                                              alternarServicioCotizacion(servicio.id_servicio);
                                              setBusquedaServicios('');
                                              setSelectorServiciosAbierto(false);
                                            }}
                                            disabled={!tarifaHora || guardandoCotizacion}
                                          >
                                            <span className="os-service-option-info">
                                              <strong>{servicio.nombre}</strong>
                                              {servicio.descripcion && <small>{servicio.descripcion}</small>}
                                              <small>{horas.toLocaleString('es-CO')} horas estándar</small>
                                            </span>
                                            <span className="os-service-option-price">
                                              <strong>{formatearMoneda(subtotal)}</strong>
                                              <small>Agregar <Plus size={12} aria-hidden="true" /></small>
                                            </span>
                                          </button>
                                        );
                                      }) : (
                                        <p className="os-service-no-results">
                                          {busquedaServicios.trim()
                                            ? 'No encontramos servicios con esa búsqueda.'
                                            : 'Ya agregaste todos los servicios activos del catálogo.'}
                                        </p>
                                      )}
                                    </div>
                                  )}
                                  <small className="os-service-picker-hint">
                                    Busca un servicio y selecciónalo para agregarlo a la cotización.
                                  </small>
                                </div>

                                <div className="os-quote-selected">
                                  <div className="os-quote-selected-heading">
                                    <strong>Servicios seleccionados</strong>
                                    <span>{serviciosCotizacionSeleccionados.length}</span>
                                  </div>
                                  {serviciosCotizacionSeleccionados.length ? (
                                    <div className="os-quote-selected-list">
                                      {serviciosCotizacionSeleccionados.map((servicio) => (
                                        <article className="os-quote-selected-item" key={servicio.id_servicio}>
                                          <div className="os-quote-selected-info">
                                            <strong>{servicio.nombre}</strong>
                                            {servicio.descripcion && <small>{servicio.descripcion}</small>}
                                            <span>{Number(servicio.horas).toLocaleString('es-CO')} h estándar por unidad</span>
                                          </div>
                                          <label className="os-quote-selected-quantity">
                                            Cantidad
                                            <input
                                              type="number"
                                              min="0.1"
                                              max="100"
                                              step="0.1"
                                              value={serviciosSeleccionados.find((item) => Number(item.id_servicio) === Number(servicio.id_servicio))?.cantidad ?? 1}
                                              onChange={(e) => actualizarCantidadCotizacion(servicio.id_servicio, e.target.value)}
                                              disabled={guardandoCotizacion}
                                            />
                                          </label>
                                          <strong className="os-quote-selected-price">{formatearMoneda(servicio.subtotal)}</strong>
                                          <button
                                            type="button"
                                            className="os-quote-remove"
                                            onClick={() => alternarServicioCotizacion(servicio.id_servicio)}
                                            disabled={guardandoCotizacion}
                                            aria-label={`Quitar ${servicio.nombre}`}
                                          >
                                            <X size={14} aria-hidden="true" /> Quitar
                                          </button>
                                        </article>
                                      ))}
                                    </div>
                                  ) : (
                                    <p className="os-service-empty-selection">Aún no has agregado servicios. Utiliza el buscador para seleccionar los trabajos identificados.</p>
                                  )}
                                </div>
                              </>
                            ) : <p className="os-muted-empty">No hay servicios activos en el catálogo. El Administrador puede configurarlos desde Catálogo de servicios.</p>}
                            {serviciosCotizacionSeleccionados.length > 0 && (
                              <>
                                <label className="os-quote-observations" htmlFor="osObservacionesCotizacion">Observaciones para la cotización (opcional)</label>
                                <textarea id="osObservacionesCotizacion" className="os-input os-textarea" rows="2" maxLength="1000" value={observacionesCotizacion} onChange={(e) => setObservacionesCotizacion(e.target.value)} placeholder="Aclaraciones sobre el alcance de los servicios..." />
                                <div className="os-quote-total os-quote-total--draft"><span>Total estimado de mano de obra</span><strong>{formatearMoneda(totalCotizacionLocal)}</strong></div>
                                <button type="submit" className="os-primary-button" disabled={guardandoCotizacion || !tarifaHora || totalCotizacionLocal <= 0}>{guardandoCotizacion ? 'Enviando cotización...' : 'Enviar cotización para aprobación'}</button>
                              </>
                            )}
                          </form>
                        )}
                        {!puedeNuevaCotizacion && !cotizacion && estadoOrden === 'EN_DIAGNOSTICO' && <p className="os-quote-hint">El técnico asignado puede seleccionar los servicios del catálogo. Administrador o Recepcionista también pueden preparar la cotización.</p>}
                        {estadoOrden !== 'EN_DIAGNOSTICO' && !cotizacion && <p className="os-quote-hint">La selección inicial de servicios se realiza durante el estado En diagnóstico.</p>}
                      </section>
                    );
                  })()}

                  <div className="os-detail-grid">
                    <section className="os-detail-section">
                      <div className="os-section-heading"><div><span className="os-eyebrow">ACTIVIDAD</span><h3>Historial cronológico</h3></div><span className="os-count-tag">{ordenDetalle.historial?.length || 0}</span></div>
                      {ordenDetalle.historial?.length ? (
                        <ol className="os-timeline">
                          {ordenDetalle.historial.map((h) => (
                            <li className="os-timeline-item" key={h.id_historial}>
                              <span className="os-timeline-dot" />
                              <div className="os-timeline-content"><div className="os-timeline-heading"><strong>{h.tipo_evento === 'CAMBIO_ESTADO' ? `Estado: ${h.estado_anterior || 'Inicio'} → ${h.estado_nuevo}` : `Observación · ${h.estado_nuevo}`}</strong><time>{new Date(h.fecha_registro).toLocaleString('es-CO')}</time></div>{h.observacion && <p>{h.observacion}</p>}<small>Registrado por: {h.usuario || 'Usuario no disponible'}</small></div>
                            </li>
                          ))}
                        </ol>
                      ) : <p className="os-muted-empty">No hay movimientos históricos registrados.</p>}
                      {['administrador', 'recepcionista', 'técnico', 'tecnico'].includes(rol) && (
                        <form onSubmit={guardarObservacion} className="os-inline-form"><label htmlFor="osNuevaObservacion">Registrar novedad o avance</label><textarea id="osNuevaObservacion" className="os-input os-textarea" rows="3" value={nuevaObservacion} onChange={(e) => setNuevaObservacion(e.target.value)} placeholder="Escribe una observación del servicio..." required /><button type="submit" className="os-primary-button os-primary-button--small" disabled={!nuevaObservacion.trim()}>Guardar observación</button></form>
                      )}
                    </section>
                    <aside className="os-detail-sidebar">
                      <section className="os-detail-section">
                        <div className="os-section-heading"><div><span className="os-eyebrow">RESPONSABLES</span><h3>Asignaciones técnicas</h3></div><span className="os-count-tag">{ordenDetalle.asignaciones?.length || 0}</span></div>
                        {ordenDetalle.asignaciones?.length ? (
                          <div className="os-assignment-list">{ordenDetalle.asignaciones.map((a) => (
                            <article className="os-assignment-item" key={a.id_servicio_tecnico}><div className="os-assignment-heading"><strong>{a.tecnico}</strong><span className={`os-mini-status ${String(a.estado_asignacion).toUpperCase() === 'ACTIVA' ? 'is-active' : ''}`}>{a.estado_asignacion}</span></div><small>Asignado: {new Date(a.fecha_asignacion).toLocaleString('es-CO')}</small>{a.fecha_finalizacion && <small>Finalizado: {new Date(a.fecha_finalizacion).toLocaleString('es-CO')}</small>}{a.actividad_realizada && <p>{a.actividad_realizada}</p>}</article>
                          ))}</div>
                        ) : <p className="os-muted-empty">Sin asignaciones registradas.</p>}
                      </section>
                      <section className="os-detail-section">
                        <div className="os-section-heading"><div><span className="os-eyebrow">MATERIALES</span><h3>Repuestos del cliente</h3></div><span className="os-count-tag">{ordenDetalle.repuestos?.length || 0}</span></div>
                        {ordenDetalle.repuestos?.length ? (
                          <div className="os-parts-list">{ordenDetalle.repuestos.map((r) => <article className="os-part-item" key={r.id_repuesto_cliente}><div><strong>{r.descripcion}</strong><span>Cantidad: {r.cantidad}</span>{r.observaciones && <small>{r.observaciones}</small>}</div><time>{new Date(r.fecha_recepcion).toLocaleString('es-CO')}</time><small>Recibido por: {r.recibido_por}</small></article>)}</div>
                        ) : <p className="os-muted-empty">No se han registrado repuestos del cliente.</p>}
                        {['administrador', 'recepcionista'].includes(rol) && !['ANULADA', 'FINALIZADA', 'ENTREGADA'].includes(ordenDetalle.orden.estadoCodigo) && (
                          <form onSubmit={guardarRepuesto} className="os-inline-form"><label htmlFor="osRepuestoDescripcion">Registrar repuesto recibido</label><input id="osRepuestoDescripcion" className="os-input" maxLength="200" placeholder="Descripción del repuesto" value={nuevoRepuesto.descripcion} onChange={(e) => setNuevoRepuesto((p) => ({ ...p, descripcion: e.target.value }))} required/><div className="os-form-grid os-form-grid--compact"><div className="os-form-group"><label htmlFor="osRepuestoCantidad">Cantidad</label><input id="osRepuestoCantidad" className="os-input" type="number" min="1" step="1" value={nuevoRepuesto.cantidad} onChange={(e) => setNuevoRepuesto((p) => ({ ...p, cantidad: e.target.value }))} required/></div><div className="os-form-group"><label htmlFor="osRepuestoObservaciones">Observaciones</label><input id="osRepuestoObservaciones" className="os-input" value={nuevoRepuesto.observaciones} onChange={(e) => setNuevoRepuesto((p) => ({ ...p, observaciones: e.target.value }))} placeholder="Opcional"/></div></div><button type="submit" className="os-primary-button os-primary-button--small">Guardar repuesto</button></form>
                        )}
                      </section>
                    </aside>
                  </div>
                </>
              )}
            </div>
            <footer className="os-modal-footer"><button type="button" className="os-secondary-button" onClick={() => setModalDetalleAbierto(false)}>Cerrar</button></footer>
          </section>
        </div>
      )}

      {ordenTecnicoModal && (
        <div className="os-modal-backdrop" onMouseDown={(evento) => { if (evento.target === evento.currentTarget && !actualizandoId) setOrdenTecnicoModal(null); }}>
          <section className="os-modal os-modal--compact" role="dialog" aria-modal="true" aria-labelledby="os-assignment-title">
            <header className="os-modal-header"><div><span className="os-eyebrow">ASIGNACIÓN DE PERSONAL</span><h2 id="os-assignment-title">{obtenerIdTecnico(ordenTecnicoModal) ? 'Cambiar técnico responsable' : 'Asignar técnico'}</h2><p>Orden #{ordenTecnicoModal.id} · {ordenTecnicoModal.placa}</p></div><button type="button" className="os-modal-close" aria-label="Cerrar" onClick={() => !actualizandoId && setOrdenTecnicoModal(null)}><X size={18} aria-hidden="true" /></button></header>
            <form onSubmit={(evento) => { evento.preventDefault(); asignarTecnicoAOrden(ordenTecnicoModal); }}>
              <div className="os-modal-body">
                <div className="os-current-assignee"><span>ASIGNACIÓN ACTUAL</span><strong>{ordenTecnicoModal.tecnicoAsignadoNombre || 'Sin asignar'}</strong></div>
                <div className="os-form-group"><label htmlFor="osNuevoTecnico">{obtenerIdTecnico(ordenTecnicoModal) ? 'Nuevo técnico' : 'Técnico responsable'} <em>*</em></label><select id="osNuevoTecnico" className="os-input" value={asignacionesSeleccionadas[ordenTecnicoModal.id] || ''} onChange={(e) => setAsignacionesSeleccionadas((prev) => ({ ...prev, [ordenTecnicoModal.id]: e.target.value }))} required disabled={actualizandoId === ordenTecnicoModal.id}><option value="">Selecciona un técnico</option>{tecnicosAsignables.filter((tec) => Number(tec.id) !== obtenerIdTecnico(ordenTecnicoModal)).map((tec) => <option key={tec.id} value={tec.id}>{tec.nombre}</option>)}</select></div>
                {obtenerIdTecnico(ordenTecnicoModal) !== null && <div className="os-form-group"><label htmlFor="osMotivoCambio">Motivo del cambio <em>*</em></label><textarea id="osMotivoCambio" rows="3" className="os-input os-textarea" maxLength="250" placeholder="Ej. Vacaciones, retiro, redistribución de trabajo..." value={motivosCambioAsignacion[ordenTecnicoModal.id] || ''} onChange={(e) => setMotivosCambioAsignacion((prev) => ({ ...prev, [ordenTecnicoModal.id]: e.target.value }))} required disabled={actualizandoId === ordenTecnicoModal.id}/></div>}
                <p className="os-field-hint">La asignación anterior se conservará en el historial de la orden.</p>
              </div>
              <footer className="os-modal-footer"><button type="button" className="os-secondary-button" onClick={() => setOrdenTecnicoModal(null)} disabled={actualizandoId === ordenTecnicoModal.id}>Cancelar</button><button type="submit" className="os-primary-button" disabled={actualizandoId === ordenTecnicoModal.id || !asignacionesSeleccionadas[ordenTecnicoModal.id] || (obtenerIdTecnico(ordenTecnicoModal) !== null && !String(motivosCambioAsignacion[ordenTecnicoModal.id] || '').trim())}>{actualizandoId === ordenTecnicoModal.id ? 'Guardando...' : obtenerIdTecnico(ordenTecnicoModal) ? 'Confirmar cambio' : 'Asignar técnico'}</button></footer>
            </form>
          </section>
        </div>
      )}

      {ordenAnularModal && (
        <div className="os-modal-backdrop" onMouseDown={(evento) => { if (evento.target === evento.currentTarget && actualizandoId !== ordenAnularModal.id) setOrdenAnularModal(null); }}>
          <section className="os-modal os-modal--compact" role="dialog" aria-modal="true" aria-labelledby="os-cancel-title">
            <header className="os-modal-header"><div><span className="os-eyebrow">ACCIÓN ADMINISTRATIVA</span><h2 id="os-cancel-title">Anular orden #{ordenAnularModal.id}</h2><p>La anulación quedará registrada en el historial.</p></div><button type="button" className="os-modal-close" aria-label="Cerrar" onClick={() => actualizandoId !== ordenAnularModal.id && setOrdenAnularModal(null)}><X size={18} aria-hidden="true" /></button></header>
            <form onSubmit={confirmarAnulacion}>
              <div className="os-modal-body"><div className="os-inline-error">Esta acción no se puede deshacer. Indica el motivo de la anulación.</div><div className="os-form-group"><label htmlFor="osMotivoAnulacion">Motivo de anulación <em>*</em></label><textarea id="osMotivoAnulacion" className="os-input os-textarea" rows="4" maxLength="500" value={motivoAnulacion} onChange={(e) => setMotivoAnulacion(e.target.value)} placeholder="Describe por qué se anula esta orden..." required disabled={actualizandoId === ordenAnularModal.id}/></div></div>
              <footer className="os-modal-footer"><button type="button" className="os-secondary-button" onClick={() => setOrdenAnularModal(null)} disabled={actualizandoId === ordenAnularModal.id}>Volver</button><button type="submit" className="os-danger-button" disabled={actualizandoId === ordenAnularModal.id || !motivoAnulacion.trim()}>{actualizandoId === ordenAnularModal.id ? 'Anulando...' : 'Confirmar anulación'}</button></footer>
            </form>
          </section>
        </div>
      )}
    </div>
  );

}

export default OrdenesServicio;