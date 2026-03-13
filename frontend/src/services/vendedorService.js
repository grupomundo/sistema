import api from './api';

const mapVendedor = raw => ({
  id_vendedor: raw?.id_vendedor ?? raw?.id ?? null,
  id_sucursal: raw?.id_sucursal ?? null,
  nombre: raw?.nombre ?? '',
  apellido: raw?.apellido ?? '',
});

const normalizeCollection = payload => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.vendedores)) return payload.vendedores;
  return [];
};

const vendedorService = {
  async getAll(params = {}) {
    const response = await api.get('/api/vendedores', params);
    return normalizeCollection(response).map(mapVendedor);
  },

  async create(payload) {
    const response = await api.post('/api/vendedores', payload);
    return mapVendedor(response?.data ?? response);
  },

  async update(id_vendedor, payload) {
    const response = await api.put(`/api/vendedores/${id_vendedor}`, payload);
    return mapVendedor(response?.data ?? response);
  },

  async remove(id_vendedor) {
    return api.delete(`/api/vendedores/${id_vendedor}`);
  },
};

export default vendedorService;


