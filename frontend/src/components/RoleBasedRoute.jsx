import { useEffect, useRef } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.jsx';
import { ROUTES } from '../utils/constants.js';

/**
 * Componente que controla el acceso a rutas según el rol del usuario
 * @param {Object} props
 * @param {string[]} props.allowedRoles - Roles permitidos para acceder a esta ruta
 * @param {string} props.restrictedMessage - Mensaje a mostrar si el acceso es denegado
 */
export default function RoleBasedRoute({ allowedRoles = [], restrictedMessage = 'No tienes permisos para acceder a esta sección.' }) {
  const { user, initializing } = useAuth();
  const location = useLocation();
  const hasAlertedRef = useRef(false);
  const userRole = user?.rol;
  const hasAccess = userRole && allowedRoles.includes(userRole);

  useEffect(() => {
    if (!initializing && !hasAccess && !hasAlertedRef.current) {
      window.alert(restrictedMessage);
      hasAlertedRef.current = true;
    }
    if (hasAccess) {
      hasAlertedRef.current = false;
    }
  }, [initializing, hasAccess, restrictedMessage]);

  if (initializing) {
    return <div className="loading">Verificando permisos...</div>;
  }

  if (!hasAccess) {
    return <Navigate to={ROUTES.PANEL} replace state={{ from: location }} />;
  }

  return <Outlet />;
}
