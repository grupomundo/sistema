import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import cotizacionesService from '../services/cotizacionesService.js';
import { useAuth } from './AuthContext.jsx';

const REFRESH_INTERVAL_MS = 5 * 60 * 1000;

const createInitialCotizacion = () => ({
  valor: null,
  valorBase: null,
  margen: 0,
  fuente: null,
  actualizadoEn: null
});

const DollarBlueContext = createContext(null);

export const DollarBlueProvider = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const [cotizacion, setCotizacion] = useState(createInitialCotizacion);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchCotizacion = useCallback(
    async ({ force = false } = {}) => {
      if (!isAuthenticated) {
        setCotizacion(createInitialCotizacion());
        setError(null);
        setLoading(false);
        return null;
      }

      setLoading(true);
      setError(null);
      try {
        const params = force ? { refresh: '1' } : undefined;
        const data = await cotizacionesService.getUsdBlue(params);
        const nextState = {
          valor: Number(data?.valorConMargen ?? data?.valor ?? null) || null,
          valorBase: Number(data?.valorBase ?? null) || null,
          margen: Number(data?.margen ?? 0) || 0,
          fuente: data?.fuente ?? null,
          actualizadoEn: data?.actualizadoEn ?? null
        };
        setCotizacion(nextState);
        return nextState;
      } catch (err) {
        const message = err?.message ?? 'No se pudo obtener la cotización del USD Blue';
        setError(message);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [isAuthenticated]
  );

  useEffect(() => {
    if (!isAuthenticated) {
      setCotizacion(createInitialCotizacion());
      setLoading(false);
      setError(null);
      return undefined;
    }

    let isMounted = true;
    const loadInitial = async () => {
      if (isMounted) {
        await fetchCotizacion({ force: true });
      }
    };
    loadInitial();

    const intervalId = setInterval(() => {
      fetchCotizacion().catch(() => undefined);
    }, REFRESH_INTERVAL_MS);

    return () => {
      isMounted = false;
      clearInterval(intervalId);
    };
  }, [isAuthenticated, fetchCotizacion]);

  const refresh = useCallback(() => fetchCotizacion({ force: true }), [fetchCotizacion]);

  const value = useMemo(
    () => ({
      usdBlue: cotizacion.valor,
      usdBlueBase: cotizacion.valorBase,
      usdBlueMargin: cotizacion.margen,
      usdBlueSource: cotizacion.fuente,
      usdBlueUpdatedAt: cotizacion.actualizadoEn,
      usdBlueError: error,
      usdBlueLoading: loading,
      refreshUsdBlue: refresh
    }),
    [cotizacion, loading, error, refresh]
  );

  return <DollarBlueContext.Provider value={value}>{children}</DollarBlueContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useDollarBlue = () => {
  const context = useContext(DollarBlueContext);
  if (!context) {
    throw new Error('useDollarBlue debe usarse dentro de DollarBlueProvider');
  }
  return context;
};

