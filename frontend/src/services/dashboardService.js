import { apiFetch } from './api';

// Consultar información general del Dashboard.
export const obtenerResumenDashboard = async () => {
  const resultado = await apiFetch('/api/dashboard/resumen');
  return resultado.data ?? resultado;
};
