import api from './api';

const sanitizePayload = data => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  return [];
};

const modelosiPhoneService = {
  /**
   * Obtiene todos los modelos disponibles para armar los selects del formulario.
   */
  async getAll() {
    const response = await api.get('/api/modelos-iphone');
    return sanitizePayload(response);
  },

  /**
   * Obtiene un modelo por nombre y devuelve sus opciones de almacenamiento y colores.
   */
  async getOpcionesPorNombre(modelo) {
    if (!modelo || !modelo.trim()) {
      throw new Error('Debes indicar el nombre del modelo');
    }

    const response = await api.get(`/api/modelos-iphone/${encodeURIComponent(modelo.trim())}`);
    return response?.data ?? response ?? { almacenamiento: [], colores: [] };
  },
};

export default modelosiPhoneService;
