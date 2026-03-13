import api from './api';

export const stockService = {
  /**
   * Obtener stock global
   */
  getStock: () => api.get('/api/stock'),

  /**
   * Obtener stock por sucursal
   */
  getStockBySucursal: (sucursalId) => api.get(`/api/stock/${sucursalId}`),

  /**
   * Agregar o actualizar stock
   */
  updateStock: (data) => api.post('/api/stock', data),

  /**
   * Actualizar stock específico
   */
  updateStockById: (id, data) => api.put(`/api/stock/${id}`, data),

  /**
   * Obtener movimientos de stock
   */
  getMovimientos: () => api.get('/api/stock/movimientos'),
};

