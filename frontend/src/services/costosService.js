import api from './api';

const toNumber = value =>
  value === null || value === undefined || value === '' ? null : Number(value);

const mapCosto = raw => ({
  id_costos: raw?.id_costos ?? raw?.id_costo ?? raw?.id,
  cobro_debito: toNumber(raw?.cobro_debito),
  cobro_credito: toNumber(raw?.cobro_credito),
  cuotas_3: toNumber(raw?.cuotas_3 ?? raw?.['3_cuotas']),
  cuotas_6: toNumber(raw?.cuotas_6 ?? raw?.['6_cuotas']),
  cuotas_9: toNumber(raw?.cuotas_9 ?? raw?.['9_cuotas']),
  cuotas_12: toNumber(raw?.cuotas_12 ?? raw?.['12_cuotas'])
});

const unwrapCollection = response => {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.data)) return response.data;
  return [];
};

const mapCostoNave = raw => ({
  id_costos_nave: raw?.id_costos_nave ?? raw?.id,
  cuotas_3: toNumber(raw?.cuotas_3 ?? raw?.['3_cuotas']),
  cuotas_6: toNumber(raw?.cuotas_6 ?? raw?.['6_cuotas'])
});

const costosService = {
  async getAll() {
    const response = await api.get('/api/costos');
    return unwrapCollection(response).map(mapCosto);
  },

  async save(costos) {
    const payload = Array.isArray(costos) ? costos : [costos];
    const response = await api.put('/api/costos', { costos: payload });
    return unwrapCollection(response).map(mapCosto);
  },

  async remove(id_costo) {
    return api.delete(`/api/costos/${id_costo}`);
  },

  async getAllNave() {
    const response = await api.get('/api/costos/nave');
    return unwrapCollection(response).map(mapCostoNave);
  },

  async saveNave(costos) {
    const payload = Array.isArray(costos) ? costos : [costos];
    const response = await api.put('/api/costos/nave', { costos: payload });
    return unwrapCollection(response).map(mapCostoNave);
  }
};

export default costosService;

