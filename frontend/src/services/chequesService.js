import api from './api';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const unwrap = (response) => {
  if (response && typeof response === 'object' && 'data' in response) {
    return response.data;
  }
  return response;
};

const mapCheque = (raw) => {
  if (!raw) return null;
  return {
    id_cheque: raw.id_cheque ?? raw.id,
    id_sucursal: raw.id_sucursal ?? null,
    emisor: raw.emisor ?? '',
    numero_cuenta_emisora: raw.numero_cuenta_emisora ?? '',
    entidad_emisora: raw.entidad_emisora ?? '',
    fecha_emision: raw.fecha_emision ?? null,
    diferido: Boolean(raw.diferido),
    fecha_cobro: raw.fecha_cobro ?? null,
    cobrador: raw.cobrador ?? '',
    moneda: raw.moneda === 'USD' ? 'USD' : 'ARS',
    monto: raw.monto != null ? Number(raw.monto) : 0,
    archivo: raw.archivo ?? null,
    sucursal: raw.sucursal ?? null,
  };
};

const normalizeCollection = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
};

/**
 * Construye FormData para crear o actualizar un cheque.
 * Para quitar el archivo en update, enviar archivoRemover: true y no incluir archivo.
 */
const buildFormData = (payload, { archivoRemover = false } = {}) => {
  const form = new FormData();
  if (payload.emisor != null) form.append('emisor', String(payload.emisor).trim());
  if (payload.numero_cuenta_emisora != null) form.append('numero_cuenta_emisora', String(payload.numero_cuenta_emisora).trim());
  if (payload.entidad_emisora != null) form.append('entidad_emisora', String(payload.entidad_emisora).trim());
  if (payload.fecha_emision != null) form.append('fecha_emision', payload.fecha_emision);
  form.append('diferido', payload.diferido === true ? 'true' : 'false');
  if (payload.diferido === true && payload.fecha_cobro != null) {
    form.append('fecha_cobro', payload.fecha_cobro);
  }
  if (payload.cobrador != null) form.append('cobrador', String(payload.cobrador).trim());
  if (payload.moneda != null) form.append('moneda', payload.moneda === 'USD' ? 'USD' : 'ARS');
  if (payload.monto != null) form.append('monto', Number(payload.monto));
  if (payload.archivo instanceof File) {
    form.append('archivo', payload.archivo);
  }
  if (archivoRemover) {
    form.append('archivo', '');
  }
  return form;
};

const chequesService = {
  /**
   * Lista cheques. Admin puede filtrar con id_sucursal.
   * @param {{ id_sucursal?: number }} params
   */
  async getAll(params = {}) {
    const query = {};
    if (params.id_sucursal != null) {
      query.id_sucursal = params.id_sucursal;
    }
    const response = await api.get('/api/cheques', query);
    const list = normalizeCollection(response);
    return list.map(mapCheque);
  },

  async getById(id_cheque) {
    const response = await api.get(`/api/cheques/${id_cheque}`);
    const data = unwrap(response);
    const raw = data?.cheque ?? data;
    return mapCheque(raw);
  },

  /**
   * Crea un cheque. payload puede incluir archivo (File).
   */
  async create(payload) {
    const form = buildFormData(payload);
    const response = await api.post('/api/cheques', form);
    const data = unwrap(response);
    const raw = data?.cheque ?? data;
    return mapCheque(raw);
  },

  /**
   * Actualiza un cheque. payload puede incluir archivo (File).
   * Para quitar el archivo: archivoRemover: true.
   */
  async update(id_cheque, payload, { archivoRemover = false } = {}) {
    const form = buildFormData(payload, { archivoRemover });
    const response = await api.put(`/api/cheques/${id_cheque}`, form);
    const data = unwrap(response);
    const raw = data?.cheque ?? data;
    return mapCheque(raw);
  },

  async remove(id_cheque) {
    return api.delete(`/api/cheques/${id_cheque}`);
  },

  /**
   * URL base para descargar/ver archivo del cheque (requiere estar logueado; usar en misma pestaña o con token).
   */
  getArchivoUrl(archivo) {
    if (!archivo) return null;
    const base = API_URL.replace(/\/$/, '');
    const path = `/cheques-archivos/${encodeURIComponent(archivo)}`;
    return `${base}${path}`;
  },

  /**
   * Descarga el archivo del cheque vía API (envía token) y devuelve el Blob.
   */
  async getArchivoBlob(archivo) {
    if (!archivo) return null;
    const response = await api.instance.get(`/cheques-archivos/${encodeURIComponent(archivo)}`, {
      responseType: 'blob',
    });
    return response?.data ?? null;
  },
};

export default chequesService;
