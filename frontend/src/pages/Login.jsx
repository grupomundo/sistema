import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { FiMail, FiLock, FiLogIn, FiEye, FiEyeOff } from 'react-icons/fi';
import { useAuth } from '../contexts/AuthContext.jsx';
import { ROUTES } from '../utils/constants.js';
import './Login.css';

export default function Login() {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [formData, setFormData] = useState({ identifier: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isAuthenticated) {
      const nextPath = location.state?.from?.pathname || ROUTES.PANEL;
      navigate(nextPath, { replace: true });
    }
  }, [isAuthenticated, location, navigate]);

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!formData.identifier || !formData.password) {
      setError('Ingresá tu usuario/email y contraseña');
      return;
    }
    try {
      setSubmitting(true);
      setError('');
      await login(formData.identifier.trim(), formData.password);
      const nextPath = location.state?.from?.pathname || ROUTES.PANEL;
      navigate(nextPath, { replace: true });
    } catch (err) {
      setError(err.message || 'No se pudo iniciar sesión');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-header">
          <FiLogIn className="login-icon" />
          <h1>Sistema de Stock</h1>
          <p>Ingresá con tu usuario corporativo</p>
        </div>

        <form className="login-form" onSubmit={handleSubmit}>
          <label className="login-label" htmlFor="identifier">
            Usuario o email
          </label>
          <div className="login-input">
            <FiMail />
            <input
              id="identifier"
              type="text"
              placeholder="usuario o usuario@empresa.com"
              value={formData.identifier}
              onChange={(e) => handleChange('identifier', e.target.value)}
              disabled={submitting}
              autoComplete="username"
            />
          </div>

          <label className="login-label" htmlFor="password">
            Contraseña
          </label>
          <div className="login-input">
            <FiLock />
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="••••••••"
              value={formData.password}
              onChange={(e) => handleChange('password', e.target.value)}
              disabled={submitting}
              autoComplete="current-password"
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              aria-pressed={showPassword}
            >
              {showPassword ? <FiEyeOff /> : <FiEye />}
            </button>
          </div>

          {error && <div className="login-error">❌ {error}</div>}

          <button className="login-button" type="submit" disabled={submitting}>
            {submitting ? 'Ingresando...' : 'Ingresar'}
          </button>
        </form>
      </div>
    </div>
  );
}
