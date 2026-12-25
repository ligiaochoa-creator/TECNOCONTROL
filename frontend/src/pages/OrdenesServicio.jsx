import { useEffect, useMemo, useState } from 'react';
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
  const [nuevaObservacion, setNuevaObservacion] = useState('');
  const [nuevoRepuesto, setNuevoRepuesto] = useState({ descripcion: '', cantidad: '1', observaciones: '' });

  const fuenteTecnicos = Array.isArray(tecnicos) ? tecnicos : tecnicosApi;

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
      setAvisoPermiso('Selecciona un cliente, uno de sus vehículos e ingresa el diagnóstico.');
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

  async function anularOrden(orden) {
    if (!puedeAnularOrden) {
      setAvisoPermiso('Solo Administrador puede anular órdenes.');
      return;
    }
    const motivo = window.prompt('Indica el motivo de anulación de la orden:');
    if (motivo === null) return;
    if (!motivo.trim()) {
      setAvisoPermiso('Debes indicar un motivo para anular la orden.');
      return;
    }

    setActualizandoId(orden.id);
    setAvisoPermiso('');
    try {
      const actualizada = await anularOrdenApi(orden.id, motivo.trim());
      setOrdenes((prev) => prev.map((item) => item.id === orden.id
        ? { ...item, ...actualizada, estadoCodigo: actualizada?.estadoCodigo || 'ANULADA', estado: actualizada?.estado || 'Anulada' }
        : item));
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
    setCargandoDetalle(true);
    setOrdenDetalle(null);
    setNuevaObservacion('');
    setNuevoRepuesto({ descripcion: '', cantidad: '1', observaciones: '' });
    try {
      const detalle = await consultarDetalleOrden(orden.id);
      setOrdenDetalle(detalle);
    } catch (error) { setAvisoPermiso(error?.message || 'No fue posible consultar el detalle.'); }
    finally { setCargandoDetalle(false); }
  }

  async function guardarObservacion(evento) {
    evento.preventDefault();
    if (!ordenDetalle || !nuevaObservacion.trim()) return;
    try {
      await agregarObservacionOrden(ordenDetalle.orden.id, nuevaObservacion.trim());
      setNuevaObservacion('');
      await abrirDetalle({ id: ordenDetalle.orden.id });
    } catch (error) { setAvisoPermiso(error?.message || 'No fue posible guardar la observación.'); }
  }

  async function guardarRepuesto(evento) {
    evento.preventDefault();
    if (!ordenDetalle) return;
    try {
      await agregarRepuestoCliente(ordenDetalle.orden.id, { ...nuevoRepuesto, cantidad: Number(nuevoRepuesto.cantidad) });
      setNuevoRepuesto({ descripcion: '', cantidad: '1', observaciones: '' });
      await abrirDetalle({ id: ordenDetalle.orden.id });
    } catch (error) { setAvisoPermiso(error?.message || 'No fue posible registrar el repuesto.'); }
  }

  return (
    <div className="row g-4">
      {avisoPermiso && (
        <div className="col-12">
          <div className="alert alert-warning py-2 small mb-0" role="alert">
            {avisoPermiso}
          </div>
        </div>
      )}

      <div className="col-12 d-flex flex-wrap gap-2">
        {puedeCrearOrden && <button type="button" className={`btn ${vista === 'crear' ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => { setVista('crear'); setOrdenDetalle(null); }}>Crear nueva orden</button>}
        <button type="button" className={`btn ${vista === 'buscar' ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => { setVista('buscar'); setOrdenDetalle(null); }}>Buscar órdenes</button>
      </div>

      {vista === 'crear' && puedeCrearOrden && (
        <div className="col-12 col-xl-4">
          <div className="card shadow-sm">
            <div className="card-body">
              <h2 className="h5 mb-3">Nueva orden de servicio</h2>

              <form onSubmit={agregarOrden}>
                <div className="mb-3 position-relative">
                  <label htmlFor="buscarClienteOrden" className="form-label">Buscar cliente</label>
                  {clienteSeleccionado ? (
                    <div className="border rounded p-3 bg-light">
                      <div className="d-flex justify-content-between align-items-start gap-2">
                        <div>
                          <div className="fw-semibold">{clienteSeleccionado.cliente}</div>
                          <small className="text-muted">Documento: {clienteSeleccionado.documento}</small>
                          {clienteSeleccionado.telefono && <div><small className="text-muted">Teléfono: {clienteSeleccionado.telefono}</small></div>}
                        </div>
                        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={cambiarCliente} disabled={guardando}>Cambiar</button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <input
                        id="buscarClienteOrden"
                        type="search"
                        className="form-control"
                        placeholder="Documento, nombre o apellido..."
                        value={busquedaCliente}
                        onChange={(e) => setBusquedaCliente(e.target.value)}
                        disabled={guardando}
                        autoComplete="off"
                      />
                      {buscandoClientes && <small className="text-muted">Buscando clientes...</small>}
                      {!buscandoClientes && busquedaCliente.trim().length >= 2 && (
                        <div className="list-group mt-1">
                          {resultadosClientes.length ? resultadosClientes.map((item) => (
                            <button key={item.id} type="button" className="list-group-item list-group-item-action" onClick={() => seleccionarCliente(item)}>
                              <span className="fw-semibold">{item.cliente}</span>
                              <small className="d-block text-muted">Documento: {item.documento}{item.telefono ? ` · ${item.telefono}` : ''}</small>
                            </button>
                          )) : <div className="list-group-item small text-muted">No se encontraron clientes.</div>}
                        </div>
                      )}
                      <small className="text-muted">Escribe al menos dos caracteres para buscar.</small>
                    </>
                  )}
                </div>

                <div className="mb-3">
                  <label htmlFor="vehiculoOrden" className="form-label">Vehículo asociado</label>
                  <select
                    id="vehiculoOrden"
                    className="form-select"
                    value={vehiculoSeleccionadoId}
                    onChange={(e) => setVehiculoSeleccionadoId(e.target.value)}
                    disabled={!clienteSeleccionado || cargandoVehiculos || guardando || vehiculosCliente.length === 0}
                  >
                    <option value="">{!clienteSeleccionado ? 'Primero selecciona un cliente' : cargandoVehiculos ? 'Cargando vehículos...' : vehiculosCliente.length ? 'Selecciona un vehículo' : 'El cliente no tiene vehículos activos'}</option>
                    {vehiculosCliente.map((vehiculo) => (
                      <option key={vehiculo.id} value={vehiculo.id}>
                        {vehiculo.placa} · {vehiculo.marca} {vehiculo.linea} {vehiculo.modelo}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mb-3">
                  <label htmlFor="diagnostico" className="form-label">
                    Diagnóstico o trabajo solicitado
                  </label>
                  <textarea
                    id="diagnostico"
                    rows="3"
                    className="form-control"
                    placeholder="Describe el motivo de ingreso..."
                    value={diagnostico}
                    onChange={(e) => setDiagnostico(e.target.value)}
                    disabled={guardando}
                  />
                </div>

                {puedeAsignarTecnico && (
                  <div className="mb-3">
                    <label htmlFor="tecnico" className="form-label">
                      Técnico asignado
                    </label>
                    <select
                      id="tecnico"
                      className="form-select"
                      value={tecnicoAsignadoId}
                      onChange={(e) => setTecnicoAsignadoId(e.target.value)}
                      disabled={guardando}
                    >
                      <option value="">Sin asignar</option>
                      {tecnicosAsignables.map((tec) => (
                        <option key={tec.id} value={tec.id}>
                          {tec.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <button
                  type="submit"
                  className="btn btn-primary w-100"
                  disabled={guardando || !clienteSeleccionado || !vehiculoSeleccionadoId || !diagnostico.trim()}
                >
                  {guardando ? 'Guardando...' : 'Guardar orden'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {vista === 'buscar' && <div className="col-12">
        <div className="card shadow-sm">
          <div className="card-body">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h2 className="h5 mb-0">
                Órdenes registradas ({ordenesVisibles.length})
              </h2>
              {esConsulta && (
                <span className="badge bg-secondary">Solo consulta</span>
              )}
            </div>

            <form className="row g-2 mb-3" onSubmit={buscarConFiltros}>
              <div className="col-6 col-md-2"><input className="form-control form-control-sm" placeholder="N.º orden" value={filtros.numero} onChange={e => setFiltros(p => ({ ...p, numero: e.target.value }))} /></div>
              <div className="col-6 col-md-2"><input className="form-control form-control-sm" placeholder="Placa" value={filtros.placa} onChange={e => setFiltros(p => ({ ...p, placa: e.target.value }))} /></div>
              <div className="col-12 col-md-2"><input className="form-control form-control-sm" placeholder="Cliente o documento" value={filtros.cliente} onChange={e => setFiltros(p => ({ ...p, cliente: e.target.value }))} /></div>
              <div className="col-6 col-md-2"><select className="form-select form-select-sm" value={filtros.estado} onChange={e => setFiltros(p => ({ ...p, estado: e.target.value }))}><option value="">Todos los estados</option>{ESTADOS_ORDEN.map(e => <option key={e.codigo} value={e.codigo}>{e.nombre}</option>)}</select></div>
              <div className="col-6 col-md-2"><input type="date" className="form-control form-control-sm" aria-label="Fecha desde" value={filtros.fechaDesde} onChange={e => setFiltros(p => ({ ...p, fechaDesde: e.target.value }))} /></div>
              <div className="col-6 col-md-2"><input type="date" className="form-control form-control-sm" aria-label="Fecha hasta" value={filtros.fechaHasta} onChange={e => setFiltros(p => ({ ...p, fechaHasta: e.target.value }))} /></div>
              <div className="col-12 d-flex gap-2"><button className="btn btn-sm btn-primary" type="submit">Buscar</button><button className="btn btn-sm btn-outline-secondary" type="button" onClick={() => { const vacios = { numero: '', placa: '', cliente: '', estado: '', fechaDesde: '', fechaHasta: '' }; setFiltros(vacios); listarOrdenes().then(setOrdenes).catch(e => setAvisoPermiso(e.message)); }}>Limpiar filtros</button></div>
            </form>
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>N.º de orden</th>
                    <th>Placa</th>
                    <th>Cliente</th>
                    <th>Diagnóstico</th>
                    <th>Técnico</th>
                    <th>Estado</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {cargando ? (
                    <tr>
                      <td colSpan="7" className="text-center text-muted py-3">
                        Cargando órdenes...
                      </td>
                    </tr>
                  ) : (
                    ordenesVisibles.map((orden) => {
                      const editable = puedeActualizarReparacion(orden);
                      const ocupada = actualizandoId === orden.id;

                      return (
                        <tr key={orden.id}>
                          <td className="fw-semibold">#{orden.id}</td>
                          <td className="fw-semibold">{orden.placa}</td>
                          <td>{orden.cliente}</td>
                          <td>{orden.diagnostico}</td>
                          <td>
                            {orden.tecnicoAsignadoNombre || 'Sin asignar'}
                            {puedeAsignarTecnico && !['ANULADA', 'FINALIZADA', 'ENTREGADA'].includes(orden.estadoCodigo) && (
                              <div className="d-flex flex-column gap-1 mt-2" style={{ minWidth: '220px' }}>
                                <select
                                  className="form-select form-select-sm"
                                  aria-label={`${obtenerIdTecnico(orden) ? 'Seleccionar nuevo técnico' : 'Seleccionar técnico'} para orden ${orden.id}`}
                                  value={asignacionesSeleccionadas[orden.id] || ''}
                                  onChange={(e) => setAsignacionesSeleccionadas((prev) => ({ ...prev, [orden.id]: e.target.value }))}
                                  disabled={ocupada || tecnicosAsignables.filter((tec) => Number(tec.id) !== obtenerIdTecnico(orden)).length === 0}
                                >
                                  <option value="">{obtenerIdTecnico(orden) ? 'Seleccionar nuevo técnico' : 'Seleccionar técnico'}</option>
                                  {tecnicosAsignables
                                    .filter((tec) => Number(tec.id) !== obtenerIdTecnico(orden))
                                    .map((tec) => (
                                      <option key={tec.id} value={tec.id}>{tec.nombre}</option>
                                    ))}
                                </select>
                                {obtenerIdTecnico(orden) !== null && (
                                  <input
                                    type="text"
                                    className="form-control form-control-sm"
                                    aria-label={`Motivo del cambio de técnico para orden ${orden.id}`}
                                    placeholder="Motivo del cambio (obligatorio)"
                                    maxLength={250}
                                    value={motivosCambioAsignacion[orden.id] || ''}
                                    onChange={(e) => setMotivosCambioAsignacion((prev) => ({ ...prev, [orden.id]: e.target.value }))}
                                    disabled={ocupada}
                                  />
                                )}
                                <button
                                  type="button"
                                  className="btn btn-outline-primary btn-sm"
                                  disabled={ocupada || !asignacionesSeleccionadas[orden.id] || (obtenerIdTecnico(orden) !== null && !String(motivosCambioAsignacion[orden.id] || '').trim())}
                                  onClick={() => asignarTecnicoAOrden(orden)}
                                >
                                  {obtenerIdTecnico(orden) !== null ? 'Cambiar técnico' : 'Asignar'}
                                </button>
                              </div>
                            )}
                            {puedeAsignarTecnico && tecnicosAsignables.filter((tec) => Number(tec.id) !== obtenerIdTecnico(orden)).length === 0 && !['ANULADA', 'FINALIZADA', 'ENTREGADA'].includes(orden.estadoCodigo) && (
                              <small className="d-block text-danger">{obtenerIdTecnico(orden) !== null ? 'No hay otro técnico activo disponible.' : 'No hay técnicos activos disponibles.'}</small>
                            )}
                          </td>
                          <td>
                            <span
                              className="badge"
                              style={
                                COLORES_ESTADO[orden.estadoCodigo] || {
                                  backgroundColor: '#64748b',
                                  color: '#ffffff',
                                }
                              }
                            >
                              {orden.estado}
                            </span>
                          </td>
                          <td>
                            <div className="d-flex gap-2 align-items-center">
                              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => abrirDetalle(orden)}>Detalle</button>
                              <select
                                className="form-select form-select-sm"
                                value={orden.estadoCodigo}
                                disabled={!editable || ocupada}
                                title={!obtenerIdTecnico(orden) && orden.estadoCodigo !== 'FINALIZADA' ? 'Primero asigna un técnico' : 'Actualizar estado de la orden'}
                                onChange={(e) => cambiarEstado(orden, e.target.value)}
                              >
                                <option value={orden.estadoCodigo}>
                                  {ESTADOS_ORDEN.find((estado) => estado.codigo === orden.estadoCodigo)?.nombre || orden.estado}
                                </option>
                                {ESTADOS_ORDEN
                                  .filter((estado) =>
                                    TRANSICIONES_ESTADO[orden.estadoCodigo]?.includes(estado.codigo) &&
                                    estado.codigo !== 'ANULADA' &&
                                    (estado.codigo !== 'ENTREGADA' || esAdministrador)
                                  )
                                  .map((estado) => (
                                    <option key={estado.codigo} value={estado.codigo}>
                                      {estado.nombre}
                                    </option>
                                  ))}
                              </select>

                              {puedeAnularOrden &&
                                orden.estadoCodigo !== 'ANULADA' && !['FINALIZADA', 'ENTREGADA'].includes(orden.estadoCodigo) && (
                                  <button
                                    type="button"
                                    className="btn btn-outline-danger btn-sm"
                                    disabled={ocupada}
                                    onClick={() => anularOrden(orden)}
                                  >
                                    Anular
                                  </button>
                                )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}

                  {!cargando && ordenesVisibles.length === 0 && (
                    <tr>
                      <td colSpan="7" className="text-center text-muted py-3">
                        No hay órdenes disponibles para tu rol o asignación.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>}

      {cargandoDetalle && <div className="col-12"><div className="alert alert-info">Cargando detalle de la orden...</div></div>}
      {ordenDetalle && (
        <div className="col-12">
          <div className="card shadow-sm"><div className="card-body">
            <div className="d-flex justify-content-between align-items-center mb-3"><h3 className="h5 mb-0">Detalle de orden #{ordenDetalle.orden.id}</h3><button className="btn btn-sm btn-outline-secondary" onClick={() => setOrdenDetalle(null)}>Cerrar detalle</button></div>
            <p className="mb-1"><strong>Cliente:</strong> {ordenDetalle.orden.cliente} · <strong>Documento:</strong> {ordenDetalle.orden.documento}</p>
            <p className="mb-3"><strong>Vehículo:</strong> {ordenDetalle.orden.placa} {ordenDetalle.orden.marca} {ordenDetalle.orden.linea} · <strong>Estado:</strong> {ordenDetalle.orden.estado}</p>
            <div className="row g-3">
              <div className="col-12 col-lg-7"><h4 className="h6">Historial cronológico</h4>
                {ordenDetalle.historial.length ? <ul className="list-group mb-3">{ordenDetalle.historial.map(h => <li className="list-group-item" key={h.id_historial}><div className="d-flex justify-content-between flex-wrap"><strong>{h.tipo_evento === 'CAMBIO_ESTADO' ? `Cambio de estado: ${h.estado_anterior || 'Inicio'} → ${h.estado_nuevo}` : `Observación · ${h.estado_nuevo}`}</strong><small className="text-muted">{new Date(h.fecha_registro).toLocaleString('es-CO')}</small></div>{h.observacion && <div>{h.observacion}</div>}<small className="text-muted">Registrado por: {h.usuario || 'Usuario no disponible'}</small></li>)}</ul> : <p className="text-muted">No hay movimientos históricos registrados.</p>}
                {['administrador','recepcionista','técnico','tecnico'].includes(rol) && <form onSubmit={guardarObservacion} className="mb-3"><label className="form-label">Agregar observación</label><textarea className="form-control mb-2" rows="2" value={nuevaObservacion} onChange={e => setNuevaObservacion(e.target.value)} placeholder="Registrar avance, novedad o diagnóstico..." required /><button className="btn btn-sm btn-primary" disabled={!nuevaObservacion.trim()}>Guardar observación</button></form>}
              </div>
              <div className="col-12 col-lg-5">
                <h4 className="h6">Historial de asignaciones técnicas</h4>
                {ordenDetalle.asignaciones?.length ? <ul className="list-group mb-3">{ordenDetalle.asignaciones.map(a => <li className="list-group-item" key={a.id_servicio_tecnico}><strong>{a.tecnico}</strong><span className="badge bg-secondary ms-2">{a.estado_asignacion}</span><small className="d-block text-muted">Asignado: {new Date(a.fecha_asignacion).toLocaleString('es-CO')}</small>{a.fecha_finalizacion && <small className="d-block text-muted">Finalizado: {new Date(a.fecha_finalizacion).toLocaleString('es-CO')}</small>}{a.actividad_realizada && <small className="d-block">{a.actividad_realizada}</small>}</li>)}</ul> : <p className="text-muted">Sin asignaciones registradas.</p>}
                <h4 className="h6">Repuestos aportados por el cliente</h4>
                {ordenDetalle.repuestos.length ? <div className="table-responsive mb-3"><table className="table table-sm"><thead><tr><th>Repuesto</th><th>Cant.</th><th>Recepción</th></tr></thead><tbody>{ordenDetalle.repuestos.map(r => <tr key={r.id_repuesto_cliente}><td>{r.descripcion}<small className="d-block text-muted">{r.observaciones}</small></td><td>{r.cantidad}</td><td><small>{new Date(r.fecha_recepcion).toLocaleString('es-CO')}<br/>{r.recibido_por}</small></td></tr>)}</tbody></table></div> : <p className="text-muted">No se han registrado repuestos del cliente.</p>}
                {['administrador','recepcionista'].includes(rol) && !['ANULADA','FINALIZADA','ENTREGADA'].includes(ordenDetalle.orden.estadoCodigo) && <form onSubmit={guardarRepuesto} className="border rounded p-3"><label className="form-label">Registrar repuesto recibido</label><input className="form-control mb-2" placeholder="Descripción del repuesto" maxLength="200" value={nuevoRepuesto.descripcion} onChange={e => setNuevoRepuesto(p => ({ ...p, descripcion: e.target.value }))} required/><input className="form-control mb-2" type="number" min="1" step="1" value={nuevoRepuesto.cantidad} onChange={e => setNuevoRepuesto(p => ({ ...p, cantidad: e.target.value }))} required/><textarea className="form-control mb-2" rows="2" placeholder="Condición u observaciones" value={nuevoRepuesto.observaciones} onChange={e => setNuevoRepuesto(p => ({ ...p, observaciones: e.target.value }))}/><button className="btn btn-sm btn-primary">Guardar repuesto</button></form>}
              </div>
            </div>
          </div></div>
        </div>
      )}
    </div>
  );
}

export default OrdenesServicio;