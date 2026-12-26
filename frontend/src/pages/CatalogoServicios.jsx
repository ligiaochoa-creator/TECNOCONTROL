import { useEffect, useMemo, useState } from 'react';
import { BadgeDollarSign, Check, CirclePlus, Clock3, Pencil, Power, Wrench } from 'lucide-react';
import './CatalogoServicios.css';
import { listarCatalogoServicios, obtenerConfiguracionTaller, guardarServicio, guardarTarifaHora } from '../services/catalogoServiciosService.js';

const moneda = (valor) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(valor || 0));
const inicial = { nombre: '', descripcion: '', horas_estandar: '1', activo: true };

export default function CatalogoServicios() {
  const [servicios, setServicios] = useState([]);
  const [tarifa, setTarifa] = useState('60000');
  const [tarifaGuardada, setTarifaGuardada] = useState(60000);
  const [formulario, setFormulario] = useState(inicial);
  const [servicioEditando, setServicioEditando] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');

  async function cargar() {
    setCargando(true); setError('');
    try {
      const [lista, config] = await Promise.all([listarCatalogoServicios(true), obtenerConfiguracionTaller()]);
      setServicios(lista);
      if (config?.tarifa_hora != null) { setTarifa(String(config.tarifa_hora)); setTarifaGuardada(Number(config.tarifa_hora)); }
    } catch (e) { setError(e.message || 'No fue posible cargar el catálogo.'); }
    finally { setCargando(false); }
  }
  useEffect(() => { cargar(); }, []);

  const activos = useMemo(() => servicios.filter((s) => Number(s.activo) === 1).length, [servicios]);
  const estimado = (horas) => Number(horas || 0) * Number(tarifaGuardada || 0);

  function editar(servicio) {
    setServicioEditando(servicio.id_servicio);
    setFormulario({ nombre: servicio.nombre, descripcion: servicio.descripcion || '', horas_estandar: String(servicio.horas_estandar), activo: Number(servicio.activo) === 1 });
    setExito(''); setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function cancelarEdicion() { setServicioEditando(null); setFormulario(inicial); }

  async function guardar(evento) {
    evento.preventDefault(); setGuardando(true); setError(''); setExito('');
    try {
      await guardarServicio({ ...formulario, horas_estandar: Number(formulario.horas_estandar), activo: formulario.activo }, servicioEditando);
      setExito(servicioEditando ? 'Servicio actualizado correctamente.' : 'Servicio creado correctamente.');
      cancelarEdicion(); await cargar();
    } catch (e) { setError(e.message || 'No fue posible guardar el servicio.'); }
    finally { setGuardando(false); }
  }

  async function guardarTarifa(evento) {
    evento.preventDefault(); setGuardando(true); setError(''); setExito('');
    try {
      const config = await guardarTarifaHora(tarifa);
      const valor = Number(config?.tarifa_hora ?? tarifa);
      setTarifa(String(valor)); setTarifaGuardada(valor); setExito('Tarifa por hora actualizada.');
    } catch (e) { setError(e.message || 'No fue posible actualizar la tarifa.'); }
    finally { setGuardando(false); }
  }

  return <div className="cat-page">
    <header className="cat-header"><div><span className="cat-eyebrow">CONFIGURACIÓN DEL TALLER</span><h1>Catálogo de servicios</h1><p>Define los trabajos habituales, sus tiempos estándar y la tarifa de mano de obra.</p></div><div className="cat-header-mark"><Wrench size={25}/></div></header>
    {error && <div className="cat-alert cat-alert-error" role="alert">{error}</div>}
    {exito && <div className="cat-alert cat-alert-success" role="status"><Check size={16}/>{exito}</div>}
    <section className="cat-stats"><article><span className="cat-stat-icon"><Wrench size={19}/></span><div><strong>{servicios.length}</strong><small>Servicios registrados</small></div></article><article><span className="cat-stat-icon cat-stat-icon-green"><Check size={19}/></span><div><strong>{activos}</strong><small>Servicios disponibles</small></div></article><article><span className="cat-stat-icon cat-stat-icon-violet"><BadgeDollarSign size={19}/></span><div><strong>{moneda(tarifaGuardada)}</strong><small>Tarifa por hora</small></div></article></section>
    <section className="cat-card cat-rate-card"><div className="cat-card-heading"><div><span className="cat-eyebrow">VALOR BASE DEL TALLER</span><h2>Tarifa de mano de obra</h2><p>Se utiliza para calcular el valor estimado de cada servicio.</p></div><span className="cat-heading-icon"><BadgeDollarSign size={22}/></span></div><form className="cat-rate-form" onSubmit={guardarTarifa}><label htmlFor="cat-tarifa">Valor por hora (COP)</label><div className="cat-rate-input"><span>$</span><input id="cat-tarifa" type="number" min="1" step="1000" value={tarifa} onChange={(e) => setTarifa(e.target.value)} required disabled={guardando}/><button type="submit" disabled={guardando || !tarifa || Number(tarifa) <= 0}>{guardando ? 'Guardando...' : 'Actualizar tarifa'}</button></div><small>La tarifa nueva aplica a las órdenes que se creen en adelante. Los valores históricos conservan la tarifa con la que fueron calculados.</small></form></section>
    <section className="cat-card cat-editor-card"><div className="cat-card-heading"><div><span className="cat-eyebrow">{servicioEditando ? 'ACTUALIZAR REGISTRO' : 'NUEVO CONCEPTO'}</span><h2>{servicioEditando ? 'Editar servicio' : 'Agregar servicio'}</h2><p>Configura el nombre y el tiempo estándar estimado.</p></div><span className="cat-heading-icon"><CirclePlus size={22}/></span></div><form onSubmit={guardar} className="cat-editor-form"><div className="cat-field"><label htmlFor="cat-nombre">Nombre del servicio *</label><input id="cat-nombre" maxLength="120" value={formulario.nombre} onChange={(e) => setFormulario({ ...formulario, nombre: e.target.value })} placeholder="Ej. Revisión de frenos" required disabled={guardando}/></div><div className="cat-field"><label htmlFor="cat-horas">Horas estándar *</label><input id="cat-horas" type="number" min="0.1" max="9999" step="0.1" value={formulario.horas_estandar} onChange={(e) => setFormulario({ ...formulario, horas_estandar: e.target.value })} required disabled={guardando}/></div><div className="cat-field cat-field-full"><label htmlFor="cat-descripcion">Descripción (opcional)</label><textarea id="cat-descripcion" rows="2" maxLength="500" value={formulario.descripcion} onChange={(e) => setFormulario({ ...formulario, descripcion: e.target.value })} placeholder="Detalle breve del trabajo incluido..." disabled={guardando}/></div>{servicioEditando && <label className="cat-check"><input type="checkbox" checked={formulario.activo} onChange={(e) => setFormulario({ ...formulario, activo: e.target.checked })}/> Servicio disponible para nuevas órdenes</label>}<div className="cat-form-actions">{servicioEditando && <button type="button" className="cat-button-secondary" onClick={cancelarEdicion} disabled={guardando}>Cancelar</button>}<button type="submit" className="cat-button-primary" disabled={guardando}>{guardando ? 'Guardando...' : servicioEditando ? 'Guardar cambios' : 'Crear servicio'}</button></div></form></section>
    <section className="cat-card"><div className="cat-card-heading cat-list-heading"><div><span className="cat-eyebrow">SERVICIOS DEL TALLER</span><h2>Listado del catálogo <span>({servicios.length})</span></h2></div></div>{cargando ? <div className="cat-loading">Cargando catálogo...</div> : servicios.length === 0 ? <div className="cat-empty"><Wrench size={25}/><strong>Aún no hay servicios registrados</strong><span>Agrega el primer servicio para comenzar a utilizar el catálogo.</span></div> : <div className="cat-table-wrap"><table className="cat-table"><thead><tr><th>Servicio</th><th>Horas estándar</th><th>Mano de obra estimada</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>{servicios.map((s) => <tr key={s.id_servicio}><td><strong>{s.nombre}</strong>{s.descripcion && <small>{s.descripcion}</small>}</td><td><span className="cat-hours"><Clock3 size={14}/>{Number(s.horas_estandar).toLocaleString('es-CO')} h</span></td><td><strong className="cat-price">{moneda(estimado(s.horas_estandar))}</strong></td><td><span className={`cat-status ${Number(s.activo) === 1 ? 'is-active' : 'is-inactive'}`}>{Number(s.activo) === 1 ? 'Activo' : 'Inactivo'}</span></td><td><button type="button" className="cat-action" onClick={() => editar(s)} title="Editar servicio"><Pencil size={15}/>Editar</button></td></tr>)}</tbody></table></div>}</section>
    <p className="cat-footnote">Los tiempos y valores son referencias configurables por cada taller. El cálculo definitivo de la mano de obra se realiza en el servidor al registrar la orden.</p>
  </div>;
}
