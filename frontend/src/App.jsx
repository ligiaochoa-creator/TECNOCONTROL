import { useState } from 'react'
import './App.css'

import Sidebar from './components/Sidebar.jsx'
import Dashboard from './pages/Dashboard.jsx'
import ClientesVehiculos from './pages/ClientesVehiculos.jsx'
import OrdenesServicio from './pages/OrdenesServicio.jsx'
import Usuarios from './pages/Usuarios.jsx'

function App() {
  const [autenticado, setAutenticado] = useState(false)
  const [correo, setCorreo] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [rolSesion, setRolSesion] = useState('Administrador')
  const [mensajeError, setMensajeError] = useState('')
  const [seccion, setSeccion] = useState('dashboard')

  // Gestionar inicio de sesión.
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

  // Cerrar sesión.
  function cerrarSesion() {
    setAutenticado(false)
    setContrasena('')
    setMensajeError('')
  }

  // Pantalla de inicio de sesión.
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

  // Aplicación principal.
  return (
    <div className="tc-app">

      <Sidebar
        seccion={seccion}
        setSeccion={setSeccion}
        cerrarSesion={cerrarSesion}
        correo={correo}
        rolActual={rolSesion}
      />

      <main>

        {seccion === 'dashboard' && (
          <Dashboard />
        )}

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