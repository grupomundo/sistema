import api from './api';

// No fijar Content-Type con FormData: axios/navegador deben enviar
// multipart/form-data con el boundary correcto para que el backend parsee el logo.
const formConfig = (payload) => {
  if (typeof FormData === 'undefined') return undefined;
  if (payload instanceof FormData) return {};
  return undefined;
};

const unwrap = (response) => {
  if (response && typeof response === 'object' && 'data' in response) {
    return response.data;
  }
  return response;
};

const mapSucursal = (sucursal) => {
  if (!sucursal) return null;
  return {
    ...sucursal,
    id_sucursal: sucursal.id_sucursal ?? sucursal.id,
  };
};

export const sucursalService = {
  getAll: async () => {
    const response = await api.get('/api/sucursales');
    const data = unwrap(response);
    if (Array.isArray(data)) {
      return data.map(mapSucursal);
    }
    if (Array.isArray(response?.sucursales)) {
      return response.sucursales.map(mapSucursal);
    }
    return [];
  },

  getById: async (id) => {
    const response = await api.get(`/api/sucursales/${id}`);
    const data = unwrap(response);
    const sucursal = data?.sucursal ?? data;
    return mapSucursal(sucursal);
  },

  create: (payload) => api.post('/api/sucursales', payload, formConfig(payload)),

  update: (id, payload) => api.put(`/api/sucursales/${id}`, payload, formConfig(payload)),

  remove: (id) => api.delete(`/api/sucursales/${id}`),
};

export default sucursalService;

