import api from './api';

const ensureArray = value => (Array.isArray(value) ? value : []);

const numberOrNull = value => (value === null || value === undefined ? null : Number(value));

const mapSellado = row => ({
  id: row?.id,
  id_sucursal: row?.id_sucursal ?? row?.sucursal_id ?? null,
  modelo: row?.modelo ?? '',
  almacenamiento: row?.almacenamiento ?? '',
  precioUSD: numberOrNull(row?.precioUSD ?? row?.precio_usd),
  oferta_tarjeta: numberOrNull(row?.oferta_tarjeta)
});

const mapUsado = row => ({
  id: row?.id,
  id_sucursal: row?.id_sucursal ?? row?.sucursal_id ?? null,
  modelo: row?.modelo ?? '',
  almacenamiento: row?.almacenamiento ?? '',
  bateria: row?.bateria ?? '',
  precioUSD: numberOrNull(row?.precioUSD ?? row?.precio_usd),
  oferta_tarjeta: numberOrNull(row?.oferta_tarjeta)
});

const mapMultimarca = row => ({
  id: row?.id,
  id_sucursal: row?.id_sucursal ?? row?.sucursal_id ?? null,
  marca: row?.marca ?? '',
  modelo: row?.modelo ?? '',
  almacenamiento: row?.almacenamiento ?? '',
  ram: row?.ram ?? '',
  precioARS: numberOrNull(row?.precioARS ?? row?.precio_ars),
  oferta_tarjeta: numberOrNull(row?.oferta_tarjeta)
});

const mapReferencias = payload => ({
  iphone_sellados: ensureArray(payload?.iphone_sellados).map(mapSellado),
  iphone_usados: ensureArray(payload?.iphone_usados).map(mapUsado),
  multimarca: ensureArray(payload?.multimarca).map(mapMultimarca)
});

const extractRegistro = response =>
  response?.registro ?? response?.data?.registro ?? response?.data ?? response;

const presupuestosService = {
  async getAll(params = {}) {
    const response = await api.get('/api/presupuestos', params);
    const payload = response?.data ?? response;
    return mapReferencias(payload ?? {});
  },

  async createSellado(data) {
    const response = await api.post('/api/presupuestos', {
      ...data,
      tipo: 'iphone_sellado'
    });
    return extractRegistro(response);
  },

  async updateSellado(id, data) {
    const response = await api.put(`/api/presupuestos/iphone_sellado/${id}`, data);
    return extractRegistro(response);
  },

  async removeSellado(id) {
    return api.delete(`/api/presupuestos/iphone_sellado/${id}`);
  },

  async createUsado(data) {
    const response = await api.post('/api/presupuestos', {
      ...data,
      tipo: 'iphone_usado'
    });
    return extractRegistro(response);
  },

  async updateUsado(id, data) {
    const response = await api.put(`/api/presupuestos/iphone_usado/${id}`, data);
    return extractRegistro(response);
  },

  async removeUsado(id) {
    return api.delete(`/api/presupuestos/iphone_usado/${id}`);
  },

  async createMultimarca(data) {
    const response = await api.post('/api/presupuestos', {
      ...data,
      tipo: 'multimarca'
    });
    return extractRegistro(response);
  },

  async updateMultimarca(id, data) {
    const response = await api.put(`/api/presupuestos/multimarca/${id}`, data);
    return extractRegistro(response);
  },

  async removeMultimarca(id) {
    return api.delete(`/api/presupuestos/multimarca/${id}`);
  }
};

export default presupuestosService;
