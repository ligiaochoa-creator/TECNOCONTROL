import { useEffect, useState } from 'react';
import {
  listarUsuarios,
  crearUsuario,
  actualizarUsuario,
  cambiarEstadoUsuario,
} from '../services/usuariosService';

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

export default function Usuarios({ rolActual }) {
  const esAdmin = rolActual === 'Administrador';

  const [usuarios, setUsuarios] = useState([]);
  const [form, setForm] = useState(FORM_INICIAL);
  const [editandoId, setEditandoId] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');

  async function cargarUsuarios() {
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
  }

  useEffect(() => {
    cargarUsuarios();
  }, []);

  function manejarCambio(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function iniciarEdicion(u) {
    const rolDetectado = u.nombre_rol || u.rol;
    setEditandoId(u.id_usuario ?? u.id);
    setForm({
      nombreCompleto: u.nombre_completo || `${u.nombres ?? ''} ${u.apellidos ?? ''}`.trim(),
      correo: u.correo || '',
      password: '',
      rol: ROLES_DISPONIBLES.includes(rolDetectado) ? rolDetectado : 'Técnico',
      estado: u.estado || 'ACTIVO',
    });
    setError('');
    setExito('');
  }

  function cancelarEdicion() {
    setEditandoId(null);
    setForm(FORM_INICIAL);
  }

  async function manejarSubmit(e) {
    e.preventDefault();
    if (!esAdmin) return;

    setError('');
    setExito('');

    if (!form.nombreCompleto.trim() || !form.correo.trim()) {
      setError('Nombre y correo son obligatorios.');
      return;
    }
    if (!editandoId && form.password.length < 10) {
      setError('La contraseña debe tener al menos 10 caracteres.');
      return;
    }
    if (editandoId && form.password.trim().length > 0 && form.password.trim().length < 10) {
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
      if (editandoId) {
        await actualizarUsuario(editandoId, payload);
        setExito('Usuario actualizado.');
      } else {
        await crearUsuario(payload);
        setExito('Usuario creado correctamente.');
      }
      cancelarEdicion();
      await cargarUsuarios();
    } catch (err) {
      setError(err?.message || 'No se pudo guardar el usuario.');
    } finally {
      setGuardando(false);
    }
  }

  async function toggleEstado(u) {
    if (!esAdmin) return;

    const id = u.id_usuario ?? u.id;
    const nuevoEstado = u.estado === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';
    setError('');
    try {
      await cambiarEstadoUsuario(id, nuevoEstado);
      await cargarUsuarios();
    } catch (err) {
      setError(err?.message || 'No se pudo cambiar el estado.');
    }
  }

  const formularioBloqueado = !esAdmin || guardando;

  return (
    <div className="row g-4">
      <div className="col-md-5">
        <div className="card shadow-sm">
          <div className="card-body p-4">
            <h2 className="h5 mb-3">
              {editandoId ? 'Editar usuario' : 'Nuevo usuario'}
            </h2>

            {!esAdmin && (
              <div className="alert alert-warning py-2 small">
                Solo los administradores pueden crear o modificar usuarios.
              </div>
            )}
            {error && <div className="alert alert-danger py-2 small">{error}</div>}
            {exito && <div className="alert alert-success py-2 small">{exito}</div>}

            <form onSubmit={manejarSubmit}>
              <div className="mb-3">
                <label className="form-label">Nombre completo</label>
                <input
                  name="nombreCompleto"
                  className="form-control"
                  placeholder="Ej. Andrés Castro"
                  value={form.nombreCompleto}
                  onChange={manejarCambio}
                  disabled={formularioBloqueado}
                />
              </div>

              <div className="mb-3">
                <label className="form-label">Correo electrónico</label>
                <input
                  name="correo"
                  type="email"
                  className="form-control"
                  placeholder="usuario@tecnocontrol.com"
                  value={form.correo}
                  onChange={manejarCambio}
                  disabled={formularioBloqueado}
                />
              </div>

              <div className="mb-3">
                <label className="form-label">
                  Contraseña {editandoId && <span className="text-muted small">(opcional)</span>}
                </label>
                <input
                  name="password"
                  type="password"
                  className="form-control"
                  placeholder={editandoId ? 'Dejar vacío para mantener' : 'Mínimo 10 caracteres'}
                  value={form.password}
                  onChange={manejarCambio}
                  disabled={formularioBloqueado}
                />
              </div>

              <div className="mb-3">
                <label className="form-label">Rol y permisos</label>
                <select
                  name="rol"
                  className="form-select"
                  value={form.rol}
                  onChange={manejarCambio}
                  disabled={formularioBloqueado}
                >
                  {ROLES_DISPONIBLES.map((nombreRol) => (
                    <option key={nombreRol} value={nombreRol}>
                      {nombreRol}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mb-3">
                <label className="form-label">Estado de la cuenta</label>
                <select
                  name="estado"
                  className="form-select"
                  value={form.estado}
                  onChange={manejarCambio}
                  disabled={formularioBloqueado}
                >
                  <option value="ACTIVO">Activo</option>
                  <option value="INACTIVO">Inactivo</option>
                </select>
              </div>

              <div className="d-flex gap-2">
                <button className="btn btn-primary w-100" disabled={formularioBloqueado}>
                  {guardando ? 'Guardando...' : 'Guardar usuario'}
                </button>
                {editandoId && (
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={cancelarEdicion}
                    disabled={guardando}
                  >
                    Cancelar
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      </div>

      <div className="col-md-7">
        <div className="card shadow-sm">
          <div className="card-body p-4">
            <h2 className="h5 mb-3">Usuarios registrados ({usuarios.length})</h2>

            {cargando ? (
              <p className="text-muted small">Cargando...</p>
            ) : (
              <div className="table-responsive">
                <table className="table align-middle">
                  <thead>
                    <tr>
                      <th>Nombre</th>
                      <th>Correo</th>
                      <th>Rol</th>
                      <th>Estado</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {usuarios.map((u) => {
                      const id = u.id_usuario ?? u.id;
                      const nombre =
                        u.nombre_completo || `${u.nombres ?? ''} ${u.apellidos ?? ''}`.trim();
                      return (
                        <tr key={id}>
                          <td className="fw-semibold">{nombre}</td>
                          <td>{u.correo}</td>
                          <td>{u.nombre_rol || u.rol}</td>
                          <td>
                            <span
                              className={`badge ${
                                u.estado === 'ACTIVO' ? 'bg-success' : 'bg-secondary'
                              }`}
                            >
                              {u.estado === 'ACTIVO' ? 'Activo' : 'Inactivo'}
                            </span>
                          </td>
                          <td className="d-flex gap-1">
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => iniciarEdicion(u)}
                              disabled={!esAdmin}
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary"
                              onClick={() => toggleEstado(u)}
                              disabled={!esAdmin}
                            >
                              {u.estado === 'ACTIVO' ? 'Desactivar' : 'Activar'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
