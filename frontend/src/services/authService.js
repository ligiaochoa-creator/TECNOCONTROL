import { apiFetch, setToken, clearSession } from './api';

export async function login(correo, password) {
  const data = await apiFetch('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ correo, password }),
  });

  if (!data?.token) throw new Error('El servidor no devolvió un token JWT.');
  setToken(data.token);

  const me = await apiFetch('/api/auth/me');
  const user = me.user || me;
  localStorage.setItem('tecnocontrol_user', JSON.stringify(user));
  return user;
}

export async function changePassword(currentPassword, newPassword, confirmPassword) {
  const data = await apiFetch('/api/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
  });
  return data;
}

export function logout() {
  clearSession();
}

export async function getCurrentUser() {
  const me = await apiFetch('/api/auth/me');
  return me.user || me;
}

export function getDashboardResumen() {
  return apiFetch('/api/dashboard/resumen');
}
