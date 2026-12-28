import './Sidebar.css';
import {
  LayoutDashboard,
  CarFront,
  ClipboardList,
  Users,
  Wrench,
  LogOut,
  UserCircle
} from 'lucide-react';

function Sidebar({
  seccion,
  setSeccion,
  cerrarSesion,
  correo,
  rolActual
}) {
  const rolNormalizado = (rolActual || '').trim().toLowerCase();
  const esAdministrador = rolNormalizado === 'administrador';
  const esTecnico = rolNormalizado === 'técnico' || rolNormalizado === 'tecnico';

  const opciones = [
    { id: 'dashboard', nombre: 'Panel principal', icono: LayoutDashboard },
    ...(!esTecnico
      ? [{ id: 'clientes', nombre: 'Clientes y vehículos', icono: CarFront }]
      : []),
    { id: 'servicios', nombre: 'Órdenes de servicio', icono: ClipboardList },
    ...(esAdministrador
      ? [{ id: 'catalogo', nombre: 'Catálogo de servicios', icono: Wrench }, { id: 'usuarios', nombre: 'Usuarios', icono: Users }]
      : [])
  ];

  function manejarNavegacion(id) {
    if ((id === 'usuarios' || id === 'catalogo') && !esAdministrador) {
      setSeccion('dashboard');
      return;
    }
    if (id === 'clientes' && esTecnico) {
      setSeccion('dashboard');
      return;
    }
    setSeccion(id);
  }

  return (
    <aside className="tc-sidebar">

      <div className="tc-sidebar-brand">
        <div className="tc-brand-icon">
          <img src="/tecnocontrol-isotipo.png" alt="" />
        </div>

        <div>
          <h2>TECNOCONTROL</h2>
          <span>Gestión de taller</span>
        </div>
      </div>

      <nav className="tc-sidebar-nav" aria-label="Menú principal">

        <p className="tc-sidebar-label">MENÚ PRINCIPAL</p>

        {opciones.map((opcion) => {
          const Icono = opcion.icono;
          const activo = seccion === opcion.id;

          return (
            <button
              key={opcion.id}
              type="button"
              className={`tc-sidebar-button ${activo ? 'active' : ''}`}
              aria-current={activo ? 'page' : undefined}
              onClick={() => manejarNavegacion(opcion.id)}
            >
              <Icono size={19} strokeWidth={1.9} />
              <span>{opcion.nombre}</span>
            </button>
          );
        })}

      </nav>

      {/* Información de la sesión actual */}
      <div className="tc-sidebar-profile">

        <UserCircle size={36} strokeWidth={1.5} />

        <div className="tc-profile-info">
          <span className="tc-profile-label">SESIÓN ACTUAL</span>

          <strong title={correo}>
            {correo || 'Usuario'}
          </strong>

          <span className="tc-profile-role">
            {rolActual || 'Sin rol asignado'}
          </span>
        </div>

      </div>

      <div className="tc-sidebar-footer">

        <button
          type="button"
          className="tc-sidebar-button tc-logout-button"
          onClick={cerrarSesion}
        >
          <LogOut size={19} strokeWidth={1.9} />
          <span>Cerrar sesión</span>
        </button>

      </div>

    </aside>
  );
}

export default Sidebar;
