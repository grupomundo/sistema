import { useEffect, useMemo, useState, useRef } from 'react';
import { FiUsers, FiPlus, FiRefreshCw, FiSearch, FiEdit2, FiTrash2, FiX } from 'react-icons/fi';
import usuariosService from '../../services/usuariosService.js';
import { sucursalService } from '../../services/sucursalService.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import './Usuarios.css';

// Todos los roles disponibles en el sistema
const TODOS_LOS_ROLES = ['admin', 'superadmin', 'vendedor'];

// Función para obtener los roles permitidos según el rol del usuario actual
const getRolesPermitidos = (userRole) => {
  if (userRole === 'superadmin') {
    // Superadmin puede asignar todos los roles
    return TODOS_LOS_ROLES;
  } else if (userRole === 'admin') {
    // Admin puede asignar admin y vendedor (no superadmin)
    return ['admin', 'vendedor'];
  } else {
    // Vendedor u otros roles solo pueden asignar vendedor
    return ['vendedor'];
  }
};

const initialForm = {
  nombre: '',
  username: '',
  email: '',
  password: '',
  rol: 'vendedor',
  id_sucursal: '',
  activo: true,
};

const normalizeText = (value = '') => {
  if (value === null || value === undefined) return '';
  return value
    .toString()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
};

export default function UsuariosListPage() {
  const { user } = useAuth();
  const [usuarios, setUsuarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const scrollRestoreRef = useRef({ pending: false, y: 0 });
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('todos');
  const [modalMode, setModalMode] = useState('create');
  const [formData, setFormData] = useState(initialForm);
  const [formErrors, setFormErrors] = useState({});
  const [formOpen, setFormOpen] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [sucursales, setSucursales] = useState([]);
  const [loadingSucursales, setLoadingSucursales] = useState(true);
  
  // Obtener roles permitidos según el rol del usuario actual
  const rolesPermitidos = getRolesPermitidos(user?.rol);

  const restoreScrollIfNeeded = () => {
    if (!scrollRestoreRef.current.pending) return;
    const { y } = scrollRestoreRef.current;
    scrollRestoreRef.current = { pending: false, y: 0 };
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.scrollTo({ top: y, left: 0, behavior: 'auto' });
      });
    });
  };

  const rememberScroll = () => {
    scrollRestoreRef.current = { pending: true, y: window.scrollY };
  };

  const loadUsuarios = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await usuariosService.getAll();
      setUsuarios(data);
    } catch (err) {
      setError(err.message || 'No pudimos cargar los usuarios.');
    } finally {
      setLoading(false);
      restoreScrollIfNeeded();
    }
  };

  const loadSucursales = async () => {
    try {
      setLoadingSucursales(true);
      const data = await sucursalService.getAll();
      setSucursales(data);
    } catch (err) {
      console.error('Error cargando sucursales', err);
    } finally {
      setLoadingSucursales(false);
    }
  };

  useEffect(() => {
    loadUsuarios();
    loadSucursales();
  }, []);

  const stats = useMemo(() => {
    const activos = usuarios.filter((usuario) => usuario.activo).length;
    return {
      total: usuarios.length,
      activos,
      inactivos: usuarios.length - activos,
    };
  }, [usuarios]);

  const filteredUsuarios = useMemo(() => {
    const term = normalizeText(search);
    return usuarios.filter((usuario) => {
      const matchesRole = roleFilter === 'todos' || usuario.rol === roleFilter;
      if (!matchesRole) return false;

      if (!term) return true;

      const hayCoincidencia =
        normalizeText(usuario.nombre).includes(term) ||
        normalizeText(usuario.username).includes(term) ||
        normalizeText(usuario.email).includes(term) ||
        normalizeText(usuario.rol).includes(term) ||
        normalizeText(usuario.sucursal?.nombre ?? '').includes(term);

      return hayCoincidencia;
    });
  }, [usuarios, search, roleFilter]);

  const closeFormModal = () => {
    if (processing) return;
    setFormOpen(false);
    setFormData(initialForm);
    setFormErrors({});
    setEditingId(null);
  };

  const openFormModal = (mode = 'create', usuario = null) => {
    setModalMode(mode);
    setFormErrors({});
    if (mode === 'edit' && usuario) {
      // Si el rol actual del usuario no está permitido, usar el primer rol permitido como default
      const rolUsuario = usuario.rol ?? 'vendedor';
      const rolValido = rolesPermitidos.includes(rolUsuario) ? rolUsuario : rolesPermitidos[0];
      
      setFormData({
        nombre: usuario.nombre ?? '',
        username: usuario.username ?? '',
        email: usuario.email ?? '',
        password: '',
        rol: rolValido,
        id_sucursal: usuario.id_sucursal ? String(usuario.id_sucursal) : '',
        activo: Boolean(usuario.activo),
      });
      setEditingId(usuario.id_usuario);
    } else {
      setFormData(initialForm);
      setEditingId(null);
    }
    setFormOpen(true);
  };

  const handleInputChange = (event) => {
    const { name, value, type, checked } = event.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const validateForm = () => {
    const nextErrors = {};
    if (!formData.nombre.trim()) nextErrors.nombre = 'El nombre es obligatorio';
    if (!formData.username.trim()) nextErrors.username = 'El usuario es obligatorio';
    if (!formData.email.trim()) {
      nextErrors.email = 'El email es obligatorio';
    } else if (!/^\S+@\S+\.\S+$/.test(formData.email)) {
      nextErrors.email = 'Email inválido';
    }

    if (modalMode === 'create') {
      if (!formData.password.trim()) {
        nextErrors.password = 'La contraseña es obligatoria';
      } else if (formData.password.trim().length < 6) {
        nextErrors.password = 'Debe tener al menos 6 caracteres';
      }
    } else if (formData.password.trim() && formData.password.trim().length < 6) {
      nextErrors.password = 'Debe tener al menos 6 caracteres';
    }

    if (!formData.id_sucursal) nextErrors.id_sucursal = 'Seleccioná una sucursal';
    if (!formData.rol) nextErrors.rol = 'Seleccioná un rol';
    return nextErrors;
  };

  const handleSubmitForm = async (event) => {
    event.preventDefault();
    const validation = validateForm();
    setFormErrors(validation);
    if (Object.keys(validation).length > 0) return;

    const payload = {
      nombre: formData.nombre.trim(),
      username: formData.username.trim(),
      email: formData.email.trim(),
      rol: formData.rol,
      id_sucursal: Number(formData.id_sucursal),
      activo: Boolean(formData.activo),
    };

    // En creación, password es obligatorio. En edición, solo si tiene contenido
    if (modalMode === 'create') {
      payload.password = formData.password.trim();
    } else if (formData.password && formData.password.trim()) {
      payload.password = formData.password.trim();
    }

    setProcessing(true);
    try {
      if (modalMode === 'create') {
        await usuariosService.create(payload);
        window.alert('Usuario creado correctamente');
      } else if (editingId) {
        rememberScroll();
        await usuariosService.update(editingId, payload);
        window.alert('Usuario actualizado correctamente');
      }
      await loadUsuarios();
      closeFormModal();
    } catch (err) {
      window.alert(err.message || 'Ocurrió un error al guardar');
    } finally {
      setProcessing(false);
    }
  };

  const openDeleteModal = (usuario) => {
    setDeleteTarget(usuario);
  };

  const closeDeleteModal = () => {
    if (deleteLoading) return;
    setDeleteTarget(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      rememberScroll();
      await usuariosService.remove(deleteTarget.id_usuario);
      window.alert('Usuario eliminado correctamente');
      await loadUsuarios();
      setDeleteTarget(null);
    } catch (err) {
      window.alert(err.message || 'No pudimos eliminar al usuario');
    } finally {
      setDeleteLoading(false);
    }
  };

  const getSucursalLabel = (usuario) => {
    if (usuario.sucursal?.nombre) return usuario.sucursal.nombre;
    if (usuario.id_sucursal) return `Sucursal #${usuario.id_sucursal}`;
    return 'Sin asignar';
  };

  const getInitials = (usuario) => {
    if (usuario.nombre) {
      return usuario.nombre
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join('');
    }
    return (usuario.username ?? '?').charAt(0).toUpperCase();
  };

  return (
    <section className="usuarios-page">
      <header className="usuarios-header">
        <div className="usuarios-header-info">
          <h1>
            <FiUsers />
            Gestión de usuarios
          </h1>
          <p>Mantené al día los accesos y roles del sistema.</p>
        </div>
        <div className="usuarios-header-actions">
          <button type="button" className="usuarios-btn usuarios-btn-ghost" onClick={loadUsuarios} disabled={loading}>
            <FiRefreshCw className={loading ? 'spinning' : ''} />
            Actualizar
          </button>
          <button type="button" className="usuarios-btn usuarios-btn-primary" onClick={() => openFormModal('create')}>
            <FiPlus />
            Nuevo usuario
          </button>
        </div>
      </header>

      <section className="usuarios-stats">
        <article className="usuarios-stat-card">
          <span>Total</span>
          <strong>{stats.total}</strong>
        </article>
        <article className="usuarios-stat-card success">
          <span>Activos</span>
          <strong>{stats.activos}</strong>
        </article>
        <article className="usuarios-stat-card warning">
          <span>Inactivos</span>
          <strong>{stats.inactivos}</strong>
        </article>
      </section>

      <div className="usuarios-toolbar">
        <div className="usuarios-search">
          <FiSearch className="usuarios-search-icon" />
          <input
            type="text"
            placeholder="Buscar por nombre, usuario, email o sucursal"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <div className="usuarios-filter">
          <label htmlFor="roleFilter">Rol</label>
          <select id="roleFilter" value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}>
            <option value="todos">Todos los roles</option>
            {TODOS_LOS_ROLES.map((rol) => (
              <option key={rol} value={rol}>
                {rol}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && !loading && <div className="usuarios-error-card">⚠️ {error}</div>}

      {loading ? (
        <div className="usuarios-loader-card">Cargando usuarios...</div>
      ) : filteredUsuarios.length === 0 ? (
        <div className="usuarios-empty-state">
          <p>No encontramos usuarios para los filtros seleccionados.</p>
          <button type="button" className="usuarios-btn usuarios-btn-ghost" onClick={() => setSearch('')}>
            Limpiar búsqueda
          </button>
        </div>
      ) : (
        <div className="usuarios-table-wrapper">
          <table className="usuarios-table">
            <thead>
              <tr>
                <th>Colaborador</th>
                <th>Contacto</th>
                <th>Rol</th>
                <th>Sucursal</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsuarios.map((usuario) => {
                const roleLabel = usuario.rol || 'sin rol';
                const roleClass = usuario.rol ? `role-${usuario.rol}` : 'role-default';
                return (
                  <tr key={usuario.id_usuario}>
                  <td>
                    <div className="usuario-identidad">
                      <span className="usuario-avatar">{getInitials(usuario)}</span>
                      <div>
                        <p className="usuario-nombre">{usuario.nombre || 'Sin nombre'}</p>
                        <span className="usuario-username">@{usuario.username}</span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="usuario-contacto">
                      <span>{usuario.email || '—'}</span>
                    </div>
                  </td>
                  <td>
                    <span className={`usuarios-role-pill ${roleClass}`}>{roleLabel}</span>
                  </td>
                  <td>{getSucursalLabel(usuario)}</td>
                  <td>
                    <div className="usuarios-status">
                      <span className={`status-dot ${usuario.activo ? 'success' : 'danger'}`} />
                      {usuario.activo ? 'Activo' : 'Inactivo'}
                    </div>
                  </td>
                  <td className="usuarios-actions">
                    <button
                      type="button"
                      className="usuarios-action-btn"
                      onClick={() => openFormModal('edit', usuario)}
                    >
                      <FiEdit2 />
                    </button>
                    <button
                      type="button"
                      className="usuarios-action-btn danger"
                      onClick={() => openDeleteModal(usuario)}
                    >
                      <FiTrash2 />
                    </button>
                  </td>
                </tr>
              );
            })}
            </tbody>
          </table>
        </div>
      )}

      {formOpen && (
        <div className="usuarios-modal-overlay" role="dialog" aria-modal="true">
          <div className="usuarios-modal" onClick={(event) => event.stopPropagation()}>
            <header className="usuarios-modal-header">
              <div>
                <h2>{modalMode === 'create' ? 'Agregar usuario' : 'Editar usuario'}</h2>
                <p>
                  {modalMode === 'create'
                    ? 'Ingresá los datos para crear un nuevo acceso.'
                    : 'Actualizá los datos del usuario seleccionado.'}
                </p>
              </div>
              <button type="button" className="usuarios-modal-close" onClick={closeFormModal} aria-label="Cerrar modal">
                <FiX />
              </button>
            </header>

            <form className="usuarios-form" onSubmit={handleSubmitForm}>
              <div className="usuarios-form-grid">
                <label>
                  Nombre
                  <input type="text" name="nombre" value={formData.nombre} onChange={handleInputChange} />
                  {formErrors.nombre && <span className="usuarios-field-error">{formErrors.nombre}</span>}
                </label>
                <label>
                  Usuario
                  <input type="text" name="username" value={formData.username} onChange={handleInputChange} />
                  {formErrors.username && <span className="usuarios-field-error">{formErrors.username}</span>}
                </label>
                <label>
                  Email
                  <input type="email" name="email" value={formData.email} onChange={handleInputChange} />
                  {formErrors.email && <span className="usuarios-field-error">{formErrors.email}</span>}
                </label>
                <label>
                  Contraseña {modalMode === 'edit' && <span className="usuarios-optional">(opcional)</span>}
                  <input
                    type="password"
                    name="password"
                    value={formData.password}
                    onChange={handleInputChange}
                    placeholder={modalMode === 'edit' ? 'Dejar en blanco para no cambiar' : ''}
                  />
                  {formErrors.password && <span className="usuarios-field-error">{formErrors.password}</span>}
                </label>
                <label>
                  Rol
                  <select name="rol" value={formData.rol} onChange={handleInputChange}>
                    <option value="">Seleccioná un rol</option>
                    {rolesPermitidos.map((rol) => (
                      <option key={rol} value={rol}>
                        {rol}
                      </option>
                    ))}
                  </select>
                  {formErrors.rol && <span className="usuarios-field-error">{formErrors.rol}</span>}
                </label>
                <label>
                  Sucursal
                  <select
                    name="id_sucursal"
                    value={formData.id_sucursal}
                    onChange={handleInputChange}
                    disabled={loadingSucursales}
                  >
                    <option value="">{loadingSucursales ? 'Cargando sucursales...' : 'Seleccioná una sucursal'}</option>
                    {sucursales.map((sucursal) => (
                      <option key={sucursal.id_sucursal} value={sucursal.id_sucursal}>
                        {sucursal.nombre}
                      </option>
                    ))}
                  </select>
                  {formErrors.id_sucursal && <span className="usuarios-field-error">{formErrors.id_sucursal}</span>}
                </label>
              </div>

              <label className="usuarios-checkbox">
                <input type="checkbox" name="activo" checked={formData.activo} onChange={handleInputChange} />
                Usuario activo
              </label>

              <div className="usuarios-modal-footer">
                <button type="button" className="usuarios-btn usuarios-btn-ghost" onClick={closeFormModal}>
                  Cancelar
                </button>
                <button type="submit" className="usuarios-btn usuarios-btn-primary" disabled={processing}>
                  {processing
                    ? 'Guardando...'
                    : modalMode === 'create'
                      ? 'Crear usuario'
                      : 'Guardar cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="usuarios-modal-overlay" role="dialog" aria-modal="true">
          <div className="usuarios-modal usuarios-modal-sm" onClick={(event) => event.stopPropagation()}>
            <header className="usuarios-modal-header">
              <div>
                <h2>Eliminar usuario</h2>
                <p>Esta acción no se puede deshacer.</p>
              </div>
              <button type="button" className="usuarios-modal-close" onClick={closeDeleteModal} aria-label="Cerrar modal">
                <FiX />
              </button>
            </header>

            <div className="usuarios-modal-body">
              <p>
                ¿Confirmás eliminar a <strong>{deleteTarget.nombre || deleteTarget.username}</strong>?
              </p>
            </div>

            <div className="usuarios-modal-footer">
              <button type="button" className="usuarios-btn usuarios-btn-ghost" onClick={closeDeleteModal}>
                Cancelar
              </button>
              <button
                type="button"
                className="usuarios-btn usuarios-btn-danger"
                onClick={handleConfirmDelete}
                disabled={deleteLoading}
              >
                {deleteLoading ? 'Eliminando...' : 'Eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

