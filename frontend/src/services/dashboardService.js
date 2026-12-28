import { apiFetch } from './api';

// Consultar el panel operativo con filtros opcionales.
export const obtenerResumenDashboard = async (filtros = {}) => {
  const params = new URLSearchParams();
  if (filtros.periodo) params.set('periodo', filtros.periodo);
  if (filtros.estado) params.set('estado', filtros.estado);
  if (filtros.tecnicoId) params.set('tecnicoId', filtros.tecnicoId);
  const query = params.toString();
  const resultado = await apiFetch(`/api/dashboard/resumen${query ? `?${query}` : ''}`);
  return resultado.data ?? resultado;
};
