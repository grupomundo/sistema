import api from './api';

const mapServicio = raw => {
  if (!raw) return null;
  return {
    id_servicio: raw.id_servicio ?? raw.id,
    id_sucursal: raw.id_sucursal ?? null,
    sucursal_nombre: raw.sucursal_nombre ?? '',
    id_equipo: raw.id_equipo ?? null,
    id_item: raw.id_item ?? null,
    id_cliente: raw.id_cliente ?? null,
    cliente_nombre: raw.cliente_nombre ?? '',
    cliente_apellido: raw.cliente_apellido ?? '',
    cliente_telefono: raw.cliente_telefono ?? '',
    id_venta: raw.id_venta ?? null,
    id_garantia: raw.id_garantia ?? null,
    modelo: raw.modelo ?? '',
    color: raw.color ?? '',
    almacenamiento: raw.almacenamiento ?? '',
    bateria: raw.bateria ?? '',
    imei: raw.imei ?? '',
    usado_sellado: raw.usado_sellado ?? 'Usado',
    estado: raw.estado ?? 'pendiente',
    tipo_servicio: raw.tipo_servicio ?? 'externo',
    origen_ingreso: raw.origen_ingreso ?? 'externo',
    observacion_inicial: raw.observacion_inicial ?? '',
    diagnostico: raw.diagnostico ?? '',
    detalle_reparacion: raw.detalle_reparacion ?? '',
    detalles: raw.detalles ?? '',
    costo_trabajo:
      raw.costo_trabajo !== undefined && raw.costo_trabajo !== null
        ? Number(raw.costo_trabajo)
        : null,
    precio_cobro:
      raw.precio_cobro !== undefined && raw.precio_cobro !== null
        ? Number(raw.precio_cobro)
        : null,
    fecha_ingreso: raw.fecha_ingreso ?? null,
    fecha_trabajo: raw.fecha_trabajo ?? null,
    fecha_finalizacion: raw.fecha_finalizacion ?? null,
    id_sucursal_destino: raw.id_sucursal_destino ?? null,
    sucursal_destino_nombre: raw.sucursal_destino_nombre ?? ''
  };
};

const normalizeCollection = payload => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
};

const mapObservacion = raw => ({
  id_observacion: raw?.id_observacion ?? raw?.id ?? null,
  id_servicio: raw?.id_servicio ?? null,
  id_usuario: raw?.id_usuario ?? null,
  usuario_nombre: raw?.usuario_nombre ?? '',
  observacion: raw?.observacion ?? '',
  fecha_hora: raw?.fecha_hora ?? null,
  orden: raw?.orden ?? null
});

const servicioTecnicoService = {
  async getAll(params = {}) {
    const response = await api.get('/api/servicio-tecnico', params);
    return normalizeCollection(response).map(mapServicio);
  },

  async getById(id_servicio) {
    if (!id_servicio) throw new Error('Debe indicar el servicio');
    const response = await api.get(`/api/servicio-tecnico/${id_servicio}`);
    return mapServicio(response?.data ?? response);
  },

  async create(payload) {
    const storedSucursalId = localStorage.getItem('id_sucursal');
    const safeSucursalId = storedSucursalId ? Number(storedSucursalId) : null;
    const requestPayload =
      payload && safeSucursalId
        ? { ...payload, id_sucursal: payload.id_sucursal ?? safeSucursalId }
        : payload;
    const response = await api.post('/api/servicio-tecnico', requestPayload);
    return mapServicio(response?.data ?? response);
  },

  async createDesdeEquipo(payload) {
    const storedSucursalId = localStorage.getItem('id_sucursal');
    const safeSucursalId = storedSucursalId ? Number(storedSucursalId) : null;
    const requestPayload =
      payload && safeSucursalId
        ? { ...payload, id_sucursal: payload.id_sucursal ?? safeSucursalId }
        : payload;
    const response = await api.post('/api/servicio-tecnico/desde-equipo', requestPayload);
    return mapServicio(response?.data ?? response);
  },

  async update(id_servicio, payload) {
    const response = await api.put(`/api/servicio-tecnico/${id_servicio}`, payload);
    return mapServicio(response?.data ?? response);
  },

  async remove(id_servicio) {
    return api.delete(`/api/servicio-tecnico/${id_servicio}`);
  },

  async updateEstado(id_servicio, estado) {
    const response = await api.patch(`/api/servicio-tecnico/${id_servicio}/estado`, { estado });
    return mapServicio(response?.data ?? response);
  },

  async getObservaciones(id_servicio) {
    const response = await api.get(`/api/servicio-tecnico/${id_servicio}/observaciones`);
    return normalizeCollection(response).map(mapObservacion);
  },

  async addObservacion(id_servicio, observacion) {
    const response = await api.post(`/api/servicio-tecnico/${id_servicio}/observaciones`, {
      observacion
    });
    return mapObservacion(response?.data ?? response);
  },

  async finalizar(id_servicio, payload) {
    const response = await api.post(`/api/servicio-tecnico/${id_servicio}/finalizar`, payload);
    return mapServicio(response?.data ?? response);
  }
};

export default servicioTecnicoService;
