import api from './api';

export default {
  getAll: (params = {}) => api.get('/api/reservas', params),

  getAllSenas: () => api.get('/api/reservas', { solo_senas: true }),
  
  get: (id_reserva) => api.get(`/api/reservas/${id_reserva}`),
  
  create: (data) => api.post('/api/reservas', data),
  
  update: (id_reserva, data) => api.put(`/api/reservas/${id_reserva}`, data),
  
  delete: (id_reserva) => api.delete(`/api/reservas/${id_reserva}`),

  cancelar: (id_reserva, { devolver_dinero = false } = {}) =>
    api.post(`/api/reservas/${id_reserva}/cancelar`, { devolver_dinero }),
};

