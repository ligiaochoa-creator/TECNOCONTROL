import { apiFetch } from './api';

export async function listarUsuarios() {
  const data = await apiFetch('/api/usuarios');
  return Array.isArray(data) ? data : (data.usuarios ?? data.data ?? []);
}

export async function crearUsuario(payload) {
  const data = await apiFetch('/api/usuarios', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.usuario ?? data.data ?? data;
}

export async function actualizarUsuario(id, payload) {
  const data = await apiFetch(`/api/usuarios/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return data.usuario ?? data.data ?? data;
}

export async function cambiarEstadoUsuario(id, estado) {
  const data = await apiFetch(`/api/usuarios/${id}/estado`, {
    method: 'PATCH',
    body: JSON.stringify({ estado }),
  });
  return data.usuario ?? data.data ?? data;
}