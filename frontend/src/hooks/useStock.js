import { useState, useEffect } from 'react';
import { stockService } from '../services/stockService';
import { useSocket } from './useSocket';

/**
 * Hook personalizado para gestionar stock con actualizaciones en tiempo real
 * 
 * @param {number|null} sucursalId - ID de la sucursal (null para stock global)
 * @returns {Object} { stock, loading, error, refreshStock }
 */
export function useStock(sucursalId = null) {
  const [stock, setStock] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { socket, connected, subscribeToSucursal } = useSocket();

  // Cargar stock inicial
  const loadStock = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = sucursalId
        ? await stockService.getStockBySucursal(sucursalId)
        : await stockService.getStock();
      setStock(data);
    } catch (err) {
      setError(err.message);
      console.error('Error al cargar stock:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStock();
  }, [sucursalId]);

  // Suscribirse a actualizaciones en tiempo real
  useEffect(() => {
    if (!socket || !connected) return;

    // Suscribirse a la sucursal si se especifica
    if (sucursalId) {
      subscribeToSucursal(sucursalId);
    }

    // Escuchar actualizaciones de stock
    const handleStockUpdate = (data) => {
      console.log('📦 Actualización de stock recibida:', data);
      // Recargar stock cuando hay actualizaciones
      loadStock();
    };

    // Escuchar movimientos de stock
    const handleStockMovimiento = (data) => {
      console.log('🔄 Movimiento de stock:', data);
      loadStock();
    };

    socket.on('stock:update', handleStockUpdate);
    socket.on('stock:movimiento', handleStockMovimiento);

    return () => {
      socket.off('stock:update', handleStockUpdate);
      socket.off('stock:movimiento', handleStockMovimiento);
    };
  }, [socket, connected, sucursalId]);

  return {
    stock,
    loading,
    error,
    refreshStock: loadStock,
  };
}

