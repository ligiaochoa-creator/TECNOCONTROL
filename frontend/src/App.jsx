import { useState } from 'react'
import './App.css'
import StatCard from './components/StatCard.jsx'
import ClientesVehiculos from './pages/ClientesVehiculos.jsx'
import OrdenesServicio from './pages/OrdenesServicio.jsx'
import Usuarios from './pages/Usuarios.jsx'

const indicadores = [
  { id: 1, title: 'Órdenes pendientes', value: 3, color: 'yellow' },
  { id: 2, title: 'En proceso', value: 4, color: 'blue' },
  { id: 3, title: 'Finalizadas hoy', value: 2, color: 'green' },
  { id: 4, title: 'Clientes registrados', value: 12, color: '' },
  { id: 5, title: 'Técnicos activos', value: 3, color: 'green' }
]

function Dashboard() {
  return (
    <div className="dashboard">
      <h1>Dashboard del taller</h1>
      <p className="subtitle">
        Resumen general de actividad en Tecnocontrol
      </p>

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

      <section className="activity">
        <h2>Actividad reciente</h2>
        <p>Orden #001 · Chevrolet Spark</p>
        <p>Orden #002 · Mazda 3</p>
        <p>Orden #003 · Renault Logan</p>
      </section>
    </div>
  )
}

function App() {
  const [autenticado, setAutenticado] = useState(false)
  const [correo, setCorreo] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [rolSesion, setRolSesion] = useState('Administrador')
  const [mensajeError, setMensajeError] = useState('')
  const [seccion, setSeccion] = useState('dashboard')

  function manejarIngreso(evento) {
    evento.preventDefault()

    if (!correo.trim() || !contrasena.trim()) {
      setMensajeError('Por favor ingresa tu correo y contraseña.')
      return
    }

    setMensajeError('')
    setSeccion('dashboard')
    setAutenticado(true)
  }

  function cerrarSesion() {
    setAutenticado(false)
    setContrasena('')
    setMensajeError('')
  }

  if (!autenticado) {
    return (
      <div className="min-vh-100 bg-light d-flex align-items-center justify-content-center p-3">
        <div className="card shadow-sm w-100" style={{ maxWidth: '420px' }}>
          <div className="card-body p-4">
            <h1 className="h4 fw-bold mb-1 text-center">
              TECNOCONTROL
            </h1>

            <p className="text-muted small text-center mb-4">
              Inicio de sesión · Taller de mecánica automotriz
            </p>

            {mensajeError && (
              <div className="alert alert-danger py-2 small" role="alert">
                {mensajeError}
              </div>
            )}

            <form onSubmit={manejarIngreso}>
              <div className="mb-3">
                <label htmlFor="correo" className="form-label">
                  Correo electrónico
                </label>
                <input
                  id="correo"
                  type="email"
                  className="form-control"
                  placeholder="usuario@tecnocontrol.com"
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                />
              </div>

              <div className="mb-3">
                <label htmlFor="contrasena" className="form-label">
                  Contraseña
                </label>
                <input
                  id="contrasena"
                  type="password"
                  className="form-control"
                  placeholder="••••••••"
                  value={contrasena}
                  onChange={(e) => setContrasena(e.target.value)}
                />
              </div>

              <div className="mb-3">
                <label htmlFor="rolAcceso" className="form-label">
                  Rol de acceso (simulación frontend)
                </label>
                <select
                  id="rolAcceso"
                  className="form-select"
                  value={rolSesion}
                  onChange={(e) => setRolSesion(e.target.value)}
                >
                  <option value="Administrador">Administrador</option>
                  <option value="Empleado">Empleado</option>
                </select>
              </div>

              <button type="submit" className="btn btn-primary w-100">
                Iniciar sesión
              </button>
            </form>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="tc-app">
      <header className="tc-navbar">
        <h2>TECNOCONTROL</h2>

        <nav aria-label="Navegación principal">
          {[
            { id: 'dashboard', nombre: 'Panel' },
            { id: 'clientes', nombre: 'Clientes y Vehículos' },
            { id: 'servicios', nombre: 'Órdenes de Servicio' },
            { id: 'usuarios', nombre: 'Usuarios' }
          ].map((opcion) => (
            <button
              key={opcion.id}
              type="button"
              className={`tc-nav-button ${
                seccion === opcion.id ? 'active' : ''
              }`}
              aria-pressed={seccion === opcion.id}
              onClick={() => setSeccion(opcion.id)}
            >
              {opcion.nombre}
            </button>
          ))}

          <button
            type="button"
            className="tc-nav-button"
            onClick={cerrarSesion}
          >
            Cerrar sesión
          </button>
        </nav>
      </header>

      <main>
        {seccion === 'dashboard' && <Dashboard />}

        {seccion === 'clientes' && (
          <div className="container py-4">
            <ClientesVehiculos />
          </div>
        )}

        {seccion === 'servicios' && (
          <div className="container py-4">
            <OrdenesServicio />
          </div>
        )}

        {seccion === 'usuarios' && (
          <div className="container py-4">
            <Usuarios rolActual={rolSesion} />
          </div>
        )}
      </main>
    </div>
  )
}

export default App
