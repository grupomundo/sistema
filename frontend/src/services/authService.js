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

const resolveUsuario = (response) => (
  response?.usuario ??
  response?.data?.usuario ??
  response?.data ??
  response
);

const authService = {
  async getProfile() {
    const response = await api.get('/api/auth/yo');
    return mapUsuario(resolveUsuario(response));
  },

  async updateProfile(payload) {
    const response = await api.put('/api/auth/perfil', payload);
    return mapUsuario(resolveUsuario(response));
  },
};

export default authService;
