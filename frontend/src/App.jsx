
import './App.css'
import StatCard from './components/StatCard'


const indicadores = [
  {
    id: 1,
    title: 'Órdenes pendientes',
    value: 3,
    color: 'yellow'
  },
  {
    id: 2,
    title: 'En proceso',
    value: 4,
    color: 'blue'
  },
  {
    id: 3,
    title: 'Finalizadas hoy',
    value: 2,
    color: 'green'
  },
  {
    id: 4,
    title: 'Clientes registrados',
    value: 12,
    color: ''
  },
  {
    id: 5,
    title: 'Técnicos activos',
    value: 3,
    color: 'green'
  }
]

function App() {
  return (
    <div className="app-container">

      {/* Barra de navegación */}
      <header className="navbar">
        <h2>TECNOCONTROL</h2>

        <nav>
          <a className="active" href="#">Dashboard</a>
          <a href="#">Clientes y Vehículos</a>
          <a href="#">Órdenes de Servicio</a>
          <a href="#">Usuarios</a>
          <button>Cerrar sesión</button>
        </nav>
      </header>

      {/* Contenido principal */}
      <main className="dashboard">

        <h1>Dashboard del taller</h1>

        <p className="subtitle">
          Resumen general de actividad en Tecnocontrol
        </p>

        {/* Tarjetas de indicadores */}
        <section className="cards">
                {indicadores.map((indicador) => (
            <StatCard
              key={indicador.id}
              title={indicador.title}
              value={indicador.value}
              color={indicador.color}
            />
          ))}

        </section>

        {/* Actividad reciente */}
        <section className="activity">

          <h2>Actividad reciente</h2>

          <p>Orden #001 · Chevrolet Spark</p>
          <p>Orden #002 · Mazda 3</p>
          <p>Orden #003 · Renault Logan</p>

        </section>

      </main>
    </div>
  )
}

export default App
