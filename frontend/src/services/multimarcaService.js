import api from './api';

const mapPrecio = precio => {
  const valor =
    precio?.precio !== undefined && precio?.precio !== null
      ? Number(precio.precio)
      : null;

  return {
    id_sucursal: precio?.id_sucursal ?? null,
    precio: valor,
    fecha_actualizacion: precio?.fecha_actualizacion ?? null
  };
};

const mapEquipo = raw => {
  if (!raw) return null;
  const precioSucursal = raw.precio
    ? mapPrecio(raw.precio)
    : raw.id_sucursal !== undefined
    ? mapPrecio({
        id_sucursal: raw.id_sucursal,
        precio: raw.precio,
        fecha_actualizacion: raw.fecha_actualizacion
      })
    : null;
  return {
    id_multimarca: raw.id_multimarca ?? raw.id,
    marca: raw.marca ?? '',
    modelo: raw.modelo ?? '',
    almacenamiento: raw.almacenamiento ?? '',
    estado: raw.estado ?? 'Disponible',
    imei: raw.imei ?? '',
    detalles: raw.detalles ?? '',
    fecha_ingreso: raw.fecha_ingreso ?? null,
    precio: precioSucursal,
    precio_valor: precioSucursal?.precio ?? raw.precio ?? null,
    precios: Array.isArray(raw.precios) ? raw.precios.map(mapPrecio) : []
  };
};

const normalizeCollection = payload => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
};

const multimarcaService = {
  async getAll(params = {}) {
    const response = await api.get('/api/multimarca', params);
    return normalizeCollection(response).map(mapEquipo);
  },

  async getById(id_multimarca) {
    const response = await api.get(`/api/multimarca/${id_multimarca}`);
    return mapEquipo(response?.data ?? response);
  },

  async create(payload) {
    const response = await api.post('/api/multimarca', payload);
    return mapEquipo(response?.data ?? response);
  },

  async update(id_multimarca, payload) {
    const response = await api.put(`/api/multimarca/${id_multimarca}`, payload);
    return mapEquipo(response?.data ?? response);
  },

  async remove(id_multimarca) {
    return api.delete(`/api/multimarca/${id_multimarca}`);
  },

  async updateEstado(id_multimarca, estado) {
    const response = await api.patch(`/api/multimarca/${id_multimarca}/estado`, { estado });
    return mapEquipo(response?.data ?? response);
  },

  async getPrecios(id_multimarca) {
    const equipo = await this.getById(id_multimarca);
    return equipo?.precios ?? [];
  },

  async savePrecio(id_multimarca, { precio, id_sucursal }) {
    const body = {
      precio: precio !== undefined && precio !== null ? Number(precio) : null
    };
    if (id_sucursal) {
      body.id_sucursal = id_sucursal;
    }
    const response = await api.post(`/api/multimarca/${id_multimarca}/precios`, body);
    return mapPrecio(response?.data ?? response);
  },
};

export default multimarcaService;
