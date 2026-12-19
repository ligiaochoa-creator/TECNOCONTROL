import { useState } from 'react';

function Usuarios({ rolActual = 'Administrador' }) {
  const esAdmin = rolActual === 'Administrador';

  const [usuarios, setUsuarios] = useState([
    {
      id: 1,
      nombre: 'Laura Mendoza',
      correo: 'admin@tecnocontrol.com',
      rol: 'Administrador',
      estado: 'Activo',
    },
    {
      id: 2,
      nombre: 'Diego Rojas',
      correo: 'taller@tecnocontrol.com',
      rol: 'Empleado',
      estado: 'Activo',
    },
  ]);

  const [editandoId, setEditandoId] = useState(null);
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [rol, setRol] = useState('Empleado');
  const [estado, setEstado] = useState('Activo');
  const [aviso, setAviso] = useState('');

  function limpiarFormulario() {
    setEditandoId(null);
    setNombre('');
    setCorreo('');
    setRol('Empleado');
    setEstado('Activo');
  }

  function guardarUsuario(evento) {
    evento.preventDefault();

    if (!esAdmin) {
      setAviso('Solo el rol Administrador puede crear o modificar cuentas y permisos.');
      return;
    }

    if (!nombre.trim() || !correo.trim()) {
      setAviso('Completa el nombre y el correo electrónico.');
      return;
    }

    setAviso('');

    if (editandoId !== null) {
      setUsuarios(
        usuarios.map((u) =>
          u.id === editandoId
            ? {
                ...u,
                nombre: nombre.trim(),
                correo: correo.trim().toLowerCase(),
                rol,
                estado,
              }
            : u
        )
      );
      limpiarFormulario();
      return;
    }

    const nuevoUsuario = {
      id: Date.now(),
      nombre: nombre.trim(),
      correo: correo.trim().toLowerCase(),
      rol,
      estado,
    };

    setUsuarios([nuevoUsuario, ...usuarios]);
    limpiarFormulario();
  }

  function iniciarEdicion(usuario) {
    if (!esAdmin) {
      setAviso('Solo el rol Administrador puede editar usuarios o asignar roles.');
      return;
    }
    setAviso('');
    setEditandoId(usuario.id);
    setNombre(usuario.nombre);
    setCorreo(usuario.correo);
    setRol(usuario.rol);
    setEstado(usuario.estado);
  }

  function alternarEstado(id) {
    if (!esAdmin) {
      setAviso('Solo el rol Administrador puede cambiar el estado de las cuentas.');
      return;
    }
    setAviso('');
    setUsuarios(
      usuarios.map((u) =>
        u.id === id
          ? { ...u, estado: u.estado === 'Activo' ? 'Inactivo' : 'Activo' }
          : u
      )
    );
  }

  return (
    <div>
      {!esAdmin && (
        <div className="alert alert-warning mb-4" role="alert">
          Sesión en modo <strong>{rolActual}</strong>: tienes consulta de usuarios, pero solo el{' '}
          <strong>Administrador</strong> puede crear cuentas, asignar roles o cambiar estados.
        </div>
      )}

      {aviso && (
        <div className="alert alert-danger py-2 mb-4" role="alert">
          {aviso}
        </div>
      )}

      <div className="row g-4">
        <div className="col-lg-4">
          <div className="card shadow-sm">
            <div className="card-body">
              <h2 className="h5 mb-3">
                {editandoId !== null ? 'Editar usuario' : 'Nuevo usuario'}
              </h2>

              <form onSubmit={guardarUsuario}>
                <div className="mb-3">
                  <label htmlFor="usrNombre" className="form-label">
                    Nombre completo
                  </label>
                  <input
                    id="usrNombre"
                    type="text"
                    className="form-control"
                    placeholder="Ej. Andrés Castro"
                    value={nombre}
                    disabled={!esAdmin}
                    onChange={(e) => setNombre(e.target.value)}
                  />
                </div>

                <div className="mb-3">
                  <label htmlFor="usrCorreo" className="form-label">
                    Correo electrónico
                  </label>
                  <input
                    id="usrCorreo"
                    type="email"
                    className="form-control"
                    placeholder="usuario@tecnocontrol.com"
                    value={correo}
                    disabled={!esAdmin}
                    onChange={(e) => setCorreo(e.target.value)}
                  />
                </div>

                <div className="mb-3">
                  <label htmlFor="usrRol" className="form-label">
                    Rol y permisos
                  </label>
                  <select
                    id="usrRol"
                    className="form-select"
                    value={rol}
                    disabled={!esAdmin}
                    onChange={(e) => setRol(e.target.value)}
                  >
                    <option value="Empleado">Empleado</option>
                    <option value="Administrador">Administrador</option>
                  </select>
                </div>

                <div className="mb-3">
                  <label htmlFor="usrEstado" className="form-label">
                    Estado de la cuenta
                  </label>
                  <select
                    id="usrEstado"
                    className="form-select"
                    value={estado}
                    disabled={!esAdmin}
                    onChange={(e) => setEstado(e.target.value)}
                  >
                    <option value="Activo">Activo</option>
                    <option value="Inactivo">Inactivo</option>
                  </select>
                </div>

                <div className="d-flex gap-2">
                  <button
                    type="submit"
                    className="btn btn-primary w-100"
                    disabled={!esAdmin}
                  >
                    {editandoId !== null ? 'Guardar cambios' : 'Guardar usuario'}
                  </button>
                  {editandoId !== null && esAdmin && (
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={limpiarFormulario}
                    >
                      Cancelar
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>
        </div>

        <div className="col-lg-8">
          <div className="card shadow-sm">
            <div className="card-body">
              <h2 className="h5 mb-3">Usuarios registrados ({usuarios.length})</h2>

              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Nombre</th>
                      <th>Correo</th>
                      <th>Rol</th>
                      <th>Estado</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {usuarios.map((u) => (
                      <tr key={u.id}>
                        <td className="fw-semibold">{u.nombre}</td>
                        <td>{u.correo}</td>
                        <td>{u.rol}</td>
                        <td>
                          <span
                            className={`badge ${
                              u.estado === 'Activo' ? 'bg-success' : 'bg-secondary'
                            }`}
                          >
                            {u.estado}
                          </span>
                        </td>
                        <td>
                          <div className="d-flex flex-wrap gap-1">
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary"
                              disabled={!esAdmin}
                              onClick={() => iniciarEdicion(u)}
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-dark"
                              disabled={!esAdmin}
                              onClick={() => alternarEstado(u.id)}
                            >
                              {u.estado === 'Activo' ? 'Desactivar' : 'Activar'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Usuarios;