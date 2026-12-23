import { useState } from 'react';

const ESTADOS = [
  { valor: 'REGISTRADA', etiqueta: 'Registrada' },
  { valor: 'EN_DIAGNOSTICO', etiqueta: 'En diagnóstico' },
  { valor: 'EN_REPARACION', etiqueta: 'En reparación' },
  { valor: 'PENDIENTE_DE_REPUESTOS', etiqueta: 'Pendiente de repuestos' },
  { valor: 'FINALIZADA', etiqueta: 'Finalizada' },
  { valor: 'ENTREGADA', etiqueta: 'Entregada' },
  { valor: 'ANULADA', etiqueta: 'Anulada' },
];

const COLORES_ESTADO = {
  REGISTRADA: { backgroundColor: '#1534e4', color: '#ffffff' },
  EN_DIAGNOSTICO: { backgroundColor: '#0891b2', color: '#ffffff' },
  EN_REPARACION: { backgroundColor: '#9d25ad', color: '#ffffff' },
  PENDIENTE_DE_REPUESTOS: { backgroundColor: '#f59e0b', color: '#212529' },
  FINALIZADA: { backgroundColor: '#16a34a', color: '#ffffff' },
  ENTREGADA: { backgroundColor: '#ff06a4', color: '#ffffff' },
  ANULADA: { backgroundColor: '#dc2626', color: '#ffffff' },
};

const TECNICOS = ['Carlos Ruiz', 'Andres Soto', 'Luis Gómez']; // Lista temporal: más adelante saldrá del módulo de Usuarios.

function hoy() {
  return new Date().toLocaleDateString('en-CA');
}

function OrdenesServicio() {
  const [ordenes, setOrdenes] = useState([
    {
      id: 1,
      placa: 'ABC-123',
      cliente: 'Carlos Pérez',
      fechaIngreso: '2026-12-20',
      diagnostico: 'Cambio de aceite y revisión de frenos',
      repuestosAportados: 'Aceite',
      valorManoObra: 20000,
      observaciones: 'El cliente recoge el vehículo en la tarde',
      tecnico: 'Carlos Ruiz',
      estado: 'REGISTRADA',
    },
  ]);

  const [placa, setPlaca] = useState('');
  const [cliente, setCliente] = useState('');
  const [diagnostico, setDiagnostico] = useState('');
  const [fechaIngreso, setFechaIngreso] = useState(hoy());
  const [repuestosAportados, setRepuestosAportados] = useState('');
  const [valorManoObra, setValorManoObra] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [tecnico, setTecnico] = useState('');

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
      repuestosAportados: repuestosAportados.trim(),
      valorManoObra: valorManoObra === '' ? null : Number(valorManoObra),
      observaciones: observaciones.trim(),
      tecnico,
      fechaIngreso,
      estado: 'REGISTRADA',
    };

    setOrdenes([nuevaOrden, ...ordenes]);
    setPlaca('');
    setCliente('');
    setDiagnostico('');
    setFechaIngreso(hoy());
    setRepuestosAportados('');
    setValorManoObra('');
    setObservaciones('');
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
     <div className="col-12 col-lg-8 col-xl-8 mx-auto">
        <div className="card shadow-sm"
          style={{ backgroundColor: '#ecf0f8' }}
        >
          <div className="card-body">
            <h2 className="h4 mb-3 text-center fw-semibold" style={{ color: '#142b5f' }}>
              Nueva orden de servicio
            </h2>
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
                <label htmlFor="fechaIngreso" className="form-label">
                  Fecha de ingreso
                </label>
                <input
                  id="fechaIngreso"
                  type="date"
                  className="form-control"
                  value={fechaIngreso}
                  onChange={(e) => setFechaIngreso(e.target.value)}
                  required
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
                <label htmlFor="repuestosAportados" className="form-label">
                  Repuestos aportados por el cliente (opcional)
                </label>
                <textarea
                  id="repuestosAportados"
                  rows="2"
                  className="form-control"
                  placeholder="Ej. Filtro de aceite, pastillas de freno..."
                  value={repuestosAportados}
                  onChange={(e) => setRepuestosAportados(e.target.value)}
                />
              </div>

              <div className="mb-3">
                <label htmlFor="valorManoObra" className="form-label">
                  Valor de mano de obra (opcional)
                </label>
                <input
                  id="valorManoObra"
                  type="text"
                  inputMode="numeric"
                  className="form-control"
                  placeholder="Ej. 80.000"
                  value={
                    valorManoObra === '' ? '' : Number(valorManoObra).toLocaleString('es-CO')
                  }
                  onChange={(e) => setValorManoObra(e.target.value.replace(/\D/g, ''))}
                />
              </div>

              <div className="mb-3">
                <label htmlFor="tecnico" className="form-label">
                  Técnico responsable (opcional)
                </label>
                <select
                  id="tecnico"
                  className="form-select"
                  value={tecnico}
                  onChange={(e) => setTecnico(e.target.value)}
                >
                  <option value="">Sin asignar</option>
                  {TECNICOS.map((nombre) => (
                    <option key={nombre} value={nombre}>
                      {nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mb-3">
                <label htmlFor="observaciones" className="form-label">
                  Observaciones (opcional)
                </label>
                <textarea
                  id="observaciones"
                  rows="2"
                  className="form-control"
                  placeholder="Detalles adicionales sobre la orden..."
                  value={observaciones}
                  onChange={(e) => setObservaciones(e.target.value)}
                />
              </div>
    
              <button type="submit" className="btn btn-primary w-100">
                Guardar orden
              </button>
            </form>
          </div>
        </div>
      </div>

      <div className="col-12">
        <div className="card shadow-sm">
          <div className="card-body">
            <h2 className="h5 mb-3">Órdenes registradas ({ordenes.length})</h2>

            <div className="table-responsive">
              <table
                className="table table-hover table-striped align-middle mb-0"
                style={{ '--bs-table-striped-bg': '#e5ebfd' }}
              >
                <thead className="table-light">
                  <tr>
                    <th>Placa</th>
                    <th>Cliente</th>
                    <th>Ingreso</th>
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
                      <td>{orden.fechaIngreso}</td>
                      <td>{orden.diagnostico}
                        <div className="small text-muted mt-1">
                          Técnico:{' '}
                          <span className="fw-semibold text-dark">
                            {orden.tecnico || 'Sin asignar'}
                          </span>
                        </div>
                        {orden.repuestosAportados && (
                          <div className="small text-muted">Repuestos: {orden.repuestosAportados}
                          </div>
                        )}
                        {orden.valorManoObra != null && (
                          <div className="small text-muted mt-2">
                            Mano de obra:{' '}
                            <span className="fs-6 fw-semibold text-dark">
                                ${orden.valorManoObra.toLocaleString('es-CO')}
                            </span>
                          </div>
                        )}
                        {orden.observaciones && (
                          <div className="small text-muted fst-italic mt-2">
                            Obs.: {orden.observaciones}
                          </div>
                        )}
                      </td>
                      <td>
                        <span
                          className="badge"
                          style={COLORES_ESTADO[orden.estado] || { backgroundColor: '#64748b', color: '#ffffff' }}>
                                    {ESTADOS.find((est) => est.valor === orden.estado)?.etiqueta || orden.estado}
                        </span>
                      </td>
                      <td><select className="form-select form-select-sm"
                            value={orden.estado}
                            onChange={(e) => cambiarEstado(orden.id, e.target.value)}>
                            {ESTADOS.map((est) => (
                            <option key={est.valor} value={est.valor}>
                            {est.etiqueta}</option>))}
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