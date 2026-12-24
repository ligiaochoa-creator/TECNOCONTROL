import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  buscarClientes,
  crearCliente,
  crearVehiculo,
  listarClientesVehiculos,
} from '../services/clientesVehiculosService.js';

function normalizarRol(valor) {
  return (valor || '').trim().toLowerCase();
}

function formatearFecha(fecha) {
  if (!fecha) return 'Sin fecha';
  const valor = String(fecha).slice(0, 10);
  const partes = valor.split('-');
  return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : valor;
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
  const [busquedaClienteVehiculo, setBusquedaClienteVehiculo] = useState('');
  const [resultadosCliente, setResultadosCliente] = useState([]);
  const [buscandoCliente, setBuscandoCliente] = useState(false);
  const [mostrarResultadosCliente, setMostrarResultadosCliente] = useState(false);
  const [vehiculoSeleccionadoId, setVehiculoSeleccionadoId] = useState(null);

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
      setClienteSeleccionadoId((actual) => {
        if (actual && resultado.some((c) => String(c.id) === String(actual))) return actual;
        return resultado.length ? String(resultado[0].id) : '';
      });
    } catch (err) {
      setError(err.message || 'No fue posible consultar clientes y vehículos.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  useEffect(() => {
    const termino = busquedaClienteVehiculo.trim();
    if (termino.length < 2) {
      setResultadosCliente([]);
      setBuscandoCliente(false);
      return undefined;
    }

    let cancelado = false;
    const temporizador = setTimeout(async () => {
      setBuscandoCliente(true);
      try {
        const coincidencias = await buscarClientes(termino);
        if (!cancelado) setResultadosCliente(coincidencias);
      } catch (err) {
        if (!cancelado) {
          setResultadosCliente([]);
          setError(err.message || 'No fue posible buscar clientes.');
        }
      } finally {
        if (!cancelado) setBuscandoCliente(false);
      }
    }, 300);

    return () => {
      cancelado = true;
      clearTimeout(temporizador);
    };
  }, [busquedaClienteVehiculo]);

  const clientesFiltrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    if (!texto) return clientes;
    return clientes.filter((cliente) => {
      const datosCliente = `${cliente.documento} ${cliente.cliente} ${cliente.telefono} ${cliente.correo}`.toLowerCase();
      const coincideCliente = datosCliente.includes(texto);
      const coincideVehiculo = cliente.vehiculos.some((v) =>
        `${v.placa} ${v.marca} ${v.linea} ${v.modelo}`.toLowerCase().includes(texto)
      );
      return coincideCliente || coincideVehiculo;
    });
  }, [clientes, busqueda]);

  const clienteSeleccionado = clientes.find((c) => String(c.id) === String(clienteSeleccionadoId)) || null;
  const vehiculosCliente = clienteSeleccionado?.vehiculos || [];
  const vehiculoSeleccionado = vehiculosCliente.find((v) => v.id === vehiculoSeleccionadoId) || vehiculosCliente[0] || null;

  useEffect(() => {
    if (!vehiculosCliente.some((v) => v.id === vehiculoSeleccionadoId)) {
      setVehiculoSeleccionadoId(vehiculosCliente[0]?.id ?? null);
    }
  }, [clienteSeleccionadoId, clientes, vehiculoSeleccionadoId, vehiculosCliente]);

  async function guardarCliente(evento) {
    evento.preventDefault();
    setError('');
    setExito('');
    setGuardandoCliente(true);
    try {
      const resultado = await crearCliente({ documento, nombres, apellidos, telefono, correo });
      const nuevoId = resultado?.cliente?.id;
      setDocumento('');
      setNombres('');
      setApellidos('');
      setTelefono('');
      setCorreo('');
      await cargarDatos();
      if (nuevoId) setClienteSeleccionadoId(String(nuevoId));
      setExito(resultado?.message || 'Cliente registrado correctamente.');
    } catch (err) {
      setError(err.message || 'No fue posible registrar el cliente.');
    } finally {
      setGuardandoCliente(false);
    }
  }

  async function guardarVehiculo(evento) {
    evento.preventDefault();
    setError('');
    setExito('');
    setGuardandoVehiculo(true);
    try {
      const resultado = await crearVehiculo({
        id_cliente: Number(clienteSeleccionadoId),
        placa,
        marca,
        linea,
        modelo: Number(modelo),
      });
      const nuevoId = resultado?.vehiculo?.id;
      setPlaca('');
      setMarca('');
      setLinea('');
      setModelo('');
      await cargarDatos();
      if (nuevoId) setVehiculoSeleccionadoId(nuevoId);
      setExito(resultado?.message || 'Vehículo registrado correctamente.');
    } catch (err) {
      setError(err.message || 'No fue posible registrar el vehículo.');
    } finally {
      setGuardandoVehiculo(false);
    }
  }

  return (
    <div className="row g-4">
      {(error || exito) && (
        <div className="col-12">
          {error && <div className="alert alert-danger py-2 mb-2" role="alert">{error}</div>}
          {exito && <div className="alert alert-success py-2 mb-0" role="status">{exito}</div>}
        </div>
      )}

      {puedeRegistrar && (
        <>
          <div className="col-12 col-xl-4">
            <div className="card shadow-sm mb-4">
              <div className="card-body">
                <h2 className="h5 mb-3">Registrar cliente</h2>
                <form onSubmit={guardarCliente}>
                  <div className="mb-3">
                    <label htmlFor="cliDocumento" className="form-label">Documento *</label>
                    <input id="cliDocumento" className="form-control" inputMode="numeric" value={documento} onChange={(e) => setDocumento(e.target.value)} required disabled={guardandoCliente} />
                  </div>
                  <div className="mb-3">
                    <label htmlFor="cliNombres" className="form-label">Nombres *</label>
                    <input id="cliNombres" className="form-control" value={nombres} onChange={(e) => setNombres(e.target.value)} required maxLength={100} disabled={guardandoCliente} />
                  </div>
                  <div className="mb-3">
                    <label htmlFor="cliApellidos" className="form-label">Apellidos *</label>
                    <input id="cliApellidos" className="form-control" value={apellidos} onChange={(e) => setApellidos(e.target.value)} required maxLength={100} disabled={guardandoCliente} />
                  </div>
                  <div className="mb-3">
                    <label htmlFor="cliTelefono" className="form-label">Teléfono</label>
                    <input id="cliTelefono" className="form-control" value={telefono} onChange={(e) => setTelefono(e.target.value)} maxLength={30} disabled={guardandoCliente} />
                  </div>
                  <div className="mb-3">
                    <label htmlFor="cliCorreo" className="form-label">Correo electrónico</label>
                    <input id="cliCorreo" type="email" className="form-control" value={correo} onChange={(e) => setCorreo(e.target.value)} maxLength={100} disabled={guardandoCliente} />
                  </div>
                  <button type="submit" className="btn btn-primary w-100" disabled={guardandoCliente}>
                    {guardandoCliente ? 'Guardando...' : 'Guardar cliente'}
                  </button>
                </form>
              </div>
            </div>

            <div className="card shadow-sm">
              <div className="card-body">
                <h2 className="h5 mb-3">Registrar vehículo</h2>
                <form onSubmit={guardarVehiculo}>
                  <div className="mb-3 position-relative">
                    <label htmlFor="vehCliente" className="form-label">Cliente asociado *</label>
                    <input
                      id="vehCliente"
                      type="search"
                      className="form-control"
                      placeholder="Buscar por nombre o documento..."
                      value={busquedaClienteVehiculo}
                      onChange={(e) => {
                        setBusquedaClienteVehiculo(e.target.value);
                        setClienteSeleccionadoId('');
                        setMostrarResultadosCliente(true);
                      }}
                      onFocus={() => setMostrarResultadosCliente(true)}
                      onBlur={() => setTimeout(() => setMostrarResultadosCliente(false), 150)}
                      autoComplete="off"
                      required={!clienteSeleccionadoId}
                      disabled={guardandoVehiculo}
                    />
                    {clienteSeleccionadoId && (
                      <div className="form-text text-success">
                        Cliente seleccionado: {busquedaClienteVehiculo}
                        <button type="button" className="btn btn-link btn-sm p-0 ms-2" onClick={() => { setClienteSeleccionadoId(''); setBusquedaClienteVehiculo(''); setResultadosCliente([]); }}>Cambiar</button>
                      </div>
                    )}
                    {!clienteSeleccionadoId && mostrarResultadosCliente && busquedaClienteVehiculo.trim().length >= 2 && (
                      <div className="list-group position-absolute w-100 shadow" style={{ zIndex: 10, maxHeight: '240px', overflowY: 'auto' }}>
                        {buscandoCliente ? (
                          <div className="list-group-item small text-muted">Buscando clientes...</div>
                        ) : resultadosCliente.length ? resultadosCliente.map((c) => (
                          <button key={c.id} type="button" className="list-group-item list-group-item-action text-start" onMouseDown={(e) => e.preventDefault()} onClick={() => {
                            setClienteSeleccionadoId(String(c.id));
                            setBusquedaClienteVehiculo(`${c.cliente} · ${c.documento}`);
                            setMostrarResultadosCliente(false);
                            setError('');
                          }}>
                            <span className="fw-semibold d-block">{c.cliente}</span>
                            <small className="text-muted">Documento: {c.documento}{c.telefono ? ` · Teléfono: ${c.telefono}` : ''}</small>
                          </button>
                        )) : (
                          <div className="list-group-item small text-muted">No se encontraron clientes con ese dato.</div>
                        )}
                      </div>
                    )}
                    {!clientes.length && !cargando && <div className="form-text">Primero debes registrar un cliente.</div>}
                    <div className="form-text">Escribe al menos 2 caracteres para buscar. Se muestran máximo 10 coincidencias.</div>
                  </div>
                  <div className="mb-3">
                    <label htmlFor="vehPlaca" className="form-label">Placa *</label>
                    <input id="vehPlaca" className="form-control text-uppercase" value={placa} onChange={(e) => setPlaca(e.target.value.toUpperCase())} required maxLength={20} disabled={guardandoVehiculo} />
                  </div>
                  <div className="mb-3">
                    <label htmlFor="vehMarca" className="form-label">Marca *</label>
                    <input id="vehMarca" className="form-control" value={marca} onChange={(e) => setMarca(e.target.value)} required maxLength={20} disabled={guardandoVehiculo} />
                  </div>
                  <div className="mb-3">
                    <label htmlFor="vehLinea" className="form-label">Línea *</label>
                    <input id="vehLinea" className="form-control" value={linea} onChange={(e) => setLinea(e.target.value)} required maxLength={50} disabled={guardandoVehiculo} />
                  </div>
                  <div className="mb-3">
                    <label htmlFor="vehModelo" className="form-label">Año del modelo *</label>
                    <input id="vehModelo" type="number" min="1900" max="2100" className="form-control" value={modelo} onChange={(e) => setModelo(e.target.value)} required disabled={guardandoVehiculo} />
                  </div>
                  <button type="submit" className="btn btn-primary w-100" disabled={!clienteSeleccionadoId || guardandoVehiculo}>
                    {guardandoVehiculo ? 'Guardando...' : 'Guardar vehículo'}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </>
      )}

      <div className={puedeRegistrar ? 'col-12 col-xl-8' : 'col-12'}>
        <div className="card shadow-sm mb-4">
          <div className="card-body">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <div className="d-flex align-items-center gap-2">
                <h2 className="h5 mb-0">Clientes registrados ({clientesFiltrados.length})</h2>
                {!puedeRegistrar && <span className="badge bg-secondary">Solo consulta</span>}
              </div>
              <input type="search" className="form-control form-control-sm" style={{ maxWidth: '280px' }} placeholder="Buscar por documento, cliente o placa..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
            </div>
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr><th>Documento</th><th>Cliente</th><th>Teléfono</th><th>Vehículos</th><th>Acción</th></tr>
                </thead>
                <tbody>
                  {cargando ? (
                    <tr><td colSpan="5" className="text-center text-muted py-3">Cargando clientes...</td></tr>
                  ) : clientesFiltrados.map((c) => (
                    <tr key={c.id} className={String(c.id) === String(clienteSeleccionadoId) ? 'table-active' : ''}>
                      <td>{c.documento}</td><td className="fw-semibold">{c.cliente}</td><td>{c.telefono || 'Sin teléfono'}</td><td>{c.vehiculos.length}</td>
                      <td><button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setClienteSeleccionadoId(String(c.id))}>Ver vehículos</button></td>
                    </tr>
                  ))}
                  {!cargando && clientesFiltrados.length === 0 && <tr><td colSpan="5" className="text-center text-muted py-3">No hay clientes registrados que coincidan con la búsqueda.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="card shadow-sm mb-4">
          <div className="card-body">
            <h2 className="h5 mb-3">Vehículos {clienteSeleccionado ? `de ${clienteSeleccionado.cliente}` : ''}</h2>
            {!clienteSeleccionado ? <p className="text-muted mb-0">Selecciona un cliente para consultar sus vehículos.</p> : vehiculosCliente.length === 0 ? <p className="text-muted mb-0">Este cliente aún no tiene vehículos registrados.</p> : (
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-light"><tr><th>Placa</th><th>Marca</th><th>Línea</th><th>Modelo</th><th>Historial</th></tr></thead>
                  <tbody>{vehiculosCliente.map((v) => <tr key={v.id} className={vehiculoSeleccionado?.id === v.id ? 'table-active' : ''}>
                    <td className="fw-semibold">{v.placa}</td><td>{v.marca}</td><td>{v.linea}</td><td>{v.modelo}</td>
                    <td><button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setVehiculoSeleccionadoId(v.id)}>Ver ({v.historial.length})</button></td>
                  </tr>)}</tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="card shadow-sm">
          <div className="card-body">
            <h2 className="h6 fw-bold mb-3">Historial cronológico de servicios{vehiculoSeleccionado ? ` · ${vehiculoSeleccionado.placa} (${clienteSeleccionado?.cliente || ''})` : ''}</h2>
            {!vehiculoSeleccionado ? <p className="text-muted small mb-0">Selecciona un vehículo para consultar su historial.</p> : vehiculoSeleccionado.historial.length === 0 ? <p className="text-muted small mb-0">Este vehículo aún no tiene servicios registrados en el historial.</p> : (
              <ul className="list-group list-group-flush">{vehiculoSeleccionado.historial.map((h) => <li key={h.id} className="list-group-item d-flex justify-content-between align-items-center px-0">
                <div><span className="fw-semibold me-2">{formatearFecha(h.fecha)}</span><span>{h.servicio}</span></div><span className="badge bg-secondary">{h.estado}</span>
              </li>)}</ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default ClientesVehiculos;
