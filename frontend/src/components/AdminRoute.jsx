import { useEffect, useRef } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.jsx';
import { ROUTES } from '../utils/constants.js';

export default function AdminRoute() {
  const { user, initializing } = useAuth();
  const location = useLocation();
  const hasAlertedRef = useRef(false);
  const isAdmin = Boolean(user?.rol && ['admin', 'superadmin'].includes(user.rol));

  useEffect(() => {
    if (!initializing && !isAdmin && !hasAlertedRef.current) {
      window.alert('Solo los administradores pueden acceder a esta sección.');
      hasAlertedRef.current = true;
    }
    if (isAdmin) {
      hasAlertedRef.current = false;
    }
  }, [initializing, isAdmin]);

  if (initializing) {
    return <div className="loading">Verificando permisos...</div>;
  }

  if (!isAdmin) {
    return <Navigate to={ROUTES.PANEL} replace state={{ from: location }} />;
  }

  return <Outlet />;
}

