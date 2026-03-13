import api from './api';

const mapCaja = raw => ({
  id_caja: raw?.id_caja ?? raw?.id,
  id_sucursal: raw?.id_sucursal ?? null,
  nombre: raw?.nombre ?? '',
  tipo: raw?.tipo ?? '',
  moneda: raw?.moneda ?? 'ARS',
  saldo: raw?.saldo !== undefined && raw?.saldo !== null ? Number(raw.saldo) : 0,
  descripcion: raw?.descripcion ?? null,
  estado: raw?.estado ?? null,
  saldo_inicial: raw?.saldo_inicial !== undefined && raw?.saldo_inicial !== null ? Number(raw.saldo_inicial) : 0,
  saldo_actual: raw?.saldo_actual !== undefined && raw?.saldo_actual !== null ? Number(raw.saldo_actual) : 0,
  fecha_apertura: raw?.fecha_apertura ?? null,
  fecha_cierre: raw?.fecha_cierre ?? null,
  usuario_apertura: raw?.usuario_apertura ?? null,
  usuario_cierre: raw?.usuario_cierre ?? null
});

const mapMovimiento = raw => ({
  id_movimiento: raw?.id_movimiento ?? raw?.id,
  id_caja_origen: raw?.id_caja_origen ?? null,
  id_caja_destino: raw?.id_caja_destino ?? null,
  id_sucursal: raw?.id_sucursal ?? null,
  id_venta: raw?.id_venta ?? null,
  id_pago: raw?.id_pago ?? null,
  id_usuario: raw?.id_usuario ?? null,
  tipo: raw?.tipo ?? '',
  categoria: raw?.categoria ?? null,
  metodo_pago: raw?.metodo_pago ?? raw?.metodoPago ?? raw?.metodo ?? '',
  moneda: raw?.moneda ?? null,
  descripcion: raw?.descripcion ?? '',
  referencia: raw?.referencia ?? null,
  monto: raw?.monto !== undefined && raw?.monto !== null ? Number(raw.monto) : 0,
  fecha: raw?.fecha ?? null,
  caja_origen_nombre: raw?.caja_origen_nombre ?? '',
  caja_destino_nombre: raw?.caja_destino_nombre ?? '',
  usuario_nombre: raw?.usuario_nombre ?? ''
});

const normalizeCollection = payload => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
};

const cajaService = {
  async getAll(params = {}) {
    const response = await api.get('/api/cajas', params);
    return normalizeCollection(response).map(mapCaja);
  },

  async getById(id_caja) {
    const response = await api.get(`/api/cajas/${id_caja}`);
    return mapCaja(response?.data ?? response);
  },

  async create(payload) {
    const response = await api.post('/api/cajas', payload);
    return mapCaja(response?.data ?? response);
  },

  async update(id_caja, payload) {
    const response = await api.put(`/api/cajas/${id_caja}`, payload);
    return mapCaja(response?.data ?? response);
  },

  async remove(id_caja) {
    return api.delete(`/api/cajas/${id_caja}`);
  },

  async getMovimientos(params = {}) {
    const response = await api.get('/api/cajas/movimientos', params);
    return {
      data: normalizeCollection(response).map(mapMovimiento),
      meta: response?.meta ?? null
    };
  },

  async updateMovimiento(id_movimiento, payload) {
    const response = await api.put(`/api/cajas/movimientos/${id_movimiento}`, payload);
    return mapMovimiento(response?.data ?? response);
  },

  async deleteMovimiento(id_movimiento) {
    return api.delete(`/api/cajas/movimientos/${id_movimiento}`);
  },

  async getCierres(params = {}) {
    const response = await api.get('/api/cajas/cierres', params);
    return {
      data: normalizeCollection(response),
      meta: response?.meta ?? null
    };
  },

  async getDashboard(params = {}) {
    const response = await api.get('/api/cajas/dashboard', params);
    return response?.data ?? response;
  },

  async openCaja(payload) {
    const response = await api.post('/api/cajas/aperturas', payload);
    return response?.data ?? response;
  },

  async closeCaja(payload) {
    const response = await api.post('/api/cajas/cierres', payload);
    return response?.data ?? response;
  },

  async transferir(payload) {
    const response = await api.post('/api/cajas/transferencias', payload);
    return response?.data ?? response;
  },

  async ajustar(payload) {
    const response = await api.post('/api/cajas/ajustes', payload);
    return response?.data ?? response;
  }
};

export default cajaService;
