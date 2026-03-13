import { useEffect, useState, useRef } from 'react';
import { io } from 'socket.io-client';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

// Instancia singleton del socket para evitar múltiples conexiones
let socketInstance = null;
let connectionAttempts = 0;
const MAX_CONNECTION_ATTEMPTS = 3;
const RETRY_DELAY = 5000; // 5 segundos

/**
 * Hook personalizado para manejar la conexión Socket.IO
 * 
 * @returns {Object} { socket, connected, error }
 */
export function useSocket() {
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState(null);
  const retryTimeoutRef = useRef(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;

    // Si ya existe una instancia del socket, reutilizarla
    if (socketInstance && socketInstance.connected) {
      setSocket(socketInstance);
      setConnected(true);
      return () => {
        // No cerrar la conexión si otros componentes la están usando
      };
    }

    // Si hay demasiados intentos fallidos, no intentar más
    if (connectionAttempts >= MAX_CONNECTION_ATTEMPTS) {
      console.warn('⚠️ Máximo de intentos de conexión alcanzado. Socket.IO deshabilitado.');
      setError('Conexión no disponible después de múltiples intentos');
      return;
    }

    // Crear conexión Socket.IO con configuración mejorada
    const newSocket = io(API_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: MAX_CONNECTION_ATTEMPTS,
      reconnectionDelay: RETRY_DELAY,
      reconnectionDelayMax: 10000,
      timeout: 20000,
      forceNew: false, // Reutilizar conexión si existe
    });

    // Guardar instancia global
    socketInstance = newSocket;
    setSocket(newSocket);

    // Eventos de conexión
    newSocket.on('connect', () => {
      if (!isMountedRef.current) return;
      connectionAttempts = 0; // Resetear contador en conexión exitosa
      setConnected(true);
      setError(null);
      console.log('✅ Conectado al servidor Socket.IO');
    });

    newSocket.on('disconnect', (reason) => {
      if (!isMountedRef.current) return;
      setConnected(false);
      // Solo loguear desconexiones no intencionales
      if (reason !== 'io client disconnect') {
        console.log('❌ Desconectado del servidor:', reason);
      }
    });

    newSocket.on('connect_error', (err) => {
      if (!isMountedRef.current) return;
      connectionAttempts++;
      
      // Solo mostrar error en consola después del primer intento
      if (connectionAttempts === 1) {
        console.warn('⚠️ Error de conexión Socket.IO:', err.message);
      }
      
      // Si alcanzamos el máximo de intentos, silenciar errores
      if (connectionAttempts >= MAX_CONNECTION_ATTEMPTS) {
        setError('Conexión no disponible');
        console.warn('⚠️ Socket.IO: Máximo de intentos alcanzado. Silenciando errores.');
        // Deshabilitar reconexión automática
        newSocket.io.reconnection(false);
      } else {
        setError(null); // No mostrar error mientras se está reintentando
      }
    });

    // Limpiar conexión al desmontar
    return () => {
      isMountedRef.current = false;
      if (retryTimeoutRef.current) {
        clearTimeout(retryTimeoutRef.current);
      }
      // No cerrar la conexión aquí porque otros componentes pueden estar usándola
      // El socket se cerrará cuando todos los componentes se desmonten
    };
  }, []);

  /**
   * Suscribirse a actualizaciones de una sucursal
   */
  const subscribeToSucursal = (sucursalId) => {
    if (socket && connected) {
      socket.emit('subscribe:sucursal', sucursalId);
      console.log(`📡 Suscrito a actualizaciones de sucursal ${sucursalId}`);
    }
  };

  return {
    socket,
    connected,
    error,
    subscribeToSucursal,
  };
}

