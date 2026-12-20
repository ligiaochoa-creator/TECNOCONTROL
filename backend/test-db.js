const pool = require('./config/db');

async function probarConexion() {
    try {
        const [resultado] = await pool.query(
            'SELECT DATABASE() AS base_datos, VERSION() AS version'
        );

        console.log('Conexión exitosa con MySQL');
        console.log(resultado[0]);

    } catch (error) {
        console.error('Error de conexión:', error.message);

    } finally {
        await pool.end();
    }
}

probarConexion();