import api from './api';

const mapCliente = raw => ({
  id_cliente: raw?.id_cliente ?? raw?.id,
  nombre: raw?.nombre ?? '',
  apellido: raw?.apellido ?? '',
  telefono: raw?.telefono ?? '',
  dni: raw?.dni ?? '',
  email: raw?.email ?? '',
  direccion: raw?.direccion ?? '',
  notas: raw?.notas ?? '',
  fecha_alta: raw?.fecha_alta ?? raw?.fecha_creacion ?? null,
});

const normalizeCollection = payload => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
};

const clientesService = {
  async getAll(params = {}) {
    const response = await api.get('/api/clientes', params);
    return normalizeCollection(response).map(mapCliente);
  },

  async getById(id_cliente) {
    const response = await api.get(`/api/clientes/${id_cliente}`);
    return mapCliente(response?.data ?? response);
  },

  async create(payload) {
    const response = await api.post('/api/clientes', payload);
    return mapCliente(response?.data ?? response);
  },

  async update(id_cliente, payload) {
    const response = await api.put(`/api/clientes/${id_cliente}`, payload);
    return mapCliente(response?.data ?? response);
  },

  async remove(id_cliente) {
    return api.delete(`/api/clientes/${id_cliente}`);
  },

  async search(term) {
    return this.getAll({ search: term });
  },
};

export default clientesService;
