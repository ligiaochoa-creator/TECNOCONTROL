import { apiFetch } from './api.js';

export async function listarClientesVehiculos() {
  const data = await apiFetch('/api/clientes-vehiculos');
  return Array.isArray(data?.clientes) ? data.clientes : [];
}

export async function buscarClientes(termino) {
  const params = new URLSearchParams({ q: termino });
  const data = await apiFetch(`/api/clientes-vehiculos/buscar?${params.toString()}`);
  return Array.isArray(data?.clientes) ? data.clientes : [];
}

export async function crearCliente(payload) {
  return apiFetch('/api/clientes-vehiculos/clientes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function crearVehiculo(payload) {
  return apiFetch('/api/clientes-vehiculos/vehiculos', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
