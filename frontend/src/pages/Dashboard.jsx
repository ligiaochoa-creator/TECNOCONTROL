import { useEffect, useMemo, useState } from 'react';
import {
  Activity, AlertTriangle, CalendarDays, CarFront, CheckCircle2,
  Clock3, ClipboardList, Gauge, PackageSearch, Phone, RefreshCw,
  Users, Wrench, ChartNoAxesCombined
} from 'lucide-react';
import {
  ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend,
  BarChart, Bar, XAxis, YAxis, CartesianGrid
} from 'recharts';
import './Dashboard.css';
import { obtenerResumenDashboard } from '../services/dashboardService';

const COLORES_ESTADO = {
  REGISTRADA: '#64748b',
  EN_DIAGNOSTICO: '#e59a2f',
  EN_REPARACION: '#3478d4',
  PENDIENTE_DE_REPUESTOS: '#8b65c9',
  FINALIZADA: '#15956d',
  ENTREGADA: '#0f766e',
  ANULADA: '#c65c5c',
};

const NOMBRES_ESTADO = {
  REGISTRADA: 'Registrada',
  EN_DIAGNOSTICO: 'En diagnóstico',
  EN_REPARACION: 'En reparación',
  PENDIENTE_DE_REPUESTOS: 'Pendiente de repuestos',
  FINALIZADA: 'Lista para entrega',
  ENTREGADA: 'Entregada',
  ANULADA: 'Anulada',
};

const numero = (valor) => (Number(valor) || 0).toLocaleString('es-CO');
const fecha = (valor) => valor
  ? new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium' }).format(new Date(valor))
  : 'Sin fecha';

function Dashboard() {
  const [filtros, setFiltros] = useState({ periodo: '30', estado: '', tecnicoId: '' });
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [actualizando, setActualizando] = useState(false);
  const [error, setError] = useState('');

  const consultar = async (silencioso = false) => {
    try {
      if (silencioso) setActualizando(true);
      else setCargando(true);
      setError('');
      const resultado = await obtenerResumenDashboard(filtros);
      if (!resultado) throw new Error('El servidor no devolvió información del Dashboard.');
      setDatos(resultado);
    } catch (err) {
      setError(err.message || 'No fue posible cargar la información del taller.');
    } finally {
      setCargando(false);
      setActualizando(false);
    }
  };

  useEffect(() => { consultar(); }, [filtros.periodo, filtros.estado, filtros.tecnicoId]);

  const indicadores = datos?.indicadores || {};
  const ordenesPorEstado = useMemo(
    () => (datos?.ordenesPorEstado || []).filter((item) => Number(item.total) > 0),
    [datos]
  );
  const tarjetas = [
    { titulo: 'Vehículos en taller', valor: indicadores.totalOrdenes, icono: CarFront, tono: 'blue', detalle: 'Según filtros seleccionados' },
    { titulo: 'En diagnóstico', valor: indicadores.enDiagnostico, icono: Gauge, tono: 'amber', detalle: 'Revisión técnica' },
    { titulo: 'En reparación', valor: indicadores.enReparacion, icono: Wrench, tono: 'indigo', detalle: 'Trabajo en ejecución' },
    { titulo: 'Listos para entregar', valor: indicadores.listasEntrega, icono: CheckCircle2, tono: 'green', detalle: 'Pendientes de retiro' },
  ];

  if (cargando && !datos) {
    return <div className="tc-dashboard-loading"><span className="spinner-border text-primary" /> <p>Cargando panel operativo...</p></div>;
  }

  if (error && !datos) {
    return <div className="dashboard-profesional"><div className="alert alert-danger"><strong>No fue posible cargar el panel.</strong><p className="mb-2">{error}</p><button className="btn btn-outline-danger btn-sm" onClick={() => consultar()}>Reintentar</button></div></div>;
  }

  return (
    <main className="dashboard-profesional">
      <header className="tc-dashboard-heading">
        <div className="tc-dashboard-title-wrap">
          <div className="tc-dashboard-mark"><Wrench size={22} /></div>
          <div>
            <span className="tc-eyebrow">CENTRO DE CONTROL DEL TALLER</span>
            <h1>Panel operativo</h1>
            <p>Estado de vehículos, carga de trabajo y prioridades de atención.</p>
          </div>
        </div>
        <button className="tc-refresh-button" onClick={() => consultar(true)} disabled={actualizando}>
          <RefreshCw size={16} className={actualizando ? 'tc-spin' : ''} />
          <span>{actualizando ? 'Actualizando' : 'Actualizar'}</span>
        </button>
      </header>

      <section className="tc-filter-bar" aria-label="Filtros del panel">
        <div className="tc-filter-caption"><ChartNoAxesCombined size={17} /><span>Analizar actividad <small>Los filtros afectan indicadores y gráficos; las alertas muestran pendientes actuales.</small></span></div>
        <label>Periodo
          <select value={filtros.periodo} onChange={(e) => setFiltros((f) => ({ ...f, periodo: e.target.value }))}>
            <option value="7">Últimos 7 días</option>
            <option value="30">Últimos 30 días</option>
            <option value="90">Últimos 90 días</option>
            <option value="365">Último año</option>
          </select>
        </label>
        <label>Estado
          <select value={filtros.estado} onChange={(e) => setFiltros((f) => ({ ...f, estado: e.target.value }))}>
            <option value="">Todos los estados</option>
            {Object.entries(NOMBRES_ESTADO).map(([codigo, nombre]) => <option key={codigo} value={codigo}>{nombre}</option>)}
          </select>
        </label>
        {datos?.filtros?.tecnicos?.length > 0 && (
          <label>Técnico
            <select value={filtros.tecnicoId} onChange={(e) => setFiltros((f) => ({ ...f, tecnicoId: e.target.value }))}>
              <option value="">Todos los técnicos</option>
              {datos.filtros.tecnicos.map((tecnico) => <option key={tecnico.id} value={tecnico.id}>{tecnico.nombre}</option>)}
            </select>
          </label>
        )}
      </section>

      {error && <div className="tc-inline-error">{error}</div>}

      <section className="tc-kpi-grid" aria-label="Indicadores del taller">
        {tarjetas.map(({ titulo, valor, icono: Icono, tono, detalle }) => (
          <article className={`tc-kpi-card tc-kpi-${tono}`} key={titulo}>
            <div className="tc-kpi-top"><span>{titulo}</span><span className="tc-kpi-icon"><Icono size={19} /></span></div>
            <strong>{numero(valor)}</strong>
            <small>{detalle}</small>
          </article>
        ))}
      </section>

      <section className="tc-priority-grid">
        <article className="tc-panel tc-ready-panel">
          <div className="tc-panel-heading">
            <div><span className="tc-section-kicker">LIBERAR ESPACIO</span><h2><CheckCircle2 size={19} /> Vehículos listos para entregar</h2></div>
            <span className="tc-count-pill tc-count-green">{numero(indicadores.vehiculosListosTotal)}</span>
          </div>
          {datos?.vehiculosListos?.length ? (
            <div className="tc-operational-list">
              {datos.vehiculosListos.map((orden) => (
                <div className="tc-operational-row" key={orden.numeroOrden}>
                  <div className="tc-car-avatar"><CarFront size={21} /></div>
                  <div className="tc-operational-main">
                    <strong>{orden.placa} <span>· {orden.marca} {orden.linea}</span></strong>
                    <small>Orden #{orden.numeroOrden} · {orden.cliente}</small>
                    <small className="tc-muted">Finalizado: {fecha(orden.fecha_finalizacion)}</small>
                  </div>
                  <div className="tc-operational-action">
                    <span className="tc-age-tag">{Number(orden.diasListo) === 0 ? 'Hoy' : `${orden.diasListo} d en espera`}</span>
                    {orden.telefono && <a className="tc-call-link" href={`tel:${orden.telefono}`} aria-label={`Llamar a ${orden.cliente}`}><Phone size={15} /> Llamar</a>}
                  </div>
                </div>
              ))}
            </div>
          ) : <div className="tc-empty-state"><CheckCircle2 size={25} /><span>No hay vehículos pendientes de entrega.</span></div>}
        </article>

        <article className="tc-panel tc-alert-panel">
          <div className="tc-panel-heading">
            <div><span className="tc-section-kicker">REQUIERE SEGUIMIENTO</span><h2><AlertTriangle size={19} /> Órdenes con demora</h2></div>
            <span className="tc-count-pill tc-count-amber">{numero(indicadores.alertasDemoraTotal)}</span>
          </div>
          {datos?.alertasDemora?.length ? (
            <div className="tc-alert-list">
              {datos.alertasDemora.map((orden) => (
                <div className="tc-alert-row" key={orden.numeroOrden}>
                  <div className="tc-alert-symbol"><Clock3 size={18} /></div>
                  <div className="tc-alert-content">
                    <strong>{orden.placa} · Orden #{orden.numeroOrden}</strong>
                    <small>{NOMBRES_ESTADO[orden.estado] || orden.estado} · {orden.tecnico}</small>
                    <small className="tc-muted">{orden.cliente}</small>
                  </div>
                  <span className="tc-delay-badge">{orden.diasEnEstado} días</span>
                </div>
              ))}
            </div>
          ) : <div className="tc-empty-state"><Activity size={25} /><span>No hay órdenes con más de 7 días en su etapa actual.</span></div>}
        </article>
      </section>

      <section className="tc-analytics-grid">
        <article className="tc-panel">
          <div className="tc-panel-heading"><div><span className="tc-section-kicker">DISTRIBUCIÓN</span><h2><Gauge size={18} /> Órdenes por estado</h2></div></div>
          {ordenesPorEstado.length ? <div className="tc-chart-wrap tc-donut-chart">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={ordenesPorEstado} dataKey="total" nameKey="estado" innerRadius="48%" outerRadius="70%" paddingAngle={3} stroke="none">
                  {ordenesPorEstado.map((item) => <Cell key={item.estado} fill={COLORES_ESTADO[item.estado] || '#64748b'} />)}
                </Pie>
                <Tooltip formatter={(value, name) => [numero(value), NOMBRES_ESTADO[name] || name]} />
                <Legend formatter={(value) => NOMBRES_ESTADO[value] || value} />
              </PieChart>
            </ResponsiveContainer>
          </div> : <div className="tc-empty-state">No hay datos para los filtros seleccionados.</div>}
        </article>

        <article className="tc-panel">
          <div className="tc-panel-heading"><div><span className="tc-section-kicker">CARGA DE TRABAJO</span><h2><Users size={18} /> Órdenes activas por técnico</h2></div></div>
          {datos?.cargaTecnicos?.length ? <div className="tc-chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={datos.cargaTecnicos} layout="vertical" margin={{ top: 5, right: 15, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" allowDecimals={false} />
                <YAxis type="category" dataKey="tecnico" width={105} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="ordenesActivas" name="Órdenes activas" fill="#3478d4" radius={[0, 6, 6, 0]} barSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div> : <div className="tc-empty-state">No hay asignaciones activas para mostrar.</div>}
        </article>
      </section>

      <section className="tc-panel tc-recent-panel">
        <div className="tc-panel-heading"><div><span className="tc-section-kicker">MOVIMIENTO DEL TALLER</span><h2><ClipboardList size={19} /> Órdenes recientes</h2></div><span className="tc-subtle-note"><CalendarDays size={14} /> Periodo seleccionado</span></div>
        {datos?.ordenesRecientes?.length ? <div className="tc-table-scroll"><table className="tc-dashboard-table">
          <thead><tr><th>Orden</th><th>Vehículo</th><th>Cliente</th><th>Estado</th><th>Técnico</th><th>Ingreso</th></tr></thead>
          <tbody>{datos.ordenesRecientes.map((orden) => <tr key={orden.numeroOrden}>
            <td className="tc-order-number">#{orden.numeroOrden}</td>
            <td><strong>{orden.placa}</strong><small>{orden.marca} {orden.linea}</small></td>
            <td>{orden.cliente}</td>
            <td><span className={`tc-status-chip tc-status-${String(orden.estado).toLowerCase()}`}>{NOMBRES_ESTADO[orden.estado] || orden.estado}</span></td>
            <td>{orden.tecnico || 'Sin asignar'}</td>
            <td>{fecha(orden.fecha_ingreso)}</td>
          </tr>)}</tbody>
        </table></div> : <div className="tc-empty-state">No hay órdenes para los filtros seleccionados.</div>}
      </section>
      <footer className="tc-dashboard-footer"><PackageSearch size={15} /> Las alertas de demora se calculan con el tiempo registrado en el estado actual. Umbral inicial: 7 días.</footer>
    </main>
  );
}

export default Dashboard;
