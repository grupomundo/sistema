import api from './api';

const naveService = {
  async getConfig() {
    const response = await api.get('/api/nave/config');
    return response?.data || response;
  },

  async getPosnets() {
    const response = await api.get('/api/nave/posnets');
    return response?.data || response;
  },

  async buscarOperacion(operacionId) {
    const response = await api.get(`/api/nave/operacion/${operacionId}`);
    return response?.data || response;
  },

  async verificarOperacion(operacion) {
    const response = await api.get(`/api/nave/verificar/${operacion}`);
    return response?.data || response;
  },

  async crearPosnet(data) {
    const response = await api.post('/api/nave/posnets', data);
    return response?.data || response;
  }
};

export default naveService;
