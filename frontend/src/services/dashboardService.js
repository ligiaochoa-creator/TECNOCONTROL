const API_URL = 'http://localhost:3000/api/dashboard';

// Consultar información general del Dashboard.
export const obtenerResumenDashboard = async () => {
    const respuesta = await fetch(`${API_URL}/resumen`);

    if (!respuesta.ok) {
        throw new Error('No fue posible obtener los datos del Dashboard.');
    }

    const resultado = await respuesta.json();

    return resultado.data;
};
