import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Eye,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  UserCheck,
  UserRound,
  UserRoundX,
  Users as UsersIcon,
  X,
  RefreshCw,
} from 'lucide-react';
import {
  listarUsuarios,
  crearUsuario,
  actualizarUsuario,
  cambiarEstadoUsuario,
} from '../services/usuariosService';
import './Usuarios.css';

const ROLES_DISPONIBLES = [
  'Administrador',
  'Recepcionista',
  'Técnico',
  'Consulta',
];

const FORM_INICIAL = {
  nombreCompleto: '',
  correo: '',
  password: '',
  rol: 'Técnico',
  estado: 'ACTIVO',
};

function normalizarRol(valor) {
  return String(valor || '').trim().toLowerCase();
}

function obtenerId(usuario) {
  return usuario?.id_usuario ?? usuario?.id;
}

function obtenerNombre(usuario) {
  return usuario?.nombre_completo ||
    `${usuario?.nombres ?? ''} ${usuario?.apellidos ?? ''}`.trim() ||
    'Usuario sin nombre';
}

function iniciales(nombre) {
  return String(nombre || '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((parte) => parte[0]?.toUpperCase() || '')
    .join('') || 'US';
}

function Usuarios({ rolActual, usuarioId }) {
  const esAdmin = normalizarRol(rolActual) === 'administrador';
  const [usuarios, setUsuarios] = useState([]);
  const [form, setForm] = useState(FORM_INICIAL);
  const [usuarioEditando, setUsuarioEditando] = useState(null);
  const [usuarioSeleccionado, setUsuarioSeleccionado] = useState(null);
  const [usuarioEstadoPendiente, setUsuarioEstadoPendiente] = useState(null);
  const [modalActivo, setModalActivo] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [actualizandoEstado, setActualizandoEstado] = useState(false);
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [filtroRol, setFiltroRol] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const modalRef = useRef(null);

  const cargarUsuarios = useCallback(async () => {
    if (!esAdmin) {
      setCargando(false);
      return;
    }

    setCargando(true);
    setError('');
    try {
      const lista = await listarUsuarios();
      setUsuarios(Array.isArray(lista) ? lista : lista?.usuarios || []);
    } catch (err) {
      setError(err?.message || 'No se pudieron cargar los usuarios.');
    } finally {
      setCargando(false);
    }
  }, [esAdmin]);

  useEffect(() => {
    const tarea = window.setTimeout(() => cargarUsuarios(), 0);
    return () => window.clearTimeout(tarea);
  }, [cargarUsuarios]);

  const usuariosFiltrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return usuarios.filter((usuario) => {
      const nombre = obtenerNombre(usuario).toLowerCase();
      const correo = String(usuario.correo || '').toLowerCase();
      const coincideBusqueda = !texto || nombre.includes(texto) || correo.includes(texto);
      const rol = usuario.nombre_rol || usuario.rol || '';
      const coincideRol = !filtroRol || normalizarRol(rol) === normalizarRol(filtroRol);
      const coincideEstado = !filtroEstado || usuario.estado === filtroEstado;
      return coincideBusqueda && coincideRol && coincideEstado;
    });
  }, [usuarios, busqueda, filtroRol, filtroEstado]);

  const totalActivos = useMemo(
    () => usuarios.filter((usuario) => usuario.estado === 'ACTIVO').length,
    [usuarios]
  );
  const totalInactivos = usuarios.length - totalActivos;

  const hayModalAbierto = Boolean(modalActivo);
  const cerrarModal = useCallback(() => {
    if (guardando || actualizandoEstado) return;
    setModalActivo(null);
    setUsuarioEditando(null);
    setUsuarioSeleccionado(null);
    setUsuarioEstadoPendiente(null);
    setForm(FORM_INICIAL);
  }, [guardando, actualizandoEstado]);

  useEffect(() => {
    if (!hayModalAbierto) return undefined;
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    modalRef.current?.querySelector('[data-modal-initial-focus]')?.focus();

    function manejarTeclado(evento) {
      if (evento.key === 'Escape' && !guardando && !actualizandoEstado) {
        cerrarModal();
        return;
      }
      if (evento.key !== 'Tab' || !modalRef.current) return;
      const controles = modalRef.current.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      const primero = controles[0];
      const ultimo = controles[controles.length - 1];
      if (!primero || !ultimo) return;
      if (evento.shiftKey && document.activeElement === primero) {
        evento.preventDefault();
        ultimo.focus();
      } else if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault();
        primero.focus();
      }
    }

    window.addEventListener('keydown', manejarTeclado);
    return () => {
      document.body.style.overflow = overflowAnterior;
      window.removeEventListener('keydown', manejarTeclado);
    };
  }, [hayModalAbierto, guardando, actualizandoEstado, cerrarModal]);

  function abrirCrear() {
    setError('');
    setExito('');
    setUsuarioEditando(null);
    setForm(FORM_INICIAL);
    setModalActivo('formulario');
  }

  function abrirEdicion(usuario) {
    const rolDetectado = usuario.nombre_rol || usuario.rol || 'Técnico';
    const rol = ROLES_DISPONIBLES.find((item) => normalizarRol(item) === normalizarRol(rolDetectado)) || 'Técnico';
    setUsuarioEditando(usuario);
    setForm({
      nombreCompleto: obtenerNombre(usuario) === 'Usuario sin nombre' ? '' : obtenerNombre(usuario),
      correo: usuario.correo || '',
      password: '',
      rol,
      estado: usuario.estado || 'ACTIVO',
    });
    setError('');
    setExito('');
    setModalActivo('formulario');
  }

  function abrirDetalle(usuario) {
    setUsuarioSeleccionado(usuario);
    setError('');
    setModalActivo('detalle');
  }

  function manejarCambio(evento) {
    const { name, value } = evento.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function manejarSubmit(evento) {
    evento.preventDefault();
    if (!esAdmin) return;

    setError('');
    setExito('');

    if (!form.nombreCompleto.trim() || !form.correo.trim()) {
      setError('Nombre y correo electrónico son obligatorios.');
      return;
    }
    if (!usuarioEditando && form.password.length < 10) {
      setError('La contraseña inicial debe tener al menos 10 caracteres.');
      return;
    }
    if (usuarioEditando && form.password.trim().length > 0 && form.password.trim().length < 10) {
      setError('La nueva contraseña debe tener al menos 10 caracteres.');
      return;
    }

    const partes = form.nombreCompleto.trim().split(/\s+/);
    const nombres = partes.shift() || '';
    const apellidos = partes.join(' ');
    const payload = {
      nombres,
      apellidos,
      nombre_completo: form.nombreCompleto.trim(),
      correo: form.correo.trim(),
      rol: form.rol,
      estado: form.estado,
      ...(form.password.trim() ? { password: form.password.trim() } : {}),
    };

    setGuardando(true);
    try {
      if (usuarioEditando) {
        await actualizarUsuario(obtenerId(usuarioEditando), payload);
        setExito('Usuario actualizado correctamente.');
      } else {
        await crearUsuario(payload);
        setExito('Usuario creado correctamente.');
      }

      setModalActivo(null);
      setUsuarioEditando(null);
      setForm(FORM_INICIAL);
      await cargarUsuarios();
    } catch (err) {
      setError(err?.message || 'No se pudo guardar el usuario.');
    } finally {
      setGuardando(false);
    }
  }

  async function confirmarCambioEstado() {
    if (!usuarioEstadoPendiente || !esAdmin) return;
    const id = obtenerId(usuarioEstadoPendiente);
    const nuevoEstado = usuarioEstadoPendiente.estado === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';
    setActualizandoEstado(true);
    setError('');
    setExito('');
    try {
      await cambiarEstadoUsuario(id, nuevoEstado);
      setModalActivo(null);
      setUsuarioEstadoPendiente(null);
      setExito(nuevoEstado === 'ACTIVO' ? 'Usuario activado correctamente.' : 'Usuario desactivado correctamente.');
      await cargarUsuarios();
    } catch (err) {
      setError(err?.message || 'No se pudo cambiar el estado del usuario.');
    } finally {
      setActualizandoEstado(false);
    }
  }

  const formularioBloqueado = !esAdmin || guardando;
  const editarMiCuenta = usuarioEditando && String(obtenerId(usuarioEditando)) === String(usuarioId);

  return (
    <div className="usr-page">
      <header className="usr-page-header">
        <div>
          <span className="usr-eyebrow">ADMINISTRACIÓN Y SEGURIDAD</span>
          <h1>Gestión de usuarios</h1>
          <p>Administra las cuentas del personal, sus roles y el acceso al sistema.</p>
        </div>
        {esAdmin && (
          <button type="button" className="usr-primary-button" onClick={abrirCrear}>
            <Plus size={17} /> Crear usuario
          </button>
        )}
      </header>

      {(error || exito) && (
        <div className={`usr-alert ${error ? 'usr-alert--error' : 'usr-alert--success'}`} role={error ? 'alert' : 'status'}>
          <span>{error || exito}</span>
          <button type="button" onClick={() => { setError(''); setExito(''); }} aria-label="Cerrar mensaje"><X size={16}/></button>
        </div>
      )}

      {!esAdmin ? (
        <section className="usr-access-message">
          <ShieldCheck size={28}/>
          <strong>Acceso restringido</strong>
          <span>Solo los administradores pueden consultar y administrar las cuentas de usuario.</span>
        </section>
      ) : (
        <>
          <section className="usr-stats" aria-label="Resumen de usuarios">
            <article className="usr-stat-card">
              <span className="usr-stat-icon usr-stat-icon--blue"><UsersIcon size={19}/></span>
              <div><strong>{usuarios.length}</strong><span>Usuarios registrados</span></div>
            </article>
            <article className="usr-stat-card">
              <span className="usr-stat-icon usr-stat-icon--green"><UserCheck size={19}/></span>
              <div><strong>{totalActivos}</strong><span>Cuentas activas</span></div>
            </article>
            <article className="usr-stat-card">
              <span className="usr-stat-icon usr-stat-icon--slate"><UserRoundX size={19}/></span>
              <div><strong>{totalInactivos}</strong><span>Cuentas inactivas</span></div>
            </article>
          </section>

          <section className="usr-panel">
            <div className="usr-panel-header">
              <div>
                <span className="usr-eyebrow">DIRECTORIO DEL SISTEMA</span>
                <h2>Usuarios registrados <span>({usuariosFiltrados.length})</span></h2>
              </div>
              <div className="usr-panel-actions">
                <label className="usr-search">
                  <Search size={16}/>
                  <input
                    type="search"
                    aria-label="Buscar por nombre o correo"
                    placeholder="Buscar por nombre o correo electrónico..."
                    value={busqueda}
                    onChange={(evento) => setBusqueda(evento.target.value)}
                  />
                  {busqueda && <button type="button" onClick={() => setBusqueda('')} aria-label="Limpiar búsqueda"><X size={15}/></button>}
                </label>
                <select className="usr-filter-select" aria-label="Filtrar por rol" value={filtroRol} onChange={(e) => setFiltroRol(e.target.value)}>
                  <option value="">Todos los roles</option>
                  {ROLES_DISPONIBLES.map((rol) => <option key={rol} value={rol}>{rol}</option>)}
                </select>
                <select className="usr-filter-select usr-filter-select--state" aria-label="Filtrar por estado" value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)}>
                  <option value="">Todos los estados</option>
                  <option value="ACTIVO">Activo</option>
                  <option value="INACTIVO">Inactivo</option>
                </select>
              </div>
            </div>

            {cargando ? (
              <div className="usr-loading"><span className="usr-spinner"/> Cargando usuarios...</div>
            ) : usuariosFiltrados.length ? (
              <div className="usr-table-wrap">
                <table className="usr-table">
                  <thead>
                    <tr><th>Nombre</th><th>Correo electrónico</th><th>Rol</th><th>Estado</th><th>Acciones</th></tr>
                  </thead>
                  <tbody>
                    {usuariosFiltrados.map((usuario) => {
                      const id = obtenerId(usuario);
                      const nombre = obtenerNombre(usuario);
                      const activo = usuario.estado === 'ACTIVO';
                      const esMiCuenta = String(id) === String(usuarioId);
                      return (
                        <tr key={id}>
                          <td>
                            <div className="usr-person-cell">
                              <span className="usr-avatar">{iniciales(nombre)}</span>
                              <div><strong>{nombre}</strong><small>Usuario #{id}</small></div>
                            </div>
                          </td>
                          <td className="usr-email-cell">{usuario.correo}</td>
                          <td><span className="usr-role-pill">{usuario.nombre_rol || usuario.rol || 'Sin rol'}</span></td>
                          <td><span className={`usr-status-pill ${activo ? 'is-active' : 'is-inactive'}`}><i/> {activo ? 'Activo' : 'Inactivo'}</span></td>
                          <td>
                            <div className="usr-row-actions">
                              <button type="button" className="usr-icon-button" onClick={() => abrirDetalle(usuario)} title="Ver usuario" aria-label={`Ver usuario ${nombre}`}><Eye size={16}/></button>
                              <button type="button" className="usr-icon-button" onClick={() => abrirEdicion(usuario)} title="Editar usuario" aria-label={`Editar usuario ${nombre}`}><Pencil size={16}/></button>
                              <button
                                type="button"
                                className={`usr-icon-button ${activo ? 'usr-icon-button--danger' : 'usr-icon-button--success'}`}
                                onClick={() => { setUsuarioEstadoPendiente(usuario); setModalActivo('estado'); }}
                                disabled={esMiCuenta && activo}
                                title={esMiCuenta && activo ? 'No puedes desactivar tu propia cuenta' : activo ? 'Desactivar usuario' : 'Activar usuario'}
                                aria-label={`${activo ? 'Desactivar' : 'Activar'} usuario ${nombre}`}
                              >
                                {activo ? <UserRoundX size={16}/> : <UserCheck size={16}/>}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="usr-empty">
                <UsersIcon size={27}/>
                <strong>{usuarios.length ? 'No encontramos coincidencias' : 'Todavía no hay usuarios registrados'}</strong>
                <span>{usuarios.length ? 'Ajusta los filtros o prueba con otro nombre o correo.' : 'Crea el primer usuario para comenzar a administrar los accesos.'}</span>
                {!usuarios.length && <button type="button" className="usr-primary-button usr-primary-button--small" onClick={abrirCrear}><Plus size={15}/> Crear usuario</button>}
              </div>
            )}

            <footer className="usr-panel-footer">
              <span>Mostrando {usuariosFiltrados.length} de {usuarios.length} usuarios</span>
              <button type="button" className="usr-refresh-button" onClick={cargarUsuarios} disabled={cargando}><RefreshCw size={14}/> Actualizar</button>
            </footer>
          </section>
        </>
      )}

      {modalActivo && (
        <div
          className="usr-modal-backdrop"
          onMouseDown={(evento) => {
            if (evento.target === evento.currentTarget && !guardando && !actualizandoEstado) cerrarModal();
          }}
        >
          <section
            className={`usr-modal ${modalActivo === 'detalle' ? 'usr-modal--detail' : 'usr-modal--compact'}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="usr-modal-title"
            ref={modalRef}
          >
            {modalActivo === 'formulario' && (
              <>
                <header className="usr-modal-header">
                  <div>
                    <span className="usr-eyebrow">{usuarioEditando ? 'ACTUALIZACIÓN DE CUENTA' : 'NUEVO REGISTRO'}</span>
                    <h2 id="usr-modal-title">{usuarioEditando ? 'Editar usuario' : 'Crear usuario'}</h2>
                    <p>{usuarioEditando ? 'Actualiza los datos, el rol o el estado de la cuenta.' : 'Registra una cuenta para un integrante del personal.'}</p>
                  </div>
                  <button type="button" className="usr-modal-close" onClick={cerrarModal} aria-label="Cerrar" data-modal-initial-focus><X size={19}/></button>
                </header>
                <form onSubmit={manejarSubmit}>
                  <div className="usr-modal-body">
                    <div className="usr-form-section-title">
                      <span><UserRound size={16}/></span>
                      <div><strong>Información de la cuenta</strong><small>Datos de identificación y acceso.</small></div>
                    </div>
                    <div className="usr-form-grid">
                      <label className="usr-form-field usr-form-field--full">
                        <span>Nombre completo <em>*</em></span>
                        <input
                          name="nombreCompleto"
                          className="usr-input"
                          placeholder="Ej. Andrés Castro"
                          value={form.nombreCompleto}
                          onChange={manejarCambio}
                          required
                          maxLength={201}
                          disabled={formularioBloqueado}
                          data-modal-initial-focus={!usuarioEditando ? true : undefined}
                        />
                      </label>
                      <label className="usr-form-field usr-form-field--full">
                        <span>Correo electrónico <em>*</em></span>
                        <input
                          name="correo"
                          type="email"
                          className="usr-input"
                          placeholder="usuario@tecnocontrol.com"
                          value={form.correo}
                          onChange={manejarCambio}
                          required
                          maxLength={100}
                          disabled={formularioBloqueado}
                        />
                      </label>
                      <label className="usr-form-field usr-form-field--full">
                        <span>Contraseña {usuarioEditando ? <small>(opcional)</small> : <em>*</em>}</span>
                        <input
                          name="password"
                          type="password"
                          className="usr-input"
                          placeholder={usuarioEditando ? 'Dejar vacío para conservar la actual' : 'Mínimo 10 caracteres'}
                          value={form.password}
                          onChange={manejarCambio}
                          required={!usuarioEditando}
                          minLength={usuarioEditando ? 0 : 10}
                          autoComplete="new-password"
                          disabled={formularioBloqueado}
                        />
                        <small className="usr-field-hint">
                          {usuarioEditando
                            ? 'Escribe una contraseña solo si necesitas restablecerla.'
                            : 'La contraseña inicial debe tener al menos 10 caracteres.'}
                        </small>
                      </label>
                    </div>

                    <div className="usr-form-section-title usr-form-section-title--second">
                      <span><ShieldCheck size={16}/></span>
                      <div><strong>Rol y permisos</strong><small>Define a qué módulos puede acceder.</small></div>
                    </div>
                    <div className="usr-form-grid">
                      <label className="usr-form-field">
                        <span>Rol <em>*</em></span>
                        <select name="rol" className="usr-input" value={form.rol} onChange={manejarCambio} disabled={formularioBloqueado || Boolean(editarMiCuenta)} required>
                          {ROLES_DISPONIBLES.map((rol) => <option key={rol} value={rol}>{rol}</option>)}
                        </select>
                      </label>
                      <label className="usr-form-field">
                        <span>Estado de la cuenta <em>*</em></span>
                        <select name="estado" className="usr-input" value={form.estado} onChange={manejarCambio} disabled={formularioBloqueado || Boolean(editarMiCuenta)} required>
                          <option value="ACTIVO">Activo</option>
                          <option value="INACTIVO">Inactivo</option>
                        </select>
                      </label>
                    </div>

                    {editarMiCuenta && (
                      <div className="usr-inline-note">
                        Estás editando tu propia cuenta. Evita cambiar tu rol o desactivar tu acceso sin contar con otra cuenta administradora activa.
                      </div>
                    )}
                    {error && <div className="usr-inline-error" role="alert">{error}</div>}
                  </div>
                  <footer className="usr-modal-footer">
                    <button type="button" className="usr-secondary-button" onClick={cerrarModal} disabled={guardando}>Cancelar</button>
                    <button type="submit" className="usr-primary-button" disabled={formularioBloqueado}>
                      {guardando ? 'Guardando...' : usuarioEditando ? 'Guardar cambios' : 'Crear usuario'}
                    </button>
                  </footer>
                </form>
              </>
            )}

            {modalActivo === 'detalle' && usuarioSeleccionado && (
              <>
                <header className="usr-modal-header">
                  <div>
                    <span className="usr-eyebrow">FICHA DE USUARIO</span>
                    <h2 id="usr-modal-title">{obtenerNombre(usuarioSeleccionado)}</h2>
                    <p>Información general y estado de acceso al sistema.</p>
                  </div>
                  <button type="button" className="usr-modal-close" onClick={cerrarModal} aria-label="Cerrar" data-modal-initial-focus><X size={19}/></button>
                </header>
                <div className="usr-modal-body">
                  <div className="usr-detail-identity">
                    <span className="usr-avatar usr-avatar--large">{iniciales(obtenerNombre(usuarioSeleccionado))}</span>
                    <div><strong>{obtenerNombre(usuarioSeleccionado)}</strong><span>{usuarioSeleccionado.correo}</span></div>
                    <span className={`usr-status-pill ${usuarioSeleccionado.estado === 'ACTIVO' ? 'is-active' : 'is-inactive'}`}><i/>{usuarioSeleccionado.estado === 'ACTIVO' ? 'Activo' : 'Inactivo'}</span>
                  </div>
                  <div className="usr-detail-grid">
                    <div><span>Identificador</span><strong>#{obtenerId(usuarioSeleccionado)}</strong></div>
                    <div><span>Rol asignado</span><strong>{usuarioSeleccionado.nombre_rol || usuarioSeleccionado.rol || 'Sin rol'}</strong></div>
                    <div className="usr-detail-grid__full"><span>Correo electrónico</span><strong>{usuarioSeleccionado.correo}</strong></div>
                  </div>
                  <div className="usr-security-note">
                    <ShieldCheck size={18}/>
                    <div><strong>Credenciales protegidas</strong><span>Por seguridad, las contraseñas no se muestran. Para restablecer una contraseña, utiliza la opción Editar usuario.</span></div>
                  </div>
                </div>
                <footer className="usr-modal-footer">
                  {esAdmin && <button type="button" className="usr-secondary-button" onClick={() => abrirEdicion(usuarioSeleccionado)}><Pencil size={15}/> Editar usuario</button>}
                  <button type="button" className="usr-primary-button" onClick={cerrarModal}>Cerrar</button>
                </footer>
              </>
            )}

            {modalActivo === 'estado' && usuarioEstadoPendiente && (
              <>
                <header className="usr-modal-header">
                  <div>
                    <span className="usr-eyebrow">SEGURIDAD DE LA CUENTA</span>
                    <h2 id="usr-modal-title">{usuarioEstadoPendiente.estado === 'ACTIVO' ? 'Desactivar usuario' : 'Activar usuario'}</h2>
                    <p>Confirma el cambio de estado para esta cuenta.</p>
                  </div>
                  <button type="button" className="usr-modal-close" onClick={cerrarModal} aria-label="Cerrar" data-modal-initial-focus><X size={19}/></button>
                </header>
                <div className="usr-modal-body">
                  <div className="usr-confirm-user">
                    <span className="usr-avatar">{iniciales(obtenerNombre(usuarioEstadoPendiente))}</span>
                    <div><strong>{obtenerNombre(usuarioEstadoPendiente)}</strong><span>{usuarioEstadoPendiente.correo}</span></div>
                  </div>
                  <p className="usr-confirm-text">
                    {usuarioEstadoPendiente.estado === 'ACTIVO'
                      ? 'Al desactivar esta cuenta, el usuario dejará de tener acceso al sistema.'
                      : 'Al activar esta cuenta, el usuario podrá volver a iniciar sesión según el rol asignado.'}
                  </p>
                </div>
                <footer className="usr-modal-footer">
                  <button type="button" className="usr-secondary-button" onClick={cerrarModal} disabled={actualizandoEstado}>Cancelar</button>
                  <button type="button" className={`usr-primary-button ${usuarioEstadoPendiente.estado === 'ACTIVO' ? 'usr-primary-button--danger' : ''}`} onClick={confirmarCambioEstado} disabled={actualizandoEstado}>
                    {actualizandoEstado ? 'Actualizando...' : usuarioEstadoPendiente.estado === 'ACTIVO' ? 'Sí, desactivar' : 'Sí, activar'}
                  </button>
                </footer>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

export default Usuarios;
