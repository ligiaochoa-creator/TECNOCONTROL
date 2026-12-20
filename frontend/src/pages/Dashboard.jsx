
import { useEffect, useState } from 'react';
import './Dashboard.css';

import {
    ResponsiveContainer,
    PieChart,
    Pie,
    Cell,
    Tooltip,
    Legend
} from 'recharts';

import { obtenerResumenDashboard } from '../services/dashboardService';

// Colores para identificar los estados de las órdenes.
const COLORES = [
    '#2563eb',
    '#f59e0b',
    '#16a34a',
    '#8b5cf6',
    '#64748b',
    '#0891b2',
    '#dc2626'
];

// Componente principal del Dashboard.
function Dashboard() {

    const [datos, setDatos] = useState(null);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState('');

    // Consultar información del backend.
    useEffect(() => {

        let componenteActivo = true;

        async function cargarDashboard() {

            try {

                setCargando(true);
                setError('');

                const resultado = await obtenerResumenDashboard();

                if (!componenteActivo) return;

                if (!resultado) {
                    throw new Error(
                        'El servidor no devolvió información del Dashboard.'
                    );
                }

                setDatos(resultado);

            } catch (err) {

                if (componenteActivo) {
                    setError(
                        err.message ||
                        'No fue posible cargar la información del taller.'
                    );
                }

            } finally {

                if (componenteActivo) {
                    setCargando(false);
                }
            }
        }

        cargarDashboard();

        return () => {
            componenteActivo = false;
        };

    }, []);

    // Estado de carga.
    if (cargando) {
        return (
            <div className="container py-5 text-center">
                <div
                    className="spinner-border text-primary mb-3"
                    role="status"
                >
                    <span className="visually-hidden">
                        Cargando...
                    </span>
                </div>

                <p className="text-muted">
                    Cargando información del taller...
                </p>
            </div>
        );
    }

    // Estado de error.
    if (error) {
        return (
            <div className="container py-4">
                <div className="alert alert-danger" role="alert">
                    <h5>Error al cargar el Dashboard</h5>
                    <p className="mb-0">{error}</p>
                </div>
            </div>
        );
    }

    // Validar la estructura de los datos recibidos.
    const indicadoresBD = datos?.indicadores || {};

    const ordenesPorEstado = Array.isArray(datos?.ordenesPorEstado)
        ? datos.ordenesPorEstado
        : [];

    // Indicadores principales.
    const indicadores = [
        {
            id: 'pendientes',
            titulo: 'Órdenes pendientes',
            valor: Number(indicadoresBD.ordenesPendientes) || 0,
            color: '#f59e0b'
        },
        {
            id: 'proceso',
            titulo: 'En proceso',
            valor: Number(indicadoresBD.ordenesEnProceso) || 0,
            color: '#2563eb'
        },
        {
            id: 'finalizadas',
            titulo: 'Finalizadas hoy',
            valor: Number(indicadoresBD.finalizadasHoy) || 0,
            color: '#16a34a'
        },
        {
            id: 'clientes',
            titulo: 'Clientes registrados',
            valor: Number(indicadoresBD.clientesRegistrados) || 0,
            color: '#8b5cf6'
        },
        {
            id: 'tecnicos',
            titulo: 'Técnicos activos',
            valor: Number(indicadoresBD.tecnicosActivos) || 0,
            color: '#0891b2'
        }
    ];

    // Excluir estados que todavía no tienen órdenes.
    const ordenesConDatos = ordenesPorEstado.filter(
        item => Number(item.total) > 0
    );

    return (
        <div className="dashboard-profesional">

            {/* Encabezado */}
            <header className="dashboard-header">
                <div>
                    <h1>Panel principal</h1>

                    <p>
                        Resumen general de actividad del taller
                    </p>
                </div>
            </header>

            {/* Indicadores principales */}
            <section
                className="dashboard-indicadores"
                aria-label="Indicadores generales del taller"
            >

                {indicadores.map(item => (

                    <article
                        className="indicador-card"
                        key={item.id}
                    >

                        <span
                            className="indicador-linea"
                            style={{
                                backgroundColor: item.color
                            }}
                        />

                        <p>{item.titulo}</p>

                        <h2>
                            {item.valor.toLocaleString('es-CO')}
                        </h2>

                    </article>

                ))}

            </section>

            {/* Gráficos */}
            <section className="dashboard-graficos">

                <article className="grafico-card">

                    <h2>Órdenes por estado</h2>

                    {ordenesConDatos.length > 0 ? (

                        <ResponsiveContainer
                            width="100%"
                            height={300}
                        >

                            <PieChart>

                                <Pie
                                    data={ordenesConDatos}
                                    dataKey="total"
                                    nameKey="estado"
                                    cx="50%"
                                    cy="50%"
                                    outerRadius={100}
                                    label
                                >

                                    {ordenesConDatos.map(
                                        (item, index) => (

                                            <Cell
                                                key={item.estado}
                                                fill={
                                                    COLORES[
                                                        index % COLORES.length
                                                    ]
                                                }
                                            />

                                        )
                                    )}

                                </Pie>

                                <Tooltip />

                                <Legend />

                            </PieChart>

                        </ResponsiveContainer>

                    ) : (

                        <div className="grafico-sin-datos">

                            <p>
                                No hay órdenes registradas para mostrar.
                            </p>

                            <span>
                                Los gráficos se actualizarán cuando
                                existan órdenes en el sistema.
                            </span>

                        </div>

                    )}

                </article>

            </section>

        </div>
    );
}

export default Dashboard;
