import { apiFetch } from './api.js';

function normalizarOrden(raw) {
  return {
    id: raw?.id ?? raw?.id_orden ?? raw?.id_servicio,
    placa: raw?.placa ?? raw?.vehiculo_placa ?? '',
    cliente: raw?.cliente ?? raw?.nombre_cliente ?? '',
    diagnostico: raw?.diagnostico ?? raw?.descripcion ?? '',
    estado: raw?.estado ?? 'Pendiente',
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

export async function listarOrdenes() {
  const data = await apiFetch('/api/ordenes');
  const lista = Array.isArray(data) ? data : data?.ordenes ?? data?.data ?? [];
  return lista.map(normalizarOrden);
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