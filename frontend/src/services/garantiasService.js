import api from './api';

export const garantiasService = {
  /**
   * Obtener todas las garantías
   */
  getGarantias: (params) => api.get('/api/garantias', params),

  /**
   * Obtener garantía por ID
   */
  getGarantiaById: (id) => api.get(`/api/garantias/${id}`),

  /**
   * Obtener garantías por venta
   */
  getGarantiasByVenta: (id_venta) => api.get(`/api/garantias/venta/${id_venta}`),

  cambiarEquipo: (id_garantia, payload) =>
    api.post(`/api/garantias/${id_garantia}/cambio-equipo`, payload),

  getNotas: async (id_garantia) => {
    const response = await api.get(`/api/garantias/${id_garantia}/notas`);
    const list = Array.isArray(response?.data) ? response.data : Array.isArray(response) ? response : [];
    return list;
  },

  addNota: async (id_garantia, nota) => {
    const response = await api.post(`/api/garantias/${id_garantia}/notas`, { nota });
    const list = Array.isArray(response?.data) ? response.data : Array.isArray(response) ? response : [];
    return list;
  },

  deleteNota: (id_garantia, id_nota) =>
    api.delete(`/api/garantias/${id_garantia}/notas/${id_nota}`),
};

