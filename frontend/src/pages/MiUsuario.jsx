import { useEffect, useState } from 'react';
import { FiUser, FiMail, FiLock, FiMapPin, FiSave, FiRefreshCw } from 'react-icons/fi';
import { useAuth } from '../contexts/AuthContext.jsx';
import authService from '../services/authService.js';
import sucursalService from '../services/sucursalService.js';

const initialForm = {
  nombre: '',
  username: '',
  email: '',
  password: '',
};

const styles = {
  page: {
    maxWidth: '640px',
    margin: '0 auto',
    padding: '2rem 1rem',
  },
  profileHeader: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '0.75rem',
    marginBottom: '2rem',
  },
  avatar: {
    width: '72px',
    height: '72px',
    borderRadius: '50%',
    background: 'var(--color-primary, #3b82f6)',
    color: '#fff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '1.5rem',
    fontWeight: '700',
    letterSpacing: '1px',
    flexShrink: 0,
  },
  headerInfo: {
    textAlign: 'center',
  },
  headerName: {
    fontSize: '1.25rem',
    fontWeight: '600',
    margin: 0,
    color: 'var(--color-text, #1f2937)',
  },
  headerRole: {
    fontSize: '0.8rem',
    color: 'var(--color-text-secondary, #6b7280)',
    marginTop: '2px',
    textTransform: 'capitalize',
  },
  card: {
    background: 'var(--color-surface, #fff)',
    borderRadius: '12px',
    border: '1px solid var(--color-border, #e5e7eb)',
    padding: '1.5rem',
    marginBottom: '1rem',
  },
  cardTitle: {
    fontSize: '0.85rem',
    fontWeight: '600',
    color: 'var(--color-text-secondary, #6b7280)',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    marginBottom: '1rem',
    paddingBottom: '0.5rem',
    borderBottom: '1px solid var(--color-border, #e5e7eb)',
  },
  fieldGroup: {
    marginBottom: '1rem',
  },
  label: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
    fontSize: '0.8rem',
    fontWeight: '500',
    color: 'var(--color-text-secondary, #6b7280)',
    marginBottom: '0.35rem',
  },
  labelIcon: {
    width: '14px',
    height: '14px',
    opacity: 0.6,
  },
  input: {
    width: '100%',
    padding: '0.625rem 0.75rem',
    borderRadius: '8px',
    border: '1px solid var(--color-border, #d1d5db)',
    fontSize: '0.9rem',
    color: 'var(--color-text, #1f2937)',
    background: 'var(--color-bg, #fff)',
    outline: 'none',
    transition: 'border-color 0.15s',
    boxSizing: 'border-box',
  },
  row: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '1rem',
  },
  error: {
    fontSize: '0.75rem',
    color: '#dc2626',
    marginTop: '0.25rem',
  },
  btnPrimary: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    padding: '0.625rem 1.5rem',
    borderRadius: '8px',
    border: 'none',
    background: 'var(--color-primary, #3b82f6)',
    color: '#fff',
    fontSize: '0.875rem',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'opacity 0.15s',
  },
  btnSecondary: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    padding: '0.625rem 1.25rem',
    borderRadius: '8px',
    border: '1px solid var(--color-border, #d1d5db)',
    background: 'var(--color-surface, #fff)',
    color: 'var(--color-text, #374151)',
    fontSize: '0.875rem',
    fontWeight: '500',
    cursor: 'pointer',
    transition: 'background 0.15s',
  },
  actions: {
    display: 'flex',
    justifyContent: 'flex-end',
    marginTop: '0.5rem',
  },
  sucursalActual: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '1rem',
    flexWrap: 'wrap',
  },
  sucursalBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
    padding: '0.4rem 0.75rem',
    borderRadius: '6px',
    background: 'var(--color-primary-light, #eff6ff)',
    color: 'var(--color-primary, #3b82f6)',
    fontWeight: '600',
    fontSize: '0.85rem',
  },
  selectRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    flex: 1,
    minWidth: 0,
  },
  select: {
    flex: 1,
    padding: '0.5rem 0.75rem',
    borderRadius: '8px',
    border: '1px solid var(--color-border, #d1d5db)',
    fontSize: '0.875rem',
    color: 'var(--color-text, #1f2937)',
    background: 'var(--color-bg, #fff)',
    outline: 'none',
    minWidth: 0,
  },
};

export default function MiUsuario() {
  const { user, sucursalId, sucursalNombre, cambiarSucursal, mantenerSesionActiva } = useAuth();
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [sucursales, setSucursales] = useState([]);
  const [selectedSucursal, setSelectedSucursal] = useState('');

  useEffect(() => {
    const loadProfile = async () => {
      setLoading(true);
      try {
        const perfil = await authService.getProfile();
        setForm({
          nombre: perfil?.nombre ?? '',
          username: perfil?.username ?? '',
          email: perfil?.email ?? '',
          password: '',
        });
      } catch (error) {
        if (user) {
          setForm({
            nombre: user?.nombre ?? '',
            username: user?.username ?? '',
            email: user?.email ?? '',
            password: '',
          });
        }
      } finally {
        setLoading(false);
      }
    };
    loadProfile();
  }, [user]);

  useEffect(() => {
    sucursalService.getAll()
      .then(data => setSucursales(Array.isArray(data) ? data : []))
      .catch(() => setSucursales([]));
  }, []);

  useEffect(() => {
    setSelectedSucursal(sucursalId ? String(sucursalId) : '');
  }, [sucursalId]);

  const validate = () => {
    const nextErrors = {};
    if (!form.nombre.trim()) nextErrors.nombre = 'El nombre es obligatorio';
    if (!form.username.trim()) nextErrors.username = 'El usuario es obligatorio';
    if (!form.email.trim()) {
      nextErrors.email = 'El email es obligatorio';
    } else if (!/^\S+@\S+\.\S+$/.test(form.email)) {
      nextErrors.email = 'Email inválido';
    }
    if (form.password && form.password.length < 6) {
      nextErrors.password = 'La contraseña debe tener al menos 6 caracteres';
    }
    return nextErrors;
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const validation = validate();
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    const payload = {
      nombre: form.nombre.trim(),
      username: form.username.trim(),
      email: form.email.trim(),
    };

    if (form.password && form.password.trim()) {
      payload.password = form.password.trim();
    }

    setSubmitting(true);
    try {
      const updated = await authService.updateProfile(payload);
      setForm({
        nombre: updated?.nombre ?? form.nombre,
        username: updated?.username ?? form.username,
        email: updated?.email ?? form.email,
        password: '',
      });
      await mantenerSesionActiva();
      window.alert('Datos actualizados');
    } catch (error) {
      window.alert(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCambiarSucursal = () => {
    const id = Number(selectedSucursal);
    if (!id || id === sucursalId) return;
    const sucData = sucursales.find(s => (s.id_sucursal || s.id) === id);
    cambiarSucursal(id, sucData ?? null);
  };

  const getInitials = (nombre) => {
    if (!nombre) return '?';
    return nombre
      .split(' ')
      .map(w => w[0])
      .filter(Boolean)
      .slice(0, 2)
      .join('')
      .toUpperCase();
  };

  if (loading) {
    return <div className="loader">Cargando perfil...</div>;
  }

  return (
    <div style={styles.page}>
      {/* Header de perfil */}
      <div style={styles.profileHeader}>
        <div style={styles.avatar}>
          {getInitials(form.nombre || user?.nombre)}
        </div>
        <div style={styles.headerInfo}>
          <h1 style={styles.headerName}>{form.nombre || user?.nombre || 'Mi usuario'}</h1>
          <p style={styles.headerRole}>{user?.rol || 'Vendedor'}</p>
        </div>
      </div>

      {/* Sucursal */}
      <div style={styles.card}>
        <h3 style={styles.cardTitle}>Sucursal</h3>
        <div style={styles.sucursalActual}>
          <div style={styles.sucursalBadge}>
            <FiMapPin style={{ width: '14px', height: '14px' }} />
            {sucursalNombre || 'Sin sucursal'}
          </div>
          <div style={styles.selectRow}>
            <select
              style={styles.select}
              value={selectedSucursal}
              onChange={(e) => setSelectedSucursal(e.target.value)}
            >
              {sucursales.map((s) => (
                <option key={s.id_sucursal || s.id} value={s.id_sucursal || s.id}>
                  {s.nombre}
                </option>
              ))}
            </select>
            <button
              type="button"
              style={styles.btnSecondary}
              onClick={handleCambiarSucursal}
              disabled={!selectedSucursal || Number(selectedSucursal) === sucursalId}
            >
              <FiRefreshCw style={{ width: '14px', height: '14px' }} />
              Cambiar
            </button>
          </div>
        </div>
      </div>

      {/* Formulario de datos */}
      <form onSubmit={handleSubmit}>
        <div style={styles.card}>
          <h3 style={styles.cardTitle}>Datos personales</h3>

          <div style={styles.row}>
            <div style={styles.fieldGroup}>
              <label style={styles.label}>
                <FiUser style={styles.labelIcon} />
                Nombre
              </label>
              <input
                style={styles.input}
                type="text"
                name="nombre"
                value={form.nombre}
                onChange={handleChange}
                required
              />
              {errors.nombre && <p style={styles.error}>{errors.nombre}</p>}
            </div>
            <div style={styles.fieldGroup}>
              <label style={styles.label}>
                <FiUser style={styles.labelIcon} />
                Usuario
              </label>
              <input
                style={styles.input}
                type="text"
                name="username"
                value={form.username}
                onChange={handleChange}
                required
              />
              {errors.username && <p style={styles.error}>{errors.username}</p>}
            </div>
          </div>

          <div style={styles.fieldGroup}>
            <label style={styles.label}>
              <FiMail style={styles.labelIcon} />
              Email
            </label>
            <input
              style={styles.input}
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              required
            />
            {errors.email && <p style={styles.error}>{errors.email}</p>}
          </div>
        </div>

        <div style={styles.card}>
          <h3 style={styles.cardTitle}>Seguridad</h3>
          <div style={styles.fieldGroup}>
            <label style={styles.label}>
              <FiLock style={styles.labelIcon} />
              Contraseña
            </label>
            <input
              style={styles.input}
              type="password"
              name="password"
              value={form.password}
              onChange={handleChange}
              placeholder="Dejar en blanco para no cambiar"
            />
            {errors.password && <p style={styles.error}>{errors.password}</p>}
          </div>
        </div>

        <div style={styles.actions}>
          <button type="submit" style={styles.btnPrimary} disabled={submitting}>
            <FiSave style={{ width: '16px', height: '16px' }} />
            {submitting ? 'Guardando...' : 'Guardar cambios'}
          </button>
        </div>
      </form>
    </div>
  );
}
