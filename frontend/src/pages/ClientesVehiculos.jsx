import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  crearCliente,
  crearVehiculo,
  listarClientesVehiculos,
} from '../services/clientesVehiculosService.js';
import './ClientesVehiculos.css';

function normalizarRol(valor) {
  return (valor || '').trim().toLowerCase();
}

function formatearFecha(fecha) {
  if (!fecha) return 'Sin fecha';
  const valor = String(fecha).slice(0, 10);
  const partes = valor.split('-');
  return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : valor;
}

function iniciales(nombre) {
  return String(nombre || '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((parte) => parte[0]?.toUpperCase() || '')
    .join('') || 'CL';
}

function ClientesVehiculos({ rolActual = 'Consulta' }) {
  const puedeRegistrar = ['administrador', 'recepcionista'].includes(normalizarRol(rolActual));

  const [clientes, setClientes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [guardandoCliente, setGuardandoCliente] = useState(false);
  const [guardandoVehiculo, setGuardandoVehiculo] = useState(false);
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [clienteSeleccionadoId, setClienteSeleccionadoId] = useState('');
  const [vehiculoSeleccionadoId, setVehiculoSeleccionadoId] = useState(null);
  const [modalActivo, setModalActivo] = useState(null);
  const modalRef = useRef(null);

  const [documento, setDocumento] = useState('');
  const [nombres, setNombres] = useState('');
  const [apellidos, setApellidos] = useState('');
  const [telefono, setTelefono] = useState('');
  const [correo, setCorreo] = useState('');

  const [placa, setPlaca] = useState('');
  const [marca, setMarca] = useState('');
  const [linea, setLinea] = useState('');
  const [modelo, setModelo] = useState('');

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const resultado = await listarClientesVehiculos();
      setClientes(resultado);
      setClienteSeleccionadoId((actual) => (
        actual && resultado.some((cliente) => String(cliente.id) === String(actual))
          ? actual
          : ''
      ));
    } catch (err) {
      setError(err.message || 'No fue posible consultar clientes y vehículos.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    const tarea = window.setTimeout(() => cargarDatos(), 0);
    return () => window.clearTimeout(tarea);
  }, [cargarDatos]);

  useEffect(() => {
    if (!modalActivo) return undefined;

    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    modalRef.current?.querySelector('[data-modal-initial-focus]')?.focus();

    function manejarTeclado(evento) {
      if (evento.key === 'Escape') {
        setModalActivo(null);
        return;
      }

      if (evento.key !== 'Tab' || !modalRef.current) return;
      const controles = modalRef.current.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      const primero = controles[0];
      const ultimo = controles[controles.length - 1];
      if (!primero || !ultimo) return;

      if (evento.shiftKey && document.activeElement === primero) {
        evento.preventDefault();
        ultimo.focus();
      } else if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault();
        primero.focus();
      }
    }

    window.addEventListener('keydown', manejarTeclado);
    return () => {
      document.body.style.overflow = overflowAnterior;
      window.removeEventListener('keydown', manejarTeclado);
    };
  }, [modalActivo]);

  const clientesFiltrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    if (!texto) return clientes;
    return clientes.filter((cliente) => {
      const datosCliente = `${cliente.documento} ${cliente.cliente} ${cliente.telefono} ${cliente.correo}`.toLowerCase();
      const coincideCliente = datosCliente.includes(texto);
      const coincideVehiculo = (cliente.vehiculos || []).some((vehiculo) =>
        `${vehiculo.placa} ${vehiculo.marca} ${vehiculo.linea} ${vehiculo.modelo}`.toLowerCase().includes(texto)
      );
      return coincideCliente || coincideVehiculo;
    });
  }, [clientes, busqueda]);

  const clienteSeleccionado = clientes.find(
    (cliente) => String(cliente.id) === String(clienteSeleccionadoId)
  ) || null;
  const vehiculosCliente = clienteSeleccionado?.vehiculos || [];
  const vehiculoSeleccionado = vehiculosCliente.find(
    (vehiculo) => String(vehiculo.id) === String(vehiculoSeleccionadoId)
  ) || vehiculosCliente[0] || null;

  const totalVehiculos = useMemo(
    () => clientes.reduce((total, cliente) => total + (cliente.vehiculos?.length || 0), 0),
    [clientes]
  );

  function abrirNuevoCliente() {
    setError('');
    setExito('');
    setDocumento('');
    setNombres('');
    setApellidos('');
    setTelefono('');
    setCorreo('');
    setModalActivo('cliente');
  }

  function abrirNuevoVehiculo() {
    if (!clienteSeleccionado) {
      setError('Selecciona primero un cliente para asociarle un vehículo.');
      return;
    }
    setError('');
    setExito('');
    setPlaca('');
    setMarca('');
    setLinea('');
    setModelo('');
    setModalActivo('vehiculo');
  }

  async function guardarCliente(evento) {
    evento.preventDefault();
    setError('');
    setExito('');
    setGuardandoCliente(true);
    try {
      const resultado = await crearCliente({
        documento: documento.trim(),
        nombres: nombres.trim(),
        apellidos: apellidos.trim(),
        telefono: telefono.trim(),
        correo: correo.trim(),
      });
      const nuevoId = resultado?.cliente?.id;
      const actualizados = await listarClientesVehiculos();
      setClientes(actualizados);
      if (nuevoId) setClienteSeleccionadoId(String(nuevoId));
      setDocumento('');
      setNombres('');
      setApellidos('');
      setTelefono('');
      setCorreo('');
      setModalActivo(null);
      setExito(resultado?.message || 'Cliente registrado correctamente.');
    } catch (err) {
      setError(err.message || 'No fue posible registrar el cliente.');
    } finally {
      setGuardandoCliente(false);
    }
  }

  async function guardarVehiculo(evento) {
    evento.preventDefault();
    if (!clienteSeleccionado?.id) {
      setError('Selecciona un cliente antes de registrar el vehículo.');
      return;
    }

    setError('');
    setExito('');
    setGuardandoVehiculo(true);
    try {
      const resultado = await crearVehiculo({
        id_cliente: Number(clienteSeleccionado.id),
        placa: placa.trim().toUpperCase(),
        marca: marca.trim(),
        linea: linea.trim(),
        modelo: Number(modelo),
      });
      const nuevoId = resultado?.vehiculo?.id;
      const actualizados = await listarClientesVehiculos();
      setClientes(actualizados);
      setClienteSeleccionadoId(String(clienteSeleccionado.id));
      if (nuevoId !== undefined && nuevoId !== null) setVehiculoSeleccionadoId(String(nuevoId));
      setPlaca('');
      setMarca('');
      setLinea('');
      setModelo('');
      setModalActivo('detalle');
      setExito(resultado?.message || 'Vehículo asociado al cliente correctamente.');
    } catch (err) {
      setError(err.message || 'No fue posible registrar el vehículo.');
    } finally {
      setGuardandoVehiculo(false);
    }
  }

  function abrirFicha(cliente) {
    setClienteSeleccionadoId(String(cliente.id));
    setVehiculoSeleccionadoId(cliente.vehiculos?.[0]?.id ?? null);
    setError('');
    setModalActivo('detalle');
  }

  function cerrarModal() {
    setModalActivo(null);
  }

  return (
    <div className="cv-page">
      <header className="cv-page-header">
        <div>
          <span className="cv-eyebrow">DIRECTORIO DEL TALLER</span>
          <h1>Clientes y vehículos</h1>
          <p>Administra la información de tus clientes y los vehículos asociados.</p>
        </div>
        {puedeRegistrar && (
          <button type="button" className="cv-primary-button" onClick={abrirNuevoCliente}>
            <span aria-hidden="true">＋</span> Nuevo cliente
          </button>
        )}
      </header>

      {(error || exito) && (
        <div className={`cv-alert ${error ? 'cv-alert--error' : 'cv-alert--success'}`} role={error ? 'alert' : 'status'}>
          <span>{error || exito}</span>
          <button type="button" onClick={() => { setError(''); setExito(''); }} aria-label="Cerrar mensaje">×</button>
        </div>
      )}

      <section className="cv-stats" aria-label="Resumen de clientes y vehículos">
        <article className="cv-stat-card">
          <span className="cv-stat-icon cv-stat-icon--blue" aria-hidden="true">♙</span>
          <div><strong>{clientes.length}</strong><span>Clientes registrados</span></div>
        </article>
        <article className="cv-stat-card">
          <span className="cv-stat-icon cv-stat-icon--teal" aria-hidden="true">▣</span>
          <div><strong>{totalVehiculos}</strong><span>Vehículos asociados</span></div>
        </article>
        <article className="cv-stat-card cv-stat-card--note">
          <span className="cv-stat-icon cv-stat-icon--slate" aria-hidden="true">⌕</span>
          <div><strong>{clientesFiltrados.length}</strong><span>Resultados de búsqueda</span></div>
        </article>
      </section>

      <section className="cv-panel">
        <div className="cv-panel-header">
          <div>
            <span className="cv-eyebrow">BASE DE CLIENTES</span>
            <h2>Clientes registrados <span>({clientesFiltrados.length})</span></h2>
          </div>
          <div className="cv-panel-actions">
            <label className="cv-search">
              <span aria-hidden="true">⌕</span>
              <input
                type="search"
                placeholder="Buscar por documento, nombre, teléfono o placa..."
                value={busqueda}
                onChange={(evento) => setBusqueda(evento.target.value)}
                aria-label="Buscar clientes o vehículos"
              />
              {busqueda && <button type="button" onClick={() => setBusqueda('')} aria-label="Limpiar búsqueda">×</button>}
            </label>
            {puedeRegistrar && (
              <button
                type="button"
                className="cv-secondary-button"
                onClick={abrirNuevoVehiculo}
                disabled={!clienteSeleccionado}
                title={!clienteSeleccionado ? 'Selecciona un cliente desde Ver ficha para registrar un vehículo' : 'Registrar vehículo al cliente seleccionado'}
              >
                ＋ Registrar vehículo
              </button>
            )}
          </div>
        </div>

        {cargando ? (
          <div className="cv-loading"><span className="cv-spinner" /> Cargando clientes y vehículos...</div>
        ) : (
          <div className="cv-table-wrap">
            <table className="cv-table">
              <thead>
                <tr>
                  <th>Documento</th>
                  <th>Cliente</th>
                  <th>Teléfono</th>
                  <th>Correo electrónico</th>
                  <th>Vehículos</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {clientesFiltrados.map((cliente) => (
                  <tr key={cliente.id}>
                    <td><span className="cv-document">{cliente.documento}</span></td>
                    <td>
                      <div className="cv-person-cell">
                        <span className="cv-avatar">{iniciales(cliente.cliente)}</span>
                        <strong>{cliente.cliente}</strong>
                      </div>
                    </td>
                    <td>{cliente.telefono || <span className="cv-muted">No registrado</span>}</td>
                    <td>{cliente.correo || <span className="cv-muted">No registrado</span>}</td>
                    <td><span className="cv-count">{cliente.vehiculos?.length || 0}</span></td>
                    <td>
                      <button type="button" className="cv-view-button" onClick={() => abrirFicha(cliente)}>
                        Ver ficha <span aria-hidden="true">→</span>
                      </button>
                    </td>
                  </tr>
                ))}
                {!clientesFiltrados.length && (
                  <tr><td colSpan="6" className="cv-empty-cell">
                    <span className="cv-empty-icon" aria-hidden="true">⌕</span>
                    <strong>{busqueda ? 'No encontramos coincidencias' : 'Todavía no hay clientes registrados'}</strong>
                    <span>{busqueda ? 'Prueba con otro documento, nombre o placa.' : 'Registra el primer cliente para comenzar a asociar vehículos.'}</span>
                    {!busqueda && puedeRegistrar && <button type="button" className="cv-primary-button cv-primary-button--small" onClick={abrirNuevoCliente}>＋ Nuevo cliente</button>}
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        <footer className="cv-panel-footer">
          <span>Mostrando {clientesFiltrados.length} de {clientes.length} clientes</span>
          <button type="button" className="cv-refresh-button" onClick={cargarDatos} disabled={cargando}>↻ Actualizar</button>
        </footer>
      </section>

      {modalActivo && (
        <div
          className="cv-modal-backdrop"
          onMouseDown={(evento) => {
            if (evento.target === evento.currentTarget && !guardandoCliente && !guardandoVehiculo) cerrarModal();
          }}
        >
          <section
            className={`cv-modal ${modalActivo === 'detalle' ? 'cv-modal--detail' : 'cv-modal--form'}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="cv-modal-title"
            ref={modalRef}
          >
            {modalActivo === 'cliente' && (
              <>
                <header className="cv-modal-header">
                  <div>
                    <span className="cv-eyebrow">NUEVO REGISTRO</span>
                    <h2 id="cv-modal-title">Registrar cliente</h2>
                    <p>Ingresa los datos básicos de la persona.</p>
                  </div>
                  <button type="button" className="cv-modal-close" onClick={cerrarModal} aria-label="Cerrar" data-modal-initial-focus>×</button>
                </header>
                <form onSubmit={guardarCliente}>
                  <div className="cv-modal-body">
                    <div className="cv-form-grid">
                      <label className="cv-form-field">
                        <span>Documento <em>*</em></span>
                        <input className="cv-input" inputMode="numeric" pattern="[0-9]+" value={documento} onChange={(e) => setDocumento(e.target.value.replace(/\D/g, ''))} maxLength={10} required disabled={guardandoCliente} placeholder="Número de documento" />
                      </label>
                      <label className="cv-form-field">
                        <span>Nombres <em>*</em></span>
                        <input className="cv-input" value={nombres} onChange={(e) => setNombres(e.target.value)} maxLength={100} required disabled={guardandoCliente} placeholder="Nombres del cliente" />
                      </label>
                      <label className="cv-form-field">
                        <span>Apellidos <em>*</em></span>
                        <input className="cv-input" value={apellidos} onChange={(e) => setApellidos(e.target.value)} maxLength={100} required disabled={guardandoCliente} placeholder="Apellidos del cliente" />
                      </label>
                      <label className="cv-form-field">
                        <span>Teléfono</span>
                        <input className="cv-input" type="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} maxLength={30} disabled={guardandoCliente} placeholder="Número de contacto" />
                      </label>
                      <label className="cv-form-field cv-form-field--full">
                        <span>Correo electrónico</span>
                        <input className="cv-input" type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} maxLength={100} disabled={guardandoCliente} placeholder="correo@ejemplo.com" />
                      </label>
                    </div>
                  </div>
                  <footer className="cv-modal-footer">
                    <button type="button" className="cv-secondary-button" onClick={cerrarModal} disabled={guardandoCliente}>Cancelar</button>
                    <button type="submit" className="cv-primary-button" disabled={guardandoCliente}>
                      {guardandoCliente ? 'Guardando...' : 'Guardar cliente'}
                    </button>
                  </footer>
                </form>
              </>
            )}

            {modalActivo === 'vehiculo' && (
              <>
                <header className="cv-modal-header">
                  <div>
                    <span className="cv-eyebrow">ASOCIACIÓN DE VEHÍCULO</span>
                    <h2 id="cv-modal-title">Registrar vehículo</h2>
                    <p>El vehículo quedará asociado al cliente seleccionado.</p>
                  </div>
                  <button type="button" className="cv-modal-close" onClick={cerrarModal} aria-label="Cerrar" data-modal-initial-focus>×</button>
                </header>
                <form onSubmit={guardarVehiculo}>
                  <div className="cv-modal-body">
                    <div className="cv-selected-client">
                      <span className="cv-avatar">{iniciales(clienteSeleccionado?.cliente)}</span>
                      <div><strong>{clienteSeleccionado?.cliente}</strong><span>Documento: {clienteSeleccionado?.documento}</span></div>
                    </div>
                    <div className="cv-form-grid cv-form-grid--vehicle">
                      <label className="cv-form-field">
                        <span>Placa <em>*</em></span>
                        <input className="cv-input cv-input--uppercase" value={placa} onChange={(e) => setPlaca(e.target.value.toUpperCase())} maxLength={20} required disabled={guardandoVehiculo} placeholder="Ej. ABC123" />
                      </label>
                      <label className="cv-form-field">
                        <span>Marca <em>*</em></span>
                        <input className="cv-input" value={marca} onChange={(e) => setMarca(e.target.value)} maxLength={20} required disabled={guardandoVehiculo} placeholder="Ej. Mazda" />
                      </label>
                      <label className="cv-form-field">
                        <span>Línea <em>*</em></span>
                        <input className="cv-input" value={linea} onChange={(e) => setLinea(e.target.value)} maxLength={50} required disabled={guardandoVehiculo} placeholder="Ej. 3 Touring" />
                      </label>
                      <label className="cv-form-field">
                        <span>Año del modelo <em>*</em></span>
                        <input className="cv-input" type="number" min="1900" max="2100" step="1" value={modelo} onChange={(e) => setModelo(e.target.value)} required disabled={guardandoVehiculo} placeholder="Ej. 2022" />
                      </label>
                    </div>
                  </div>
                  <footer className="cv-modal-footer">
                    <button type="button" className="cv-secondary-button" onClick={cerrarModal} disabled={guardandoVehiculo}>Cancelar</button>
                    <button type="submit" className="cv-primary-button" disabled={guardandoVehiculo || !clienteSeleccionado}>
                      {guardandoVehiculo ? 'Guardando...' : 'Guardar vehículo'}
                    </button>
                  </footer>
                </form>
              </>
            )}

            {modalActivo === 'detalle' && clienteSeleccionado && (
              <>
                <header className="cv-modal-header">
                  <div>
                    <span className="cv-eyebrow">FICHA DEL CLIENTE</span>
                    <h2 id="cv-modal-title">{clienteSeleccionado.cliente}</h2>
                    <p>Documento {clienteSeleccionado.documento} · {vehiculosCliente.length} vehículo(s) asociado(s)</p>
                  </div>
                  <button type="button" className="cv-modal-close" onClick={cerrarModal} aria-label="Cerrar" data-modal-initial-focus>×</button>
                </header>
                <div className="cv-modal-body cv-detail-body">
                  <div className="cv-client-summary">
                    <div><span>Teléfono</span><strong>{clienteSeleccionado.telefono || 'No registrado'}</strong></div>
                    <div><span>Correo electrónico</span><strong>{clienteSeleccionado.correo || 'No registrado'}</strong></div>
                  </div>
                  <div className="cv-detail-heading">
                    <div><h3>Vehículos asociados</h3><p>Selecciona un vehículo para consultar su historial.</p></div>
                    {puedeRegistrar && <button type="button" className="cv-primary-button cv-primary-button--small" onClick={abrirNuevoVehiculo}>＋ Registrar vehículo</button>}
                  </div>

                  {vehiculosCliente.length ? (
                    <div className="cv-vehicle-grid">
                      {vehiculosCliente.map((vehiculo) => (
                        <button
                          type="button"
                          key={vehiculo.id}
                          className={`cv-vehicle-card ${String(vehiculoSeleccionado?.id) === String(vehiculo.id) ? 'is-selected' : ''}`}
                          onClick={() => setVehiculoSeleccionadoId(vehiculo.id)}
                        >
                          <span className="cv-vehicle-icon" aria-hidden="true">▣</span>
                          <span className="cv-vehicle-info"><strong>{vehiculo.placa}</strong><small>{vehiculo.marca} · {vehiculo.linea}</small><small>Modelo {vehiculo.modelo}</small></span>
                          <span className="cv-vehicle-count">{vehiculo.historial?.length || 0} servicios</span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="cv-empty-vehicle">
                      <strong>Este cliente aún no tiene vehículos.</strong>
                      <span>Registra un vehículo para comenzar a llevar su historial de servicios.</span>
                    </div>
                  )}

                  {vehiculoSeleccionado && (
                    <section className="cv-history-panel">
                      <div className="cv-detail-heading cv-detail-heading--history">
                        <div><h3>Historial de servicios · {vehiculoSeleccionado.placa}</h3><p>{vehiculoSeleccionado.marca} {vehiculoSeleccionado.linea} · Modelo {vehiculoSeleccionado.modelo}</p></div>
                        <span className="cv-history-count">{vehiculoSeleccionado.historial?.length || 0}</span>
                      </div>
                      {vehiculoSeleccionado.historial?.length ? (
                        <ol className="cv-history-list">
                          {vehiculoSeleccionado.historial.map((item) => (
                            <li key={item.id}>
                              <span className="cv-history-dot" />
                              <div><strong>Orden #{item.id}</strong><time>{formatearFecha(item.fecha)}</time><p>{item.servicio}</p><span className="cv-history-status">{item.estado}</span></div>
                            </li>
                          ))}
                        </ol>
                      ) : (
                        <div className="cv-muted-empty">Este vehículo aún no tiene servicios registrados en el historial.</div>
                      )}
                    </section>
                  )}
                </div>
                <footer className="cv-modal-footer">
                  <button type="button" className="cv-secondary-button" onClick={cerrarModal}>Cerrar ficha</button>
                </footer>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

export default ClientesVehiculos;
