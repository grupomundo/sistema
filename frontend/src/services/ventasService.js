import api from './api';

const mapItem = item => ({
  id_detalle: item?.id_detalle ?? item?.id,
  tipo: item?.tipo ?? item?.tipo_item ?? null,
  id_item: item?.id_item ?? item?.referencia ?? null,
  descripcion: item?.descripcion ?? null,
  cantidad:
    item?.cantidad !== undefined && item?.cantidad !== null ? Number(item.cantidad) : null,
  precio:
    item?.precio !== undefined && item?.precio !== null
      ? Number(item.precio)
      : item?.precio_unitario ?? null,
  moneda: item?.moneda ?? 'USD',
});

const mapPago = pago => ({
  id_pago: pago?.id_pago ?? pago?.id,
  metodo: pago?.metodo ?? pago?.metodo_pago ?? '',
  monto:
    pago?.monto !== undefined && pago?.monto !== null ? Number(pago.monto) : null,
  moneda: pago?.moneda ?? 'USD',
  id_caja: pago?.id_caja ?? null,
  tarjeta: pago?.tarjeta ?? '',
  cantidad_cuotas: pago?.cantidad_cuotas ?? null,
  precio_sin_impuestos: pago?.precio_sin_impuestos ?? null,
  mp_operacion: pago?.mp_operacion ?? pago?.numero_operacion_mp ?? null,
  fecha: pago?.fecha ?? null,
  notas: pago?.notas ?? null,
});

const mapVenta = raw => {
  if (!raw) return null;
  return {
    id_venta: raw.id_venta ?? raw.id,
    id_sucursal: raw.id_sucursal ?? raw.sucursal?.id_sucursal ?? null,
    id_cliente: raw.id_cliente ?? raw.cliente?.id_cliente ?? null,
    estado_venta: raw.estado_venta ?? 'pendiente',
    total: raw.total !== undefined && raw.total !== null ? Number(raw.total) : 0,
    cotizacion:
      raw.cotizacion !== undefined && raw.cotizacion !== null ? Number(raw.cotizacion) : null,
    fecha: raw.fecha ?? null,
    tipo: raw.tipo ?? null,
    plan_canje: raw.plan_canje ?? null,
    sucursal: raw.sucursal ?? null,
    cliente: raw.cliente ?? null,
    items: Array.isArray(raw.items) ? raw.items.map(mapItem) : [],
    pagos: Array.isArray(raw.pagos) ? raw.pagos.map(mapPago) : [],
  };
};

const normalizeCollection = payload => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
};

const ventasService = {
  async getAll(params = {}) {
    const response = await api.get('/api/ventas', params);
    return normalizeCollection(response).map(mapVenta);
  },

  async getById(id_venta) {
    const response = await api.get(`/api/ventas/${id_venta}`);
    return mapVenta(response?.data ?? response);
  },

  async getBySucursal(id_sucursal) {
    const response = await api.get(`/api/ventas/sucursal/${id_sucursal}`);
    return normalizeCollection(response).map(mapVenta);
  },

  async create(payload) {
    const response = await api.post('/api/ventas', payload);
    return mapVenta(response?.data ?? response);
  },

  async update(id_venta, payload) {
    const response = await api.put(`/api/ventas/${id_venta}`, payload);
    return mapVenta(response?.data ?? response);
  },

  async remove(id_venta) {
    return api.delete(`/api/ventas/${id_venta}`);
  },

  async getEstadisticasIphones(params = {}) {
    const response = await api.get('/api/ventas/estadisticas-iphones', params);
    return normalizeCollection(response);
  },

  async getEstadisticasEquipos(params = {}) {
    const response = await api.get('/api/ventas/estadisticas-equipos', params);
    return normalizeCollection(response);
  },
};

export default ventasService;
