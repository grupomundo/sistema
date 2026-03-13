import { Link, useNavigate } from 'react-router-dom';
import { FiShoppingCart, FiMapPin, FiUser, FiLogOut, FiDollarSign, FiRefreshCw, FiMenu, FiX } from 'react-icons/fi';
import { ROUTES } from '../../utils/constants';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useDollarBlue } from '../../contexts/DollarBlueContext.jsx';
import './Navbar.css';

export default function Navbar({ onMenuToggle, isMobileMenuOpen }) {
  const { user, sucursalNombre, logoPath, logout } = useAuth();
  const {
    usdBlue,
    usdBlueBase,
    usdBlueMargin,
    usdBlueUpdatedAt,
    usdBlueLoading,
    usdBlueError,
    refreshUsdBlue
  } = useDollarBlue();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate(ROUTES.LOGIN);
  };

  const handleRefreshUsd = () => {
    if (!usdBlueLoading) {
      refreshUsdBlue();
    }
  };

  const formatARS = value => {
    if (!Number.isFinite(value)) return '--';
    return value.toLocaleString('es-AR', {
      style: 'currency',
      currency: 'ARS',
      minimumFractionDigits: 2
    });
  };

  const formatUpdatedAt = isoDate => {
    if (!isoDate) return 'Sin actualizar';
    const parsed = new Date(isoDate);
    if (Number.isNaN(parsed.getTime())) return 'Sin actualizar';
    return parsed.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <nav className="navbar">
      <div className="navbar-left">
        <button 
          className="navbar-menu-toggle"
          onClick={onMenuToggle}
          aria-label="Toggle menu"
        >
          {isMobileMenuOpen ? <FiX /> : <FiMenu />}
        </button>
        <Link to={ROUTES.PANEL} className="navbar-brand">
          {logoPath ? (
            <img src={logoPath} alt={`Logo ${sucursalNombre}`} className="navbar-logo" />
          ) : (
            <FiShoppingCart className="navbar-icon" />
          )}
          <div className="navbar-brand-text">
            <span className="navbar-title">{sucursalNombre || 'Sistema Stock'}</span>
            <span className="navbar-subtitle">Sistema de Gestión</span>
          </div>
        </Link>
      </div>
      <div className="navbar-right">
        <div className="navbar-sucursal">
          <FiMapPin className="sucursal-icon" />
          <div className="sucursal-text">
            <span className="sucursal-label">Sucursal</span>
            <strong>{sucursalNombre}</strong>
          </div>
        </div>
        <div className="navbar-cotizacion">
          <div className="cotizacion-header">
            <FiDollarSign className="cotizacion-icon" />
            <span>USD Blue</span>
            <button
              className="cotizacion-refresh"
              onClick={handleRefreshUsd}
              aria-label="Actualizar cotización"
              disabled={usdBlueLoading}
            >
              <FiRefreshCw className={`cotizacion-refresh-icon ${usdBlueLoading ? 'is-spinning' : ''}`} />
            </button>
          </div>
          <div className="cotizacion-value">{usdBlueError ? '--' : formatARS(usdBlue)}</div>
          <div className={`cotizacion-meta ${usdBlueError ? 'cotizacion-error' : ''}`}>
            {usdBlueError
              ? usdBlueError
              : `Base ${formatARS(usdBlueBase)} + ${formatARS(usdBlueMargin)} · ${formatUpdatedAt(
                  usdBlueUpdatedAt
                )}`}
          </div>
        </div>
        <div className="navbar-user">
          <FiUser className="user-icon" />
          <div>
            <span className="user-name">{user?.nombre || user?.email}</span>
            {user?.rol && <span className="user-role">{user.rol}</span>}
          </div>
        </div>
        <button className="navbar-logout" onClick={handleLogout}>
          <FiLogOut />
          Salir
        </button>
      </div>
    </nav>
  );
}
