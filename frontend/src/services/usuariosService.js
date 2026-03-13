import api from './api';

const mapUsuario = raw => ({
  id_usuario: raw?.id_usuario ?? raw?.id,
  nombre: raw?.nombre ?? '',
  username: raw?.username ?? '',
  email: raw?.email ?? '',
  rol: raw?.rol ?? 'vendedor',
  activo: raw?.activo ?? true,
  id_sucursal: raw?.id_sucursal ?? raw?.sucursal?.id_sucursal ?? null,
  sucursal: raw?.sucursal ?? null,
  fecha_creacion: raw?.fecha_creacion ?? null,
});

const normalizeCollection = payload => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
};

const usuariosService = {
  async getAll(params = {}) {
    const response = await api.get('/api/usuarios', params);
    return normalizeCollection(response).map(mapUsuario);
  },

  async getById(id_usuario) {
    const response = await api.get(`/api/usuarios/${id_usuario}`);
    return mapUsuario(response?.data ?? response);
  },

  async create(payload) {
    const response = await api.post('/api/usuarios', payload);
    return mapUsuario(response?.data ?? response);
  },

  async update(id_usuario, payload) {
    const response = await api.put(`/api/usuarios/${id_usuario}`, payload);
    return mapUsuario(response?.data ?? response);
  },

  async remove(id_usuario) {
    return api.delete(`/api/usuarios/${id_usuario}`);
  },
};

export default usuariosService;
