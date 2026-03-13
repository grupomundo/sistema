import api from './api';

/**
 * Obtener información de la cuenta de MercadoPago
 */
export const getAccount = async () => {
  const response = await api.get('/api/mercadopago/account');
  return response?.data || response;
};

/**
 * Obtener todos los movimientos
 * @param {Object} params - Parámetros opcionales
 * @param {boolean} params.getAll - Si es true, obtiene todos los movimientos
 * @param {number} params.limit - Límite de resultados por página
 * @param {number} params.offset - Offset para paginación
 * @param {string} params.from - Fecha de inicio (ISO string)
 * @param {string} params.to - Fecha de fin (ISO string)
 * @param {number} params.maxRecords - Máximo de registros a obtener
 */
export const getMovements = async (params = {}) => {
  // Convertir el objeto params a query string parameters
  const queryParams = {};
  if (params.getAll !== undefined) {
    queryParams.getAll = params.getAll === true ? 'true' : 'false';
  }
  if (params.limit !== undefined) {
    queryParams.limit = params.limit;
  }
  if (params.offset !== undefined) {
    queryParams.offset = params.offset;
  }
  if (params.from !== undefined && params.from !== null) {
    queryParams.from = params.from;
  }
  if (params.to !== undefined && params.to !== null) {
    queryParams.to = params.to;
  }
  if (params.maxRecords !== undefined) {
    queryParams.maxRecords = params.maxRecords;
  }
  
  const response = await api.get('/api/mercadopago/movements', queryParams);
  return response?.data || response;
};

/**
 * Obtener un movimiento por ID
 * @param {string|number} id - ID del movimiento
 */
export const getMovementById = async (id) => {
  const response = await api.get(`/api/mercadopago/movements/${id}`);
  return response?.data || response;
};

/**
 * Obtener lista de POS
 */
export const getPOSList = async () => {
  const response = await api.get('/api/mercadopago/pos');
  return response?.data || response;
};

/**
 * Obtener movimientos de POS
 * @param {Object} params - Parámetros opcionales
 * @param {string} params.userId - ID del usuario (opcional, se obtiene de la cuenta)
 * @param {string} params.from - Fecha de inicio (ISO string)
 * @param {string} params.to - Fecha de fin (ISO string)
 * @param {number} params.maxRecords - Máximo de registros a obtener
 */
export const getPOSMovements = async (params = {}) => {
  const queryParams = {};
  if (params.userId !== undefined) {
    queryParams.userId = params.userId;
  }
  if (params.from !== undefined && params.from !== null) {
    queryParams.from = params.from;
  }
  if (params.to !== undefined && params.to !== null) {
    queryParams.to = params.to;
  }
  if (params.maxRecords !== undefined) {
    queryParams.maxRecords = params.maxRecords;
  }
  
  const response = await api.get('/api/mercadopago/pos/movements', queryParams);
  return response?.data || response;
};

/**
 * Obtener lista de dispositivos Point físicos
 * @param {Object} params - Parámetros opcionales
 * @param {number} params.limit - Límite de resultados
 * @param {number} params.offset - Offset para paginación
 */
export const getPointDevices = async (params = {}) => {
  const queryParams = {};
  if (params.limit !== undefined) {
    queryParams.limit = params.limit;
  }
  if (params.offset !== undefined) {
    queryParams.offset = params.offset;
  }
  
  const response = await api.get('/api/mercadopago/point/devices', queryParams);
  return response?.data || response;
};

/**
 * Obtener información de un dispositivo Point específico
 * @param {string} deviceId - ID del dispositivo Point
 */
export const getPointDeviceById = async (deviceId) => {
  const response = await api.get(`/api/mercadopago/point/devices/${deviceId}`);
  return response?.data || response;
};

/**
 * Obtener pagos/transacciones de un dispositivo Point
 * @param {string} deviceId - ID del dispositivo Point
 * @param {Object} params - Parámetros opcionales
 * @param {string} params.from - Fecha de inicio (ISO string)
 * @param {string} params.to - Fecha de fin (ISO string)
 * @param {number} params.limit - Límite de resultados
 * @param {number} params.offset - Offset para paginación
 */
export const getPointDevicePayments = async (deviceId, params = {}) => {
  const queryParams = {};
  if (params.from !== undefined && params.from !== null) {
    queryParams.from = params.from;
  }
  if (params.to !== undefined && params.to !== null) {
    queryParams.to = params.to;
  }
  if (params.limit !== undefined) {
    queryParams.limit = params.limit;
  }
  if (params.offset !== undefined) {
    queryParams.offset = params.offset;
  }
  
  const response = await api.get(`/api/mercadopago/point/devices/${deviceId}/payments`, queryParams);
  return response?.data || response;
};

/**
 * Crear un link de pago
 * @param {Object} payload
 * @param {number} payload.amount - Monto a cobrar
 * @param {number} payload.installments - Cantidad máxima de cuotas
 * @param {string} payload.title - Concepto/título del cobro
 */
export const createPaymentLink = async (payload) => {
  const response = await api.post('/api/mercadopago/payment-link', payload);
  return response?.data || response;
};

const mercadoPagoService = {
  getAccount,
  getMovements,
  getMovementById,
  getPOSList,
  getPOSMovements,
  getPointDevices,
  getPointDeviceById,
  getPointDevicePayments,
  createPaymentLink
};

export default mercadoPagoService;

