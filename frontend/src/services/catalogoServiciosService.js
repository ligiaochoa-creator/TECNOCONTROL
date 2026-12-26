import { apiFetch } from './api.js';

export async function listarCatalogoServicios(incluirInactivos = false) {
  const query = incluirInactivos ? '?incluirInactivos=true' : '';
  const data = await apiFetch(`/api/catalogo/servicios${query}`);
  return data?.servicios ?? [];
}

export async function obtenerConfiguracionTaller() {
  const data = await apiFetch('/api/catalogo/configuracion');
  return data?.configuracion ?? null;
}

export async function guardarServicio(payload, id = null) {
  const data = await apiFetch(id ? `/api/catalogo/servicios/${id}` : '/api/catalogo/servicios', {
    method: id ? 'PUT' : 'POST', body: JSON.stringify(payload),
  });
  return data?.servicio;
}

export async function guardarTarifaHora(tarifaHora) {
  const data = await apiFetch('/api/catalogo/configuracion', {
    method: 'PUT', body: JSON.stringify({ tarifa_hora: Number(tarifaHora) }),
  });
  return data?.configuracion;
}
