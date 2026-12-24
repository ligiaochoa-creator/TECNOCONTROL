
const pool = require('../../config/db');

// Obtener información general del Dashboard.
const obtenerResumenDashboard = async (req, res) => {
    try {
        // 1. Órdenes pendientes:
        // Registradas o esperando repuestos.
        const [pendientes] = await pool.query(`
            SELECT COUNT(*) AS total
            FROM orden_servicio os
            INNER JOIN estado_servicio es
                ON os.id_estado = es.id_estado
            WHERE es.estado IN (
                'REGISTRADA',
                'PENDIENTE_DE_REPUESTOS'
            )
        `);

        // 2. Órdenes en proceso.
        const [enProceso] = await pool.query(`
            SELECT COUNT(*) AS total
            FROM orden_servicio os
            INNER JOIN estado_servicio es
                ON os.id_estado = es.id_estado
            WHERE es.estado IN (
                'EN_DIAGNOSTICO',
                'EN_REPARACION'
            )
        `);

        // 3. Órdenes finalizadas durante el día actual.
        const [finalizadasHoy] = await pool.query(`
            SELECT COUNT(*) AS total
            FROM orden_servicio
            WHERE fecha_finalizacion >= CURDATE()
              AND fecha_finalizacion < CURDATE() + INTERVAL 1 DAY
        `);

        // 4. Total de clientes registrados.
        const [clientes] = await pool.query(`
            SELECT COUNT(*) AS total
            FROM cliente
        `);

        // 5. Técnicos activos.
        const [tecnicos] = await pool.query(`
            SELECT COUNT(*) AS total
            FROM usuarios u
            INNER JOIN rol r
                ON u.id_rol = r.id_rol
            WHERE r.nombre_rol = 'Técnico'
              AND u.estado = 'ACTIVO'
        `);

        // 6. Distribución de órdenes por estado.
        const [ordenesPorEstado] = await pool.query(`
            SELECT
                es.estado,
                COUNT(os.id_orden_serv) AS total
            FROM estado_servicio es
            LEFT JOIN orden_servicio os
                ON es.id_estado = os.id_estado
            GROUP BY es.id_estado, es.estado
            ORDER BY es.id_estado
        `);

        // 7. Últimas órdenes registradas.
        const [actividadReciente] = await pool.query(`
            SELECT
                os.id_orden_serv,
                os.fecha_ingreso,
                es.estado,
                c.nombres AS nombres_cliente,
                c.apellidos AS apellidos_cliente,
                v.placa,
                v.marca,
                v.linea
            FROM orden_servicio os
            INNER JOIN cliente c
                ON os.id_cliente = c.id_cliente
            INNER JOIN vehiculo v
                ON os.id_vehiculo = v.id_vehiculo
            INNER JOIN estado_servicio es
                ON os.id_estado = es.id_estado
            ORDER BY os.fecha_ingreso DESC,
                     os.id_orden_serv DESC
            LIMIT 5
        `);

        res.status(200).json({
            status: 'OK',
            data: {
                indicadores: {
                    ordenesPendientes: Number(pendientes[0].total),
                    ordenesEnProceso: Number(enProceso[0].total),
                    finalizadasHoy: Number(finalizadasHoy[0].total),
                    clientesRegistrados: Number(clientes[0].total),
                    tecnicosActivos: Number(tecnicos[0].total)
                },
                ordenesPorEstado: ordenesPorEstado.map(item => ({
                    estado: item.estado,
                    total: Number(item.total)
                })),
                actividadReciente
            }
        });

    } catch (error) {
        console.error('Error al consultar el Dashboard:', error.message);

        res.status(500).json({
            status: 'ERROR',
            message: 'No fue posible obtener la información del Dashboard.'
        });
    }
};

module.exports = {
    obtenerResumenDashboard
};

