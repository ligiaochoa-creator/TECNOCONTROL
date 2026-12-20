
function Sidebar({ seccion, setSeccion, cerrarSesion }) {
  const opciones = [
    { id: 'dashboard', nombre: 'Panel principal' },
    { id: 'clientes', nombre: 'Clientes y vehículos' },
    { id: 'servicios', nombre: 'Órdenes de servicio' },
    { id: 'usuarios', nombre: 'Usuarios' }
  ]

  return (
    <aside className="tc-sidebar">
      <div className="tc-sidebar-brand">
        <h2>TECNOCONTROL</h2>
        <span>Gestión de taller</span>
      </div>

      <nav className="tc-sidebar-nav" aria-label="Menú principal">
        <p className="tc-sidebar-label">MENÚ PRINCIPAL</p>

        {opciones.map((opcion) => (
          <button
            key={opcion.id}
            type="button"
            className={`tc-sidebar-button ${
              seccion === opcion.id ? 'active' : ''
            }`}
            aria-current={seccion === opcion.id ? 'page' : undefined}
            onClick={() => setSeccion(opcion.id)}
          >
            {opcion.nombre}
          </button>
        ))}
      </nav>

      <div className="tc-sidebar-footer">
        <button
          type="button"
          className="tc-sidebar-button"
          onClick={cerrarSesion}
        >
          Cerrar sesión
        </button>
      </div>
    </aside>
  )
}

export default Sidebar
