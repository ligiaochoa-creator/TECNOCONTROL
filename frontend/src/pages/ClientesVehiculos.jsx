import { useState } from 'react';

function normalizarRol(valor) {
  return (valor || '').trim().toLowerCase();
}

function ClientesVehiculos({ rolActual = 'Consulta' }) {
  const rol = normalizarRol(rolActual);
  const puedeRegistrar = rol === 'administrador' || rol === 'recepcionista';
  const esSoloLectura = !puedeRegistrar;

  const [registros, setRegistros] = useState([
    {
      id: 1,
      cliente: 'Carlos Pérez',
      telefono: '300 123 4567',
      placa: 'ABC-123',
      vehiculo: 'Chevrolet Spark 2018',
      historial: [
        { fecha: '2026-11-10', servicio: 'Cambio de aceite y filtros', estado: 'Finalizada' },
        { fecha: '2026-12-05', servicio: 'Revisión de frenos delanteros', estado: 'En proceso' },
      ],
    },
    {
      id: 2,
      cliente: 'Ana Gómez',
      telefono: '315 987 6543',
      placa: 'MNO-456',
      vehiculo: 'Mazda 3 2021',
      historial: [
        { fecha: '2026-12-01', servicio: 'Diagnóstico eléctrico y batería', estado: 'Finalizada' },
      ],
    },
  ]);

  const [cliente, setCliente] = useState('');
  const [telefono, setTelefono] = useState('');
  const [placa, setPlaca] = useState('');
  const [vehiculo, setVehiculo] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [seleccionadoId, setSeleccionadoId] = useState(1);
  const [avisoPermiso, setAvisoPermiso] = useState('');

  function agregarRegistro(evento) {
    evento.preventDefault();
    setAvisoPermiso('');

    if (!puedeRegistrar) {
      setAvisoPermiso('Tu rol no tiene permiso para registrar clientes o vehículos.');
      return;
    }

    if (!cliente.trim() || !placa.trim() || !vehiculo.trim()) {
      return;
    }

    const nuevo = {
      id: Date.now(),
      cliente: cliente.trim(),
      telefono: telefono.trim() || 'Sin teléfono',
      placa: placa.trim().toUpperCase(),
      vehiculo: vehiculo.trim(),
      historial: [],
    };

    setRegistros([nuevo, ...registros]);
    setSeleccionadoId(nuevo.id);
    setCliente('');
    setTelefono('');
    setPlaca('');
    setVehiculo('');
  }

  const filtrados = registros.filter((item) => {
    const texto = busqueda.trim().toLowerCase();
    if (!texto) return true;
    return (
      item.cliente.toLowerCase().includes(texto) ||
      item.placa.toLowerCase().includes(texto) ||
      item.vehiculo.toLowerCase().includes(texto)
    );
  });

  const registroSeleccionado =
    registros.find((item) => item.id === seleccionadoId) || filtrados[0] || null;

  return (
    <div className="row g-4">
      {avisoPermiso && (
        <div className="col-12">
          <div className="alert alert-warning py-2 small mb-0" role="alert">
            {avisoPermiso}
          </div>
        </div>
      )}

      {puedeRegistrar && (
        <div className="col-lg-4">
          <div className="card shadow-sm">
            <div className="card-body">
              <h2 className="h5 mb-3">Registrar cliente y vehículo</h2>

              <form onSubmit={agregarRegistro}>
                <div className="mb-3">
                  <label htmlFor="cliNombre" className="form-label">
                    Nombre del cliente
                  </label>
                  <input
                    id="cliNombre"
                    type="text"
                    className="form-control"
                    placeholder="Ej. Luis Martínez"
                    value={cliente}
                    onChange={(e) => setCliente(e.target.value)}
                  />
                </div>

                <div className="mb-3">
                  <label htmlFor="cliTelefono" className="form-label">
                    Teléfono
                  </label>
                  <input
                    id="cliTelefono"
                    type="text"
                    className="form-control"
                    placeholder="Ej. 320 555 0199"
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                  />
                </div>

                <div className="mb-3">
                  <label htmlFor="vehPlaca" className="form-label">
                    Placa
                  </label>
                  <input
                    id="vehPlaca"
                    type="text"
                    className="form-control"
                    placeholder="Ej. QWE-789"
                    value={placa}
                    onChange={(e) => setPlaca(e.target.value)}
                  />
                </div>

                <div className="mb-3">
                  <label htmlFor="vehModelo" className="form-label">
                    Vehículo (marca / modelo / año)
                  </label>
                  <input
                    id="vehModelo"
                    type="text"
                    className="form-control"
                    placeholder="Ej. Renault Logan 2019"
                    value={vehiculo}
                    onChange={(e) => setVehiculo(e.target.value)}
                  />
                </div>

                <button type="submit" className="btn btn-primary w-100">
                  Guardar registro
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      <div className={puedeRegistrar ? 'col-lg-8' : 'col-12'}>
        <div className="card shadow-sm mb-4">
          <div className="card-body">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <div className="d-flex align-items-center gap-2">
                <h2 className="h5 mb-0">Clientes y vehículos ({filtrados.length})</h2>
                {esSoloLectura && (
                  <span className="badge bg-secondary">Solo consulta</span>
                )}
              </div>
              <input
                type="search"
                className="form-control form-control-sm"
                style={{ maxWidth: '260px' }}
                placeholder="Buscar por cliente o placa..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
            </div>

            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Cliente</th>
                    <th>Teléfono</th>
                    <th>Placa</th>
                    <th>Vehículo</th>
                    <th>Historial</th>
                  </tr>
                </thead>
                <tbody>
                  {filtrados.map((item) => (
                    <tr
                      key={item.id}
                      className={registroSeleccionado?.id === item.id ? 'table-active' : ''}
                    >
                      <td className="fw-semibold">{item.cliente}</td>
                      <td>{item.telefono}</td>
                      <td>{item.placa}</td>
                      <td>{item.vehiculo}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary"
                          onClick={() => setSeleccionadoId(item.id)}
                        >
                          Ver ({item.historial.length})
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filtrados.length === 0 && (
                    <tr>
                      <td colSpan="5" className="text-center text-muted py-3">
                        No hay coincidencias con la búsqueda.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="card shadow-sm">
          <div className="card-body">
            <h2 className="h6 fw-bold mb-2">
              Historial cronológico de servicios
              {registroSeleccionado
                ? ` · ${registroSeleccionado.placa} (${registroSeleccionado.cliente})`
                : ''}
            </h2>

            {!registroSeleccionado ? (
              <p className="text-muted small mb-0">
                Selecciona un vehículo para consultar su historial.
              </p>
            ) : registroSeleccionado.historial.length === 0 ? (
              <p className="text-muted small mb-0">
                Este vehículo aún no tiene servicios registrados en el historial.
              </p>
            ) : (
              <ul className="list-group list-group-flush">
                {registroSeleccionado.historial.map((h, idx) => (
                  <li
                    key={idx}
                    className="list-group-item d-flex justify-content-between align-items-center px-0"
                  >
                    <div>
                      <span className="fw-semibold me-2">{h.fecha}</span>
                      <span>{h.servicio}</span>
                    </div>
                    <span className="badge bg-secondary">{h.estado}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default ClientesVehiculos;