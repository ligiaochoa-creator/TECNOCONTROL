import { apiFetch } from './api.js';
import { listarCatalogoServicios, obtenerConfiguracionTaller } from './catalogoServiciosService.js';

function normalizarOrden(raw) {
  return {
    id: raw?.id ?? raw?.id_orden ?? raw?.id_servicio,
    placa: raw?.placa ?? raw?.vehiculo_placa ?? '',
    cliente: raw?.cliente ?? raw?.nombre_cliente ?? '',
    diagnostico: raw?.diagnostico ?? raw?.descripcion ?? '',
    fechaIngreso: raw?.fecha_ingreso ?? raw?.fechaIngreso ?? null,
    // Se conserva el código de MySQL para las operaciones y la etiqueta para mostrar.
    estadoCodigo: raw?.estadoCodigo ?? raw?.estado_codigo ?? raw?.estado ?? 'REGISTRADA',
    estado: raw?.estado ?? 'Registrada',
    tecnicoAsignadoId:
      raw?.tecnicoAsignadoId ??
      raw?.id_tecnico_asignado ??
      raw?.id_tecnico ??
      raw?.tecnico_id ??
      null,
    tecnicoAsignadoNombre:
      raw?.tecnicoAsignadoNombre ??
      raw?.nombre_tecnico ??
      raw?.tecnico_nombre ??
      'Sin asignar',
  };
}

export async function listarOrdenes(filtros = {}) {
  const params = new URLSearchParams();
  Object.entries(filtros).forEach(([key, value]) => { if (value) params.set(key, value); });
  const query = params.toString();
  const data = await apiFetch(`/api/ordenes${query ? `?${query}` : ''}`);
  const lista = Array.isArray(data) ? data : data?.ordenes ?? data?.data ?? [];
  return lista.map(normalizarOrden);
}

export async function listarVehiculosCliente(idCliente) {
  const data = await apiFetch(`/api/clientes-vehiculos/${idCliente}/vehiculos`);
  return Array.isArray(data?.vehiculos) ? data.vehiculos : [];
}

export async function crearOrden(payload) {
  const data = await apiFetch('/api/ordenes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return normalizarOrden(data?.orden ?? data?.data ?? data);
}

export async function actualizarEstadoOrden(idOrden, estado) {
  const data = await apiFetch(`/api/ordenes/${idOrden}/estado`, {
    method: 'PATCH',
    body: JSON.stringify({ estado }),
  });
  return normalizarOrden(data?.orden ?? data?.data ?? data);
}

export async function listarTecnicosActivos() {
  const data = await apiFetch('/api/usuarios?rol=Tecnico&estado=ACTIVO');
  const lista = Array.isArray(data) ? data : data?.usuarios ?? data?.data ?? [];
  return lista.map((u) => ({
    id: u?.id_usuario ?? u?.id,
    nombre: u?.nombre ?? u?.nombre_completo ?? u?.correo,
    rol: u?.nombre_rol ?? u?.rol ?? 'Técnico',
    estado: u?.estado ?? 'ACTIVO',
  }));
}

export async function anularOrden(idOrden, motivoAnulacion) {
  const data = await apiFetch(`/api/ordenes/${idOrden}/anular`, {
    method: 'PATCH',
    body: JSON.stringify({ motivoAnulacion }),
  });
  return normalizarOrden(data?.orden ?? data?.data ?? data);
}

export async function asignarTecnico(idOrden, idUsuario, actividadRealizada = '', motivoCambio = '') {
  return apiFetch(`/api/ordenes/${idOrden}/asignaciones`, {
    method: 'POST',
    body: JSON.stringify({ idUsuario, actividadRealizada, motivoCambio }),
  });
}

export async function listarHistorialAsignaciones(idOrden) {
  const data = await apiFetch(`/api/ordenes/${idOrden}/asignaciones`);
  return data?.asignaciones ?? data?.data ?? [];
}

export async function finalizarAsignacion(idAsignacion, actividadRealizada) {
  return apiFetch(`/api/asignaciones-tecnicos/${idAsignacion}/finalizar`, {
    method: 'PATCH',
    body: JSON.stringify({ actividadRealizada }),
  });
}


export async function consultarDetalleOrden(idOrden) {
  return apiFetch(`/api/ordenes/${idOrden}/detalle`);
}

export async function agregarObservacionOrden(idOrden, observacion) {
  return apiFetch(`/api/ordenes/${idOrden}/observaciones`, {
    method: 'POST', body: JSON.stringify({ observacion }),
  });
}

export async function agregarRepuestoCliente(idOrden, payload) {
  return apiFetch(`/api/ordenes/${idOrden}/repuestos-cliente`, {
    method: 'POST', body: JSON.stringify(payload),
  });
}

export async function crearCotizacionOrden(idOrden, payload) {
  return apiFetch(`/api/ordenes/${idOrden}/cotizacion`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function responderCotizacionOrden(idOrden, idCotizacion, payload) {
  return apiFetch(`/api/ordenes/${idOrden}/cotizacion/${idCotizacion}/respuesta`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export { listarCatalogoServicios, obtenerConfiguracionTaller };
