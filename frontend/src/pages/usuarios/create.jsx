import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import usuariosService from '../../services/usuariosService.js';
import { sucursalService } from '../../services/sucursalService.js';
import { ROUTES } from '../../utils/constants.js';
import { useAuth } from '../../contexts/AuthContext.jsx';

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

export default function UsuariosCreatePage() {
  const { user } = useAuth();
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [sucursales, setSucursales] = useState([]);
  const [loadingSucursales, setLoadingSucursales] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  
  // Obtener roles permitidos según el rol del usuario actual
  const rolesPermitidos = getRolesPermitidos(user?.rol);

  useEffect(() => {
    const loadSucursales = async () => {
      setLoadingSucursales(true);
      try {
        const data = await sucursalService.getAll();
        setSucursales(data);
      } catch (error) {
        window.alert(error.message);
      } finally {
        setLoadingSucursales(false);
      }
    };
    loadSucursales();
  }, []);

  const validate = () => {
    const nextErrors = {};
    if (!form.nombre.trim()) nextErrors.nombre = 'El nombre es obligatorio';
    if (!form.username.trim()) nextErrors.username = 'El usuario es obligatorio';
    if (!form.email.trim()) {
      nextErrors.email = 'El email es obligatorio';
    } else if (!/^\S+@\S+\.\S+$/.test(form.email)) {
      nextErrors.email = 'Email inválido';
    }
    if (!form.password.trim()) {
      nextErrors.password = 'La contraseña es obligatoria';
    } else if (form.password.length < 6) {
      nextErrors.password = 'Debe tener al menos 6 caracteres';
    }
    if (!form.id_sucursal) nextErrors.id_sucursal = 'Seleccioná una sucursal';
    if (!form.rol) nextErrors.rol = 'Seleccioná un rol';
    return nextErrors;
  };

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const validation = validate();
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    setSubmitting(true);
    try {
      const payload = {
        nombre: form.nombre.trim(),
        username: form.username.trim(),
        email: form.email.trim(),
        password: form.password.trim(),
        rol: form.rol,
        id_sucursal: Number(form.id_sucursal),
        activo: Boolean(form.activo),
      };
      await usuariosService.create(payload);
      window.alert('Usuario creado correctamente');
      navigate(ROUTES.USUARIOS);
    } catch (error) {
      window.alert(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingSucursales) {
    return <div className="loader">Cargando sucursales...</div>;
  }

  return (
    <section className="crud-page">
      <header className="crud-header">
        <div>
          <h1>Nuevo usuario</h1>
          <p>Completá el formulario para crear un usuario con acceso al sistema.</p>
        </div>
      </header>

      <form className="crud-form" onSubmit={handleSubmit}>
        <div className="form-row">
          <label>
            Nombre
            <input
              type="text"
              name="nombre"
              value={form.nombre}
              onChange={handleChange}
              required
            />
            {errors.nombre && <span className="error-message">{errors.nombre}</span>}
          </label>
          <label>
            Usuario
            <input
              type="text"
              name="username"
              value={form.username}
              onChange={handleChange}
              required
            />
            {errors.username && <span className="error-message">{errors.username}</span>}
          </label>
        </div>

        <div className="form-row">
          <label>
            Email
            <input type="email" name="email" value={form.email} onChange={handleChange} required />
            {errors.email && <span className="error-message">{errors.email}</span>}
          </label>
          <label>
            Contraseña
            <input
              type="password"
              name="password"
              value={form.password}
              onChange={handleChange}
              required
            />
            {errors.password && <span className="error-message">{errors.password}</span>}
          </label>
        </div>

        <div className="form-row">
          <label>
            Rol
            <select name="rol" value={form.rol} onChange={handleChange} required>
              <option value="">Seleccioná una opción</option>
              {rolesPermitidos.map((rol) => (
                <option key={rol} value={rol}>
                  {rol}
                </option>
              ))}
            </select>
            {errors.rol && <span className="error-message">{errors.rol}</span>}
          </label>
          <label>
            Sucursal
            <select name="id_sucursal" value={form.id_sucursal} onChange={handleChange} required>
              <option value="">Seleccioná una sucursal</option>
              {sucursales.map((sucursal) => (
                <option key={sucursal.id_sucursal} value={sucursal.id_sucursal}>
                  {sucursal.nombre}
                </option>
              ))}
            </select>
            {errors.id_sucursal && <span className="error-message">{errors.id_sucursal}</span>}
          </label>
        </div>

        <label className="checkbox-field">
          <input
            type="checkbox"
            name="activo"
            checked={form.activo}
            onChange={handleChange}
          />
          Activo
        </label>

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Guardando...' : 'Crear usuario'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => navigate(ROUTES.USUARIOS)}>
            Cancelar
          </button>
        </div>
      </form>
    </section>
  );
}

