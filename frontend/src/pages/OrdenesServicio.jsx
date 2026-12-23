import { useEffect, useMemo, useState } from 'react';
import {
  listarOrdenes,
  crearOrden,
  actualizarEstadoOrden,
  listarTecnicosActivos,
} from '../services/ordenesService.js';

const COLORES_ESTADO = {
  Pendiente: { backgroundColor: '#f59e0b', color: '#212529' },
  'En proceso': { backgroundColor: '#8b5cf6', color: '#ffffff' },
  Finalizada: { backgroundColor: '#16a34a', color: '#ffffff' },
  Anulada: { backgroundColor: '#dc2626', color: '#ffffff' },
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
  const puedeAnularOrden = esAdministrador;

  const [ordenes, setOrdenes] = useState([]);
  const [tecnicosApi, setTecnicosApi] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [actualizandoId, setActualizandoId] = useState(null);

  const [placa, setPlaca] = useState('');
  const [cliente, setCliente] = useState('');
  const [diagnostico, setDiagnostico] = useState('');
  const [estado, setEstado] = useState('Pendiente');
  const [tecnicoAsignadoId, setTecnicoAsignadoId] = useState('');
  const [avisoPermiso, setAvisoPermiso] = useState('');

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

        if (puedeCrearOrden && !Array.isArray(tecnicos)) {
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
  }, [puedeCrearOrden, rolActual, usuarioId, tecnicos]);

  useEffect(() => {
    if (!tecnicoAsignadoId && tecnicosAsignables.length > 0) {
      setTecnicoAsignadoId(String(tecnicosAsignables[0].id));
    }
  }, [tecnicosAsignables, tecnicoAsignadoId]);

  const ordenesVisibles = useMemo(() => {
    if (!esTecnico) return ordenes;
    if (idUsuarioActual === null || Number.isNaN(idUsuarioActual)) return [];

    return ordenes.filter((orden) => {
      const idAsignado = obtenerIdTecnico(orden);
      return idAsignado !== null && idAsignado === idUsuarioActual;
    });
  }, [ordenes, esTecnico, idUsuarioActual]);

  function puedeActualizarReparacion(orden) {
    if (orden.estado === 'Anulada') return false;
    if (esAdministrador) return true;
    if (esTecnico) {
      const idAsignado = obtenerIdTecnico(orden);
      return (
        idUsuarioActual !== null &&
        !Number.isNaN(idUsuarioActual) &&
        idAsignado !== null &&
        idAsignado === idUsuarioActual
      );
    }
    return false;
  }

  async function agregarOrden(evento) {
    evento.preventDefault();
    setAvisoPermiso('');

    if (!puedeCrearOrden) {
      setAvisoPermiso('Tu rol no tiene permiso para crear órdenes de servicio.');
      return;
    }

    if (!placa.trim() || !cliente.trim() || !diagnostico.trim()) {
      return;
    }

    const tecnicoSeleccionado = tecnicosAsignables.find(
      (t) => Number(t.id) === Number(tecnicoAsignadoId)
    );

    const payload = {
      placa: placa.trim().toUpperCase(),
      cliente: cliente.trim(),
      diagnostico: diagnostico.trim(),
      estado,
      tecnico_asignado_id: tecnicoSeleccionado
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
      setPlaca('');
      setCliente('');
      setDiagnostico('');
      setEstado('Pendiente');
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

  async function cambiarEstado(orden, nuevoEstado) {
    setAvisoPermiso('');

    if (nuevoEstado === 'Anulada') {
      if (!puedeAnularOrden) {
        setAvisoPermiso('Solo Administrador puede anular órdenes.');
        return;
      }
    } else if (!puedeActualizarReparacion(orden)) {
      setAvisoPermiso('No tienes permiso para actualizar esta reparación.');
      return;
    }

    setActualizandoId(orden.id);
    try {
      const actualizada = await actualizarEstadoOrden(orden.id, nuevoEstado);
      const estadoFinal = actualizada?.estado || nuevoEstado;

      setOrdenes((prev) =>
        prev.map((item) =>
          item.id === orden.id
            ? { ...item, ...actualizada, estado: estadoFinal }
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
    cambiarEstado(orden, 'Anulada');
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

      {puedeCrearOrden && (
        <div className="col-12 col-xl-4">
          <div className="card shadow-sm">
            <div className="card-body">
              <h2 className="h5 mb-3">Nueva orden de servicio</h2>

              <form onSubmit={agregarOrden}>
                <div className="mb-3">
                  <label htmlFor="placa" className="form-label">
                    Placa del vehículo
                  </label>
                  <input
                    id="placa"
                    type="text"
                    className="form-control"
                    placeholder="Ej. XYZ-987"
                    value={placa}
                    onChange={(e) => setPlaca(e.target.value)}
                    disabled={guardando}
                  />
                </div>

                <div className="mb-3">
                  <label htmlFor="cliente" className="form-label">
                    Cliente
                  </label>
                  <input
                    id="cliente"
                    type="text"
                    className="form-control"
                    placeholder="Nombre del cliente"
                    value={cliente}
                    onChange={(e) => setCliente(e.target.value)}
                    disabled={guardando}
                  />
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

                <div className="mb-3">
                  <label htmlFor="estado" className="form-label">
                    Estado
                  </label>
                  <select
                    id="estado"
                    className="form-select"
                    value={estado}
                    onChange={(e) => setEstado(e.target.value)}
                    disabled={guardando}
                  >
                    <option value="Pendiente">Pendiente</option>
                    <option value="En proceso">En proceso</option>
                    <option value="Finalizada">Finalizada</option>
                  </select>
                </div>

                <button
                  type="submit"
                  className="btn btn-primary w-100"
                  disabled={guardando}
                >
                  {guardando ? 'Guardando...' : 'Guardar orden'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      <div className={puedeCrearOrden ? 'col-12 col-xl-8' : 'col-12'}>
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

            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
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
                      <td colSpan="6" className="text-center text-muted py-3">
                        Cargando órdenes...
                      </td>
                    </tr>
                  ) : (
                    ordenesVisibles.map((orden) => {
                      const editable = puedeActualizarReparacion(orden);
                      const ocupada = actualizandoId === orden.id;

                      return (
                        <tr key={orden.id}>
                          <td className="fw-semibold">{orden.placa}</td>
                          <td>{orden.cliente}</td>
                          <td>{orden.diagnostico}</td>
                          <td>
                            {orden.tecnicoAsignadoNombre || 'Sin asignar'}
                          </td>
                          <td>
                            <span
                              className="badge"
                              style={
                                COLORES_ESTADO[orden.estado] || {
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
                              <select
                                className="form-select form-select-sm"
                                value={orden.estado}
                                disabled={!editable || ocupada}
                                onChange={(e) =>
                                  cambiarEstado(orden, e.target.value)
                                }
                              >
                                <option value="Pendiente">Pendiente</option>
                                <option value="En proceso">En proceso</option>
                                <option value="Finalizada">Finalizada</option>
                                {orden.estado === 'Anulada' && (
                                  <option value="Anulada">Anulada</option>
                                )}
                              </select>

                              {puedeAnularOrden &&
                                orden.estado !== 'Anulada' && (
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
                      <td colSpan="6" className="text-center text-muted py-3">
                        No hay órdenes disponibles para tu rol o asignación.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default OrdenesServicio;