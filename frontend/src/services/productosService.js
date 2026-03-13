import api from './api';

const mapPrecio = precio => ({
  id_sucursal: precio?.id_sucursal ?? null,
  precio_venta:
    precio?.precio_venta !== undefined && precio?.precio_venta !== null
      ? Number(precio.precio_venta)
      : null,
  moneda: precio?.moneda ?? 'ARS',
  fecha_actualizacion: precio?.fecha_actualizacion ?? null,
});

const mapProducto = raw => {
  if (!raw) return null;
  const precioSucursal = raw.precio ? mapPrecio(raw.precio) : null;
  return {
    id_producto: raw.id_producto ?? raw.id,
    nombre: raw.nombre ?? '',
    categoria: raw.categoria ?? '',
    marca: raw.marca ?? '',
    stock: raw.stock !== undefined && raw.stock !== null ? Number(raw.stock) : 0,
    detalles: raw.detalles ?? '',
    imagen: raw.imagen ?? null,
    precio: precioSucursal,
    precio_venta: precioSucursal?.precio_venta ?? null,
    precios: Array.isArray(raw.precios) ? raw.precios.map(mapPrecio) : [],
  };
};

const isFileValue = (value) =>
  typeof File !== 'undefined' && value instanceof File;

const buildMultipart = (payload = {}) => {
  const formData = new FormData();
  Object.entries(payload).forEach(([key, value]) => {
    if (value === undefined) return;
    if (value === null) {
      formData.append(key, '');
      return;
    }
    if (isFileValue(value)) {
      formData.append(key, value);
      return;
    }
    formData.append(key, value);
  });
  return formData;
};

const normalizeCollection = payload => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
};

const productosService = {
  async getAll(params = {}) {
    const response = await api.get('/api/productos', params);
    return normalizeCollection(response).map(mapProducto);
  },

  async getById(id_producto) {
    const response = await api.get(`/api/productos/${id_producto}`);
    return mapProducto(response?.data ?? response);
  },

  async create(payload) {
    const hasFile = isFileValue(payload?.imagen);
    const data = hasFile ? buildMultipart(payload) : payload;
    const config = hasFile ? { headers: { 'Content-Type': 'multipart/form-data' } } : undefined;
    const response = await api.post('/api/productos', data, config);
    return mapProducto(response?.data ?? response);
  },

  async update(id_producto, payload) {
    const hasFile = isFileValue(payload?.imagen);
    const data = hasFile ? buildMultipart(payload) : payload;
    const config = hasFile ? { headers: { 'Content-Type': 'multipart/form-data' } } : undefined;
    const response = await api.put(`/api/productos/${id_producto}`, data, config);
    return mapProducto(response?.data ?? response);
  },

  async remove(id_producto) {
    return api.delete(`/api/productos/${id_producto}`);
  },

  async getPrecios(id_producto) {
    const producto = await this.getById(id_producto);
    return producto?.precios ?? [];
  },

  async savePrecio(id_producto, { precio_venta, moneda = 'ARS', id_sucursal }) {
    const body = {
      precio_venta:
        precio_venta !== undefined && precio_venta !== null ? Number(precio_venta) : null,
      moneda,
    };
    if (id_sucursal) {
      body.id_sucursal = id_sucursal;
    }
    const response = await api.post(`/api/productos/${id_producto}/precios`, body);
    return mapPrecio(response?.data ?? response);
  },
};

export default productosService;
