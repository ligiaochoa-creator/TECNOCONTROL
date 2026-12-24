import { useEffect, useState } from 'react'
import './App.css'

import { login, logout, getCurrentUser } from './services/authService.js'
import { getToken, clearSession } from './services/api.js'

import Sidebar from './components/Sidebar.jsx'
import Dashboard from './pages/Dashboard.jsx'
import ClientesVehiculos from './pages/ClientesVehiculos.jsx'
import OrdenesServicio from './pages/OrdenesServicio.jsx'
import Usuarios from './pages/Usuarios.jsx'

const SECCION_POR_RUTA = {
  '/dashboard': 'dashboard',
  '/clientes': 'clientes',
  '/servicios': 'servicios',
  '/usuarios': 'usuarios',
}

const RUTA_POR_SECCION = {
  dashboard: '/dashboard',
  clientes: '/clientes',
  servicios: '/servicios',
  usuarios: '/usuarios',
}

function normalizarRol(valor) {
  return (valor || '').trim().toLowerCase()
}

function extraerUsuarioId(sesion) {
  const raw =
    sesion?.id_usuario ??
    sesion?.id ??
    sesion?.idUsuario ??
    sesion?.userId ??
    sesion?.usuario?.id_usuario ??
    sesion?.usuario?.id ??
    null

  if (raw === null || raw === undefined || raw === '') return null
  const numero = Number(raw)
  return Number.isNaN(numero) ? null : numero
}

function obtenerSeccionInicial() {
  const seccionDesdeUrl = SECCION_POR_RUTA[window.location.pathname]
  return seccionDesdeUrl || 'dashboard'
}

function App() {
  const [autenticado, setAutenticado] = useState(false)
  const [verificandoSesion, setVerificandoSesion] = useState(true)
  const [enviando, setEnviando] = useState(false)

  const [correo, setCorreo] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [usuarioSesion, setUsuarioSesion] = useState(null)
  const [mensajeError, setMensajeError] = useState('')
  const [seccion, setSeccion] = useState(obtenerSeccionInicial)

  const rolActual = (
    usuarioSesion?.nombre_rol ||
    usuarioSesion?.rol ||
    usuarioSesion?.usuario?.nombre_rol ||
    usuarioSesion?.usuario?.rol ||
    'Usuario'
  ).trim()

  const esAdministrador = normalizarRol(rolActual) === 'administrador'
  const usuarioId = extraerUsuarioId(usuarioSesion)

  // Validar sesión existente contra el backend al cargar
  useEffect(() => {
    let activo = true

    async function restaurarSesion() {
      const token = getToken()
      if (!token) {
        if (activo) setVerificandoSesion(false)
        return
      }

      try {
        const user = await getCurrentUser()
        if (!activo) return
        const estadoUsuario = String(
          user?.estado ?? user?.usuario?.estado ?? ''
        ).toUpperCase()

        if (!user || (estadoUsuario && estadoUsuario !== 'ACTIVO')) {
          clearSession()
          setAutenticado(false)
          setUsuarioSesion(null)
        } else {
          setUsuarioSesion(user)
          setCorreo(user.correo || user.usuario?.correo || '')
          setAutenticado(true)
        }
      } catch {
        if (!activo) return
        clearSession()
        setAutenticado(false)
        setUsuarioSesion(null)
      } finally {
        if (activo) setVerificandoSesion(false)
      }
    }

    restaurarSesion()
    return () => {
      activo = false
    }
  }, [])

  // Sincronizar con historial del navegador (Atrás / Adelante)
  useEffect(() => {
    function manejarPopState() {
      const seccionUrl = obtenerSeccionInicial()
      if (seccionUrl === 'usuarios' && !esAdministrador) {
        setSeccion('dashboard')
        return
      }
      setSeccion(seccionUrl)
    }

    window.addEventListener('popstate', manejarPopState)
    return () => window.removeEventListener('popstate', manejarPopState)
  }, [esAdministrador])

  // Evitar que un rol no administrador se quede en /usuarios
  useEffect(() => {
    if (verificandoSesion || !autenticado) return
    if (seccion === 'usuarios' && !esAdministrador) {
      setSeccion('dashboard')
    }
  }, [autenticado, seccion, esAdministrador, verificandoSesion])

  // Sincronizar la URL visible con el estado de sesión y la sección activa
  useEffect(() => {
    if (verificandoSesion) return

    if (!autenticado) {
      if (window.location.pathname !== '/login') {
        window.history.replaceState(null, '', '/login')
      }
      return
    }

    const seccionEfectiva =
      seccion === 'usuarios' && !esAdministrador ? 'dashboard' : seccion

    const destino = RUTA_POR_SECCION[seccionEfectiva] || '/dashboard'
    if (window.location.pathname !== destino) {
      window.history.replaceState(null, '', destino)
    }
  }, [autenticado, seccion, esAdministrador, verificandoSesion])

  // Gestionar inicio de sesión real contra /api/auth/login + /api/auth/me
  async function manejarIngreso(evento) {
    evento.preventDefault()

    const correoLimpio = correo.trim()
    if (!correoLimpio || !contrasena.trim()) {
      setMensajeError('Por favor ingresa tu correo y contraseña.')
      return
    }

    setEnviando(true)
    setMensajeError('')

    try {
      const user = await login(correoLimpio, contrasena)
      const estadoUsuario = String(
        user?.estado ?? user?.usuario?.estado ?? ''
      ).toUpperCase()

      if (estadoUsuario && estadoUsuario !== 'ACTIVO') {
        logout()
        setMensajeError('Tu usuario no está activo.')
        return
      }

      const rolLogin =
        user?.nombre_rol ||
        user?.rol ||
        user?.usuario?.nombre_rol ||
        user?.usuario?.rol ||
        ''
      const esAdminLogin = normalizarRol(rolLogin) === 'administrador'
      let seccionDestino = obtenerSeccionInicial()
      if (seccionDestino === 'usuarios' && !esAdminLogin) {
        seccionDestino = 'dashboard'
      }

      setUsuarioSesion(user)
      setCorreo(user?.correo || user?.usuario?.correo || correoLimpio)
      setContrasena('')
      setSeccion(seccionDestino)
      setAutenticado(true)
    } catch (error) {
      logout()
      setAutenticado(false)
      setUsuarioSesion(null)
      setMensajeError(error?.message || 'Credenciales inválidas.')
    } finally {
      setEnviando(false)
    }
  }

  // Cerrar sesión
  function cerrarSesion() {
    logout()
    setAutenticado(false)
    setUsuarioSesion(null)
    setContrasena('')
    setMensajeError('')
    setSeccion('dashboard')
    if (window.location.pathname !== '/login') {
      window.history.replaceState(null, '', '/login')
    }
  }

  if (verificandoSesion) {
    return (
      <div className="min-vh-100 bg-light d-flex align-items-center justify-content-center p-3">
        <div className="text-muted small">Verificando sesión...</div>
      </div>
    )
  }

  // Pantalla de inicio de sesión
  if (!autenticado) {
    return (
      <div className="min-vh-100 bg-light d-flex align-items-center justify-content-center p-3">
        <div className="card shadow-sm w-100" style={{ maxWidth: '420px' }}>
          <div className="card-body p-4">
            <h1 className="h4 fw-bold mb-1 text-center">TECNOCONTROL</h1>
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
                  disabled={enviando}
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
                  disabled={enviando}
                />
              </div>

              <button
                type="submit"
                className="btn btn-primary w-100"
                disabled={enviando}
              >
                {enviando ? 'Validando...' : 'Iniciar sesión'}
              </button>
            </form>
          </div>
        </div>
      </div>
    )
  }

  // Aplicación principal
  return (
    <div className="tc-app">
      <Sidebar
        seccion={seccion}
        setSeccion={setSeccion}
        cerrarSesion={cerrarSesion}
        correo={usuarioSesion?.correo || usuarioSesion?.usuario?.correo || correo}
        rolActual={rolActual}
        usuarioId={usuarioId}
      />

      <main>
        {seccion === 'dashboard' && (
          <Dashboard rolActual={rolActual} usuarioId={usuarioId} />
        )}

        {seccion === 'clientes' && (
          <div className="container py-4">
            <ClientesVehiculos rolActual={rolActual} usuarioId={usuarioId} />
          </div>
        )}

        {seccion === 'servicios' && (
          <div className="container py-4">
            <OrdenesServicio rolActual={rolActual} usuarioId={usuarioId} />
          </div>
        )}

        {seccion === 'usuarios' && (
          <div className="container py-4">
            {esAdministrador ? (
              <Usuarios rolActual={rolActual} usuarioId={usuarioId} />
            ) : (
              <div className="alert alert-warning" role="alert">
                No tienes permisos para acceder a la gestión de usuarios.
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  )
}

export default App