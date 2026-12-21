import { useState } from 'react';

const COLORES_ESTADO = {
  'Pendiente': { backgroundColor: '#f59e0b', color: '#212529' },
  'En proceso': { backgroundColor: '#8b5cf6', color: '#ffffff' },
  'Finalizada': { backgroundColor: '#16a34a', color: '#ffffff' },
};

function OrdenesServicio() {
  const [ordenes, setOrdenes] = useState([
    {
      id: 1,
      placa: 'ABC-123',
      cliente: 'Carlos Pérez',
      diagnostico: 'Cambio de aceite y revisión de frenos',
      estado: 'En proceso',
    },
  ]);

  const [placa, setPlaca] = useState('');
  const [cliente, setCliente] = useState('');
  const [diagnostico, setDiagnostico] = useState('');
  const [estado, setEstado] = useState('Pendiente');

  function agregarOrden(evento) {
    evento.preventDefault();

    if (!placa.trim() || !cliente.trim() || !diagnostico.trim()) {
      return;
    }

    const nuevaOrden = {
      id: Date.now(),
      placa: placa.trim().toUpperCase(),
      cliente: cliente.trim(),
      diagnostico: diagnostico.trim(),
      estado,
    };

    setOrdenes([nuevaOrden, ...ordenes]);
    setPlaca('');
    setCliente('');
    setDiagnostico('');
    setEstado('Pendiente');
  }

  function cambiarEstado(id, nuevoEstado) {
    setOrdenes(
      ordenes.map((orden) =>
        orden.id === id ? { ...orden, estado: nuevoEstado } : orden
      )
    );
  }

  return (
    <div className="row g-4">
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
                />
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
                >
                  <option value="Pendiente">Pendiente</option>
                  <option value="En proceso">En proceso</option>
                  <option value="Finalizada">Finalizada</option>
                </select>
              </div>

              <button type="submit" className="btn btn-primary w-100">
                Guardar orden
              </button>
            </form>
          </div>
        </div>
      </div>

      <div className="col-12 col-xl-8">
        <div className="card shadow-sm">
          <div className="card-body">
            <h2 className="h5 mb-3">Órdenes registradas ({ordenes.length})</h2>

            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Placa</th>
                    <th>Cliente</th>
                    <th>Diagnóstico</th>
                    <th>Estado</th>
                    <th>Actualizar estado</th>
                  </tr>
                </thead>
                <tbody>
                  {ordenes.map((orden) => (
                    <tr key={orden.id}>
                      <td className="fw-semibold">{orden.placa}</td>
                      <td>{orden.cliente}</td>
                      <td>{orden.diagnostico}</td>
                      <td>
                        <span className="badge"style={COLORES_ESTADO[orden.estado] || 
                          { backgroundColor: '#64748b', color: '#ffffff' }}>{orden.estado}
                        </span>
                      </td>
                      <td><select className="form-select form-select-sm"
                            value={orden.estado}
                            onChange={(e) => cambiarEstado(orden.id, e.target.value)}>
                            <option value="Pendiente">Pendiente</option>
                            <option value="En proceso">En proceso</option>
                            <option value="Finalizada">Finalizada</option>
                          </select>
                        </td>
                    </tr>
                  ))}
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