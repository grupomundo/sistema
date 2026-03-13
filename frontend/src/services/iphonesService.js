import api from './api';

const mapPrecio = precio => ({
  id_sucursal: precio?.id_sucursal ?? null,
  precio_usd:
    precio?.precio_usd !== undefined && precio?.precio_usd !== null
      ? Number(precio.precio_usd)
      : null,
  fecha_actualizacion: precio?.fecha_actualizacion ?? null,
});

const mapIphone = raw => {
  if (!raw) return null;
  const precioSucursal = raw.precio ? mapPrecio(raw.precio) : null;
  return {
    id_equipo: raw.id_equipo ?? raw.id,
    modelo: raw.modelo ?? '',
    color: raw.color ?? '',
    almacenamiento: raw.almacenamiento ?? '',
    bateria: raw.bateria ?? '',
    imei: raw.imei ?? '',
    estado: raw.estado ?? 'Disponible',
    usado_sellado: raw.usado_sellado ?? 'Usado',
    detalles: raw.detalles ?? '',
    fecha_ingreso: raw.fecha_ingreso ?? null,
    ubicacion: raw.ubicacion ?? '',
    proveedor: raw.proveedor ?? null,
    precio: precioSucursal,
    precio_usd: precioSucursal?.precio_usd ?? raw.precio_usd ?? null,
    precios: Array.isArray(raw.precios) ? raw.precios.map(mapPrecio) : [],
  };
};

const normalizeCollection = payload => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
};

const iphonesService = {
  async getAll(params = {}) {
    const response = await api.get('/api/iphone', params);
    return normalizeCollection(response).map(mapIphone);
  },

  async getById(id_equipo) {
    if (!id_equipo) throw new Error('Debe indicar el iPhone');
    const response = await api.get(`/api/iphone/${id_equipo}`);
    return mapIphone(response?.data ?? response);
  },

  async create(payload) {
    const response = await api.post('/api/iphone', payload);
    return mapIphone(response?.data ?? response);
  },

  async update(id_equipo, payload) {
    const response = await api.put(`/api/iphone/${id_equipo}`, payload);
    return mapIphone(response?.data ?? response);
  },

  async remove(id_equipo) {
    return api.delete(`/api/iphone/${id_equipo}`);
  },

  async updateEstado(id_equipo, estado) {
    const response = await api.patch(`/api/iphone/${id_equipo}/estado`, { estado });
    return mapIphone(response?.data ?? response);
  },

  async getPrecios(id_equipo) {
    const equipo = await this.getById(id_equipo);
    return equipo?.precios ?? [];
  },

  async getValorStock() {
    const response = await api.get('/api/iphone/valor-stock');
    const data = Array.isArray(response) ? response : (response?.data ?? []);
    return data;
  },

  async migrarUbicaciones() {
    const response = await api.post('/api/iphone/migrar-ubicaciones');
    return response?.data ?? response;
  },

  async savePrecio(id_equipo, { precio_usd, id_sucursal }) {
    const body = {
      precio_usd: precio_usd !== undefined && precio_usd !== null ? Number(precio_usd) : null,
    };
    if (id_sucursal) {
      body.id_sucursal = id_sucursal;
    }
    const response = await api.post(`/api/iphone/${id_equipo}/precios`, body);
    return mapPrecio(response?.data ?? response);
  },
};

export default iphonesService;
