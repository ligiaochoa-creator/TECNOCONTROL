require('./config/env');

const app = require('./app');
const initializeAdmin = require('./config/initialize');
const pool = require('./config/db');

const PORT = process.env.PORT || 3000;

async function startServer() {
  try {
    await pool.query('SELECT 1');
    await initializeAdmin();
    app.listen(PORT, () => {
      console.log(`Servidor TECNOCONTROL ejecutándose en http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('No fue posible inicializar TECNOCONTROL:', error.message);
    process.exit(1);
  }
}

startServer();
