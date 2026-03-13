import axios from 'axios';
import { mercadoPagoConfig } from '../config/env.js';
import { AppError } from '../utils/errors.js';

const MP_BASE_URL = 'https://api.mercadopago.com';

// Cliente HTTP para MercadoPago
const mpClient = axios.create({
  baseURL: MP_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Verificar que las credenciales estén configuradas
const ensureCredentials = () => {
  if (!mercadoPagoConfig.accessToken) {
    throw new AppError('Mercado Pago no está configurado correctamente', 500, 'MP_MISSING_TOKEN');
  }
};

// Construir headers con autenticación
const buildHeaders = () => ({
  Authorization: `Bearer ${mercadoPagoConfig.accessToken}`,
  'Content-Type': 'application/json'
});

// Mapear errores de la API de MercadoPago
const mapApiError = (error) => {
  const message =
    error?.response?.data?.message ||
    error?.response?.data?.cause?.[0]?.description ||
    error?.response?.data?.error ||
    error?.message ||
    'Error al comunicarse con Mercado Pago';

  const statusCode = error?.response?.status || 500;
  return new AppError(message, statusCode, 'MP_API_ERROR');
};

// Realizar petición a la API de MercadoPago
const mpRequest = async (config) => {
  ensureCredentials();
  try {
    const response = await mpClient({
      ...config,
      headers: {
        ...buildHeaders(),
        ...config.headers
      }
    });
    return response.data;
  } catch (error) {
    throw mapApiError(error);
  }
};

/**
 * Obtener información de la cuenta de MercadoPago
 */
export const getAccountInfo = async () => {
  return mpRequest({
    method: 'get',
    url: '/users/me'
  });
};

/**
 * Obtener balance de la cuenta
 */
export const getAccountBalance = async () => {
  return mpRequest({
    method: 'get',
    url: '/v1/account/balance'
  });
};

/**
 * Obtener un movimiento específico por ID
 * @param {string|number} paymentId - ID del pago
 */
export const getMovementById = async (paymentId) => {
  if (!paymentId) {
    throw new AppError('ID de pago requerido', 400, 'MP_MISSING_ID');
  }
  
  return mpRequest({
    method: 'get',
    url: `/v1/payments/${paymentId}`
  });
};

/**
 * Obtener lista de todos los POS (Puntos de Venta)
 */
export const getPOSList = async () => {
  return mpRequest({
    method: 'get',
    url: '/pos'
  });
};

/**
 * Obtener lista de tiendas (stores)
 */
export const getStoresList = async () => {
  return mpRequest({
    method: 'get',
    url: '/stores'
  });
};

/**
 * Crear una tienda (store)
 * @param {Object} storeData - Datos de la tienda
 */
export const createStore = async (storeData) => {
  return mpRequest({
    method: 'post',
    url: '/stores',
    data: storeData
  });
};

/**
 * Crear un POS (Punto de Venta)
 * @param {Object} posData - Datos del POS
 */
export const createPOS = async (posData) => {
  return mpRequest({
    method: 'post',
    url: '/pos',
    data: posData
  });
};

/**
 * Obtener lista de dispositivos Point físicos
 * @param {Object} options - Opciones de búsqueda
 * @param {number} options.limit - Límite de resultados (default: 50)
 * @param {number} options.offset - Offset para paginación (default: 0)
 */
export const getPointDevices = async ({ limit = 50, offset = 0 } = {}) => {
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
  const safeOffset = Math.max(Number(offset) || 0, 0);

  return mpRequest({
    method: 'get',
    url: '/point/integration-api/devices',
    params: {
      limit: safeLimit,
      offset: safeOffset
    }
  });
};

/**
 * Obtener información de un dispositivo Point específico
 * @param {string} deviceId - ID del dispositivo Point
 */
export const getPointDeviceById = async (deviceId) => {
  if (!deviceId) {
    throw new AppError('ID de dispositivo Point requerido', 400, 'MP_MISSING_DEVICE_ID');
  }
  
  return mpRequest({
    method: 'get',
    url: `/point/integration-api/devices/${deviceId}`
  });
};

/**
 * Obtener pagos/transacciones de un dispositivo Point
 * @param {string} deviceId - ID del dispositivo Point
 * @param {Object} options - Opciones de búsqueda
 * @param {string} options.from - Fecha de inicio (ISO string)
 * @param {string} options.to - Fecha de fin (ISO string)
 * @param {number} options.limit - Límite de resultados
 * @param {number} options.offset - Offset para paginación
 */
export const getPointDevicePayments = async (deviceId, { from = null, to = null, limit = 100, offset = 0 } = {}) => {
  if (!deviceId) {
    throw new AppError('ID de dispositivo Point requerido', 400, 'MP_MISSING_DEVICE_ID');
  }

  const params = {
    limit: Math.min(Math.max(Number(limit) || 100, 1), 200),
    offset: Math.max(Number(offset) || 0, 0)
  };

  if (from) {
    params.date_from = from;
  }
  if (to) {
    params.date_to = to;
  }

  return mpRequest({
    method: 'get',
    url: `/point/integration-api/devices/${deviceId}/payment-intents`,
    params
  });
};

/**
 * Crear un link de pago (preferencia de checkout)
 * @param {Object} payload - Datos del link
 * @param {number} payload.amount - Monto a cobrar
 * @param {number} payload.installments - Cantidad máxima de cuotas
 * @param {string} payload.title - Concepto/título del cobro
 */
export const createPaymentLink = async ({ amount, installments, title }) => {
  const safeAmount = Number(amount);
  const safeInstallments = Number(installments);
  const safeTitle = typeof title === 'string' ? title.trim().slice(0, 256) : '';
  const itemTitle = safeTitle || 'Cobro';

  if (!Number.isFinite(safeAmount) || safeAmount <= 0) {
    throw new AppError('Monto inválido para generar el link de pago', 400, 'MP_INVALID_AMOUNT');
  }

  if (!Number.isFinite(safeInstallments) || safeInstallments < 1 || safeInstallments > 24) {
    throw new AppError('Cantidad de cuotas inválida (1-24)', 400, 'MP_INVALID_INSTALLMENTS');
  }

  const data = {
    items: [
      {
        title: itemTitle,
        quantity: 1,
        currency_id: 'ARS',
        unit_price: Number(safeAmount.toFixed(2))
      }
    ],
    payment_methods: {
      installments: safeInstallments
    }
  };

  return mpRequest({
    method: 'post',
    url: '/checkout/preferences',
    data
  });
};

/**
 * Obtener información de un POS específico
 * @param {string|number} posId - ID del POS
 */
export const getPOSById = async (posId) => {
  if (!posId) {
    throw new AppError('ID de POS requerido', 400, 'MP_MISSING_POS_ID');
  }
  
  return mpRequest({
    method: 'get',
    url: `/pos/${posId}`
  });
};

/**
 * Obtener órdenes/movimientos de un POS específico
 * @param {string|number} userId - ID del usuario
 * @param {string} externalPosId - ID externo del POS
 * @param {Object} options - Opciones de búsqueda
 * @param {string} options.from - Fecha de inicio (ISO string)
 * @param {string} options.to - Fecha de fin (ISO string)
 * @param {number} options.limit - Límite de resultados
 * @param {number} options.offset - Offset para paginación
 */
export const getPOSOrders = async (userId, externalPosId, { from = null, to = null, limit = 100, offset = 0 } = {}) => {
  if (!userId || !externalPosId) {
    throw new AppError('User ID y External POS ID requeridos', 400, 'MP_MISSING_POS_PARAMS');
  }

  const params = {
    limit: Math.min(Math.max(Number(limit) || 100, 1), 200),
    offset: Math.max(Number(offset) || 0, 0)
  };

  if (from) {
    params.date_from = from;
  }
  if (to) {
    params.date_to = to;
  }

  return mpRequest({
    method: 'get',
    url: `/instore/qr/seller/collectors/${userId}/pos/${externalPosId}/orders`,
    params
  });
};

/**
 * Obtener todos los movimientos de POS con paginación automática
 * @param {string|number} userId - ID del usuario
 * @param {Object} options - Opciones de búsqueda
 */
export const getAllPOSMovements = async (userId, { from = null, to = null, maxRecords = 10000 } = {}) => {
  if (!userId) {
    throw new AppError('User ID requerido', 400, 'MP_MISSING_USER_ID');
  }

  // Primero obtener la lista de POS
  const posList = await getPOSList();
  const posArray = Array.isArray(posList) ? posList : (posList?.results || []);
  
  if (posArray.length === 0) {
    return {
      results: [],
      pos: [],
      paging: { total: 0, fetched: 0 }
    };
  }

  // Obtener órdenes de todos los POS
  const allOrders = [];
  const posInfo = [];

  for (const pos of posArray) {
    try {
      const externalPosId = pos.external_id || pos.id;
      let currentOffset = 0;
      let hasMore = true;
      const maxRecordsSafe = Math.min(Math.max(Number(maxRecords) || 10000, 1), 50000);

      while (hasMore && allOrders.length < maxRecordsSafe) {
        const response = await getPOSOrders(userId, externalPosId, {
          from,
          to,
          limit: 200,
      offset: currentOffset
    });

        const orders = response?.results || response || [];
        const ordersArray = Array.isArray(orders) ? orders : [];

        if (ordersArray.length === 0) {
          hasMore = false;
        } else {
          // Agregar información del POS a cada orden
          const ordersWithPOS = ordersArray.map(order => ({
            ...order,
            pos_id: pos.id,
            pos_name: pos.name || externalPosId,
            pos_external_id: externalPosId
          }));
          allOrders.push(...ordersWithPOS);
          currentOffset += 200;
        }

        if (ordersArray.length < 200 || allOrders.length >= maxRecordsSafe) {
          hasMore = false;
        }
      }

      posInfo.push({
        id: pos.id,
        name: pos.name || externalPosId,
        external_id: externalPosId,
        orders_count: allOrders.filter(o => o.pos_id === pos.id).length
      });
    } catch (error) {
      console.error(`[MercadoPago] Error obteniendo órdenes del POS ${pos.id}:`, error.message);
      // Continuar con el siguiente POS
    }
  }

  // Ordenar por fecha (más recientes primero)
  allOrders.sort((a, b) => {
    const dateA = new Date(a.date_created || a.created_at || 0);
    const dateB = new Date(b.date_created || b.created_at || 0);
    return dateB - dateA;
  });

  return {
    results: allOrders,
    pos: posInfo,
    paging: {
      total: allOrders.length,
      fetched: allOrders.length
    }
  };
};

/**
 * Obtener todos los movimientos (pagos)
 * @param {Object} options - Opciones de búsqueda
 * @param {string} options.sort - Campo para ordenar (default: 'date_last_updated')
 * @param {string} options.criteria - Criterio de orden (default: 'desc')
 * @param {number} options.limit - Límite de resultados por página (default: 100, max: 200)
 * @param {number} options.offset - Offset para paginación (default: 0)
 * @param {Date|string} options.from - Fecha de inicio (ISO string o Date)
 * @param {Date|string} options.to - Fecha de fin (ISO string o Date)
 */
export const getMovements = async ({ 
  sort = 'date_last_updated', 
  criteria = 'desc', 
  limit = 100, 
  offset = 0,
  from = null,
  to = null
} = {}) => {
  // Asegurar que limit esté entre 1 y 200
  const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 200);
  const safeOffset = Math.max(Number(offset) || 0, 0);

  // Construir parámetros de fecha
  const params = {
    sort,
    criteria,
    limit: safeLimit,
    offset: safeOffset
  };

  // Si se proporcionan fechas, agregar filtro de rango
  if (from || to) {
    params.range = 'date_last_updated';
    if (from) {
      const fromDate = from instanceof Date ? from : new Date(from);
      if (!isNaN(fromDate.getTime())) {
        params.begin_date = fromDate.toISOString();
      }
    }
    if (to) {
      const toDate = to instanceof Date ? to : new Date(to);
      if (!isNaN(toDate.getTime())) {
        params.end_date = toDate.toISOString();
      }
    }
  }

  return mpRequest({
    method: 'get',
    url: '/v1/payments/search',
    params
  });
};

/**
 * Obtener movimientos con paginación automática para obtener todos
 * @param {Object} options - Opciones de búsqueda
 * @param {number} options.limit - Límite por página (default: 100)
 * @param {number} options.maxRecords - Máximo de registros a obtener (default: 10000, max: 50000)
 * @param {Date|string} options.from - Fecha de inicio (ISO string o Date). Si no se proporciona, usa últimos 365 días
 * @param {Date|string} options.to - Fecha de fin (ISO string o Date). Si no se proporciona, usa fecha actual
 */
export const getAllMovements = async ({ 
  limit = 100, 
  maxRecords = 10000,
  from = null,
  to = null
} = {}) => {
  const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 200);
  const maxRecordsSafe = Math.min(Math.max(Number(maxRecords) || 10000, 1), 50000);

  // Si no se proporciona fecha de inicio, usar últimos 365 días por defecto
  let fromDate = null;
  let toDate = null;

  // Procesar fecha de inicio
  if (from) {
    if (typeof from === 'string') {
      fromDate = new Date(from);
    } else if (from instanceof Date) {
      fromDate = from;
    }
    // Validar que la fecha sea válida
    if (!fromDate || isNaN(fromDate.getTime())) {
      fromDate = null;
    }
  }

  // Si no hay fecha de inicio válida, usar últimos 365 días por defecto
  if (!fromDate) {
    fromDate = new Date();
    fromDate.setDate(fromDate.getDate() - 365); // Últimos 365 días
  }

  // Procesar fecha de fin
  if (to) {
    if (typeof to === 'string') {
      toDate = new Date(to);
    } else if (to instanceof Date) {
      toDate = to;
    }
    // Validar que la fecha sea válida
    if (!toDate || isNaN(toDate.getTime())) {
      toDate = new Date(); // Usar fecha actual si es inválida
    }
  } else {
    toDate = new Date(); // Usar fecha actual por defecto
  }

  let allMovements = [];
  let currentOffset = 0;
  let hasMore = true;
  let consecutiveEmptyBatches = 0;
  let maxIterations = Math.ceil(maxRecordsSafe / safeLimit) + 20; // Límite de seguridad para evitar loops infinitos
  let iterations = 0;

  console.log(`[MercadoPago] Iniciando obtención de movimientos. Límite por batch: ${safeLimit}, Máximo total: ${maxRecordsSafe}, Desde: ${fromDate.toISOString()}, Hasta: ${toDate.toISOString()}`);

  while (hasMore && allMovements.length < maxRecordsSafe && iterations < maxIterations) {
    iterations++;
    
    try {
      const response = await getMovements({
        limit: safeLimit,
        offset: currentOffset,
        from: fromDate,
        to: toDate
      });

      const results = response?.results || [];
      const paging = response?.paging || {};
      const totalFromAPI = paging.total || 0;
      
      console.log(`[MercadoPago] Batch ${iterations}: Obtenidos ${results.length} resultados, Offset: ${currentOffset}, Total según API: ${totalFromAPI}, Acumulado: ${allMovements.length}`);
      
      // Si no hay resultados en este batch
      if (results.length === 0) {
        consecutiveEmptyBatches++;
        console.log(`[MercadoPago] Batch vacío ${consecutiveEmptyBatches}/2`);
        // Si tenemos 2 batches vacíos consecutivos, asumir que no hay más datos
        if (consecutiveEmptyBatches >= 2) {
          console.log(`[MercadoPago] Deteniendo: 2 batches vacíos consecutivos`);
          hasMore = false;
          break;
        }
        // Continuar al siguiente offset aunque esté vacío
        currentOffset += safeLimit;
        continue;
      }
      
      // Si hay resultados, agregarlos
      consecutiveEmptyBatches = 0;
      allMovements = [...allMovements, ...results];
      const fetched = allMovements.length;

      // Verificar si alcanzamos el límite máximo
      if (fetched >= maxRecordsSafe) {
        console.log(`[MercadoPago] Deteniendo: Límite máximo alcanzado (${fetched})`);
        hasMore = false;
        break;
      }

      // Si el total de la API es confiable y ya obtuvimos todos, parar
      // Pero solo si el total es mayor que 0 y menor o igual a nuestro límite
      if (totalFromAPI > 0 && totalFromAPI <= maxRecordsSafe && fetched >= totalFromAPI) {
        console.log(`[MercadoPago] Deteniendo: Todos los registros obtenidos (${fetched}/${totalFromAPI})`);
        hasMore = false;
        break;
      }

      // Si obtuvimos menos resultados que el límite solicitado, es probablemente el final
      // Pero hacer una verificación adicional: intentar un batch más si es el primer batch con menos resultados
      if (results.length < safeLimit) {
        // Si es el primer batch con menos resultados, intentar uno más para estar seguros
        if (iterations === 1 || allMovements.length < safeLimit) {
          console.log(`[MercadoPago] Primer batch con menos resultados, intentando uno más...`);
          currentOffset += safeLimit;
          continue;
        }
        console.log(`[MercadoPago] Deteniendo: Menos resultados que el límite (${results.length} < ${safeLimit})`);
        hasMore = false;
        break;
      }

      // Si obtuvimos exactamente el límite o más, puede haber más, continuar
      currentOffset += safeLimit;
    } catch (error) {
      console.error(`[MercadoPago] Error en batch ${iterations}:`, error.message);
      // Si hay un error, intentar continuar con el siguiente offset
      currentOffset += safeLimit;
      consecutiveEmptyBatches++;
      if (consecutiveEmptyBatches >= 3) {
        console.log(`[MercadoPago] Deteniendo: Demasiados errores consecutivos`);
        hasMore = false;
        break;
      }
    }
  }

  console.log(`[MercadoPago] Finalizado: ${allMovements.length} movimientos obtenidos en ${iterations} iteraciones`);

  return {
    results: allMovements,
    paging: {
      total: allMovements.length,
      fetched: allMovements.length
    },
    dateRange: {
      from: fromDate.toISOString(),
      to: toDate.toISOString()
    }
  };
};

