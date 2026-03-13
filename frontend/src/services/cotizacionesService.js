import api from './api';

const cotizacionesService = {
  async getUsdBlue(params = {}) {
    const response = await api.get('/api/cotizaciones/usd-blue', params);
    return response?.data ?? response;
  }
};

export default cotizacionesService;

