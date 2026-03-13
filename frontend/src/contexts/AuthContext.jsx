import { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import api from '../services/api';
import { buildLogoUrl } from '../utils/media.js';

const AuthContext = createContext();

const STORAGE_KEYS = {
  TOKEN: 'token',
  USER: 'usuario',
  SUCURSAL_ID: 'id_sucursal',
  SUCURSAL_DATA: 'sucursal',
};

const SUCURSALES_THEME = {
  1: { id: 1, nombre: 'Mundo Cel', themeClass: 'theme-mundocel', logoPath: '/logos/1.png' },
  2: { id: 2, nombre: 'iGO', themeClass: 'theme-igo', logoPath: '/logos/2.png' },
};

const getSucursalConfig = (id) =>
  SUCURSALES_THEME[id] ?? { id: id ?? 1, nombre: 'Mundo Cel', themeClass: 'theme-mundocel' };

const safeParse = (value) => {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [sucursalId, setSucursalId] = useState(null);
  const [sucursal, setSucursal] = useState(null);
  const [initializing, setInitializing] = useState(true);

  const clearSession = useCallback(() => {
    localStorage.removeItem(STORAGE_KEYS.TOKEN);
    localStorage.removeItem(STORAGE_KEYS.USER);
    localStorage.removeItem(STORAGE_KEYS.SUCURSAL_ID);
    localStorage.removeItem(STORAGE_KEYS.SUCURSAL_DATA);
    setToken(null);
    setUser(null);
    setSucursalId(null);
    setSucursal(null);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const themeClass = getSucursalConfig(sucursalId).themeClass;
    document.body.classList.remove('theme-mundocel', 'theme-igo');
    document.body.classList.add(themeClass);

    return () => {
      document.body.classList.remove('theme-mundocel', 'theme-igo');
    };
  }, [sucursalId]);

  const persistSession = useCallback((session) => {
    const nextToken = session?.token;
    const nextUser = session?.usuario || session?.user || null;
    const nextSucursalId =
      session?.id_sucursal ??
      nextUser?.id_sucursal ??
      nextUser?.sucursal?.id_sucursal ??
      null;
    const nextSucursal = session?.sucursal ?? nextUser?.sucursal ?? null;

    if (!nextToken || !nextUser) {
      throw new Error('No se recibieron credenciales válidas del backend');
    }

    localStorage.setItem(STORAGE_KEYS.TOKEN, nextToken);
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(nextUser));

    if (nextSucursalId) {
      localStorage.setItem(STORAGE_KEYS.SUCURSAL_ID, String(nextSucursalId));
    } else {
      localStorage.removeItem(STORAGE_KEYS.SUCURSAL_ID);
    }

    if (nextSucursal) {
      localStorage.setItem(STORAGE_KEYS.SUCURSAL_DATA, JSON.stringify(nextSucursal));
    } else {
      localStorage.removeItem(STORAGE_KEYS.SUCURSAL_DATA);
    }

    setToken(nextToken);
    setUser(nextUser);
    setSucursalId(nextSucursalId);
    setSucursal(nextSucursal);
  }, []);

  const rehydrateSessionFromStorage = useCallback(() => {
    const storedToken = localStorage.getItem(STORAGE_KEYS.TOKEN);
    const storedUser = safeParse(localStorage.getItem(STORAGE_KEYS.USER));
    const storedSucursal = safeParse(localStorage.getItem(STORAGE_KEYS.SUCURSAL_DATA));
    const storedSucursalId = localStorage.getItem(STORAGE_KEYS.SUCURSAL_ID);

    if (!storedToken || !storedUser) {
      return null;
    }

    const payload = {
      token: storedToken,
      usuario: storedUser,
      sucursal: storedSucursal ?? storedUser.sucursal ?? null,
      id_sucursal: storedSucursalId
        ? Number(storedSucursalId)
        : storedUser.id_sucursal ?? storedUser.sucursal?.id_sucursal ?? null,
    };

    persistSession(payload);
    return payload;
  }, [persistSession]);

  const mantenerSesionActiva = useCallback(async () => {
    try {
      const restoredSession = rehydrateSessionFromStorage();
      if (!restoredSession) {
        return false;
      }

      try {
        const response = await api.get('/api/auth/yo');
        const usuario = response?.usuario ?? response?.data?.usuario ?? response;

        if (usuario) {
          persistSession({
            token: restoredSession.token,
            usuario,
            id_sucursal:
              restoredSession.id_sucursal ??
              usuario.id_sucursal ??
              usuario?.sucursal?.id_sucursal ??
              null,
            sucursal: restoredSession.sucursal ?? usuario.sucursal ?? null,
          });
        }
      } catch (error) {
        console.error('Error al refrescar sesión persistida:', error);
        if (error?.response?.status === 401) {
          clearSession();
          return false;
        }
      }

      return true;
    } catch (error) {
      clearSession();
      return false;
    }
  }, [rehydrateSessionFromStorage, persistSession, clearSession]);

  useEffect(() => {
    let mounted = true;

    const initializeAuth = async () => {
      await mantenerSesionActiva();
      if (mounted) {
        setInitializing(false);
      }
    };

    initializeAuth();

    return () => {
      mounted = false;
    };
  }, [mantenerSesionActiva]);

  const login = useCallback(
    async (identifier, password) => {
      try {
        const trimmed = identifier?.trim();
        const credentials =
          trimmed && trimmed.includes('@')
            ? { email: trimmed }
            : { username: trimmed };

        const response = await api.post('/api/auth/login', {
          ...credentials,
          password,
        });

        const payload = {
          token: response?.token ?? response?.data?.token,
          usuario: response?.usuario ?? response?.data?.usuario ?? response?.user,
          id_sucursal:
            response?.id_sucursal ??
            response?.data?.id_sucursal ??
            response?.usuario?.id_sucursal ??
            response?.user?.id_sucursal,
          sucursal:
            response?.sucursal ??
            response?.data?.sucursal ??
            response?.usuario?.sucursal ??
            response?.user?.sucursal ??
            null,
        };

        persistSession(payload);
        return payload;
      } catch (error) {
        const message =
          error?.response?.data?.message ||
          error?.message ||
          'No se pudo iniciar sesión';
        throw new Error(message);
      }
    },
    [persistSession]
  );

  const cambiarSucursal = useCallback((nuevaSucursalId, sucursalData = null) => {
    const id = Number(nuevaSucursalId);
    if (!id) return;

    localStorage.setItem(STORAGE_KEYS.SUCURSAL_ID, String(id));

    const config = getSucursalConfig(id);
    const nextSucursal = sucursalData ?? { id_sucursal: id, nombre: config.nombre };
    localStorage.setItem(STORAGE_KEYS.SUCURSAL_DATA, JSON.stringify(nextSucursal));

    const storedUser = safeParse(localStorage.getItem(STORAGE_KEYS.USER));
    if (storedUser) {
      storedUser.id_sucursal = id;
      storedUser.sucursal = nextSucursal;
      localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(storedUser));
      setUser({ ...storedUser });
    }

    setSucursalId(id);
    setSucursal(nextSucursal);
  }, []);

  const logout = useCallback(() => {
    clearSession();
  }, [clearSession]);

  const value = useMemo(() => {
    const sucursalConfig = getSucursalConfig(sucursalId);
    const logoPath = sucursal?.logo?.trim()
      ? buildLogoUrl(sucursal.logo.trim())
      : (sucursalConfig.logoPath ?? null);
    return {
      user,
      token,
      sucursalId,
      sucursal,
      sucursalNombre: sucursal?.nombre ?? sucursalConfig.nombre,
      sucursalDireccion: sucursal?.direccion ?? '',
      themeClass: sucursalConfig.themeClass,
      logoPath,
      login,
      logout,
      cambiarSucursal,
      mantenerSesionActiva,
      isAuthenticated: Boolean(token),
      initializing,
    };
  }, [user, token, sucursalId, sucursal, login, logout, cambiarSucursal, mantenerSesionActiva, initializing]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe usarse dentro de AuthProvider');
  }
  return context;
};
