import { asyncHandler } from '../middlewares/asyncHandler.js';
import { sendSuccess } from '../utils/httpResponses.js';
import {
  getAccountInfo,
  getAccountBalance,
  getMovements,
  getAllMovements,
  getMovementById,
  getPOSList,
  getPOSById,
  getAllPOSMovements,
  getStoresList,
  createStore,
  createPOS,
  getPointDevices,
  getPointDeviceById,
  getPointDevicePayments,
  createPaymentLink
} from '../services/mercadoPagoService.js';

/**
 * Obtener información de la cuenta de MercadoPago
 */
export const obtenerCuenta = asyncHandler(async (req, res) => {
  const [accountInfo, balance] = await Promise.all([
    getAccountInfo(),
    getAccountBalance().catch(() => null)
  ]);

  const data = {
    account: accountInfo,
    balance: balance
  };

  return sendSuccess(res, data);
});

/**
 * Obtener todos los movimientos
 */
export const obtenerMovimientos = asyncHandler(async (req, res) => {
  const { limit, offset, getAll, from, to, maxRecords } = req.query;

  console.log(`[MercadoPago Controller] Request recibido - getAll: ${getAll}, limit: ${limit}, maxRecords: ${maxRecords}, from: ${from}, to: ${to}`);

  let data;
  
  if (getAll === 'true') {
    // Obtener todos los movimientos con paginación automática
    // Por defecto: últimos 365 días, máximo 50000 registros
    const limitValue = limit ? Number(limit) : 200; // Usar 200 (máximo por request) para obtener más rápido
    const maxRecordsValue = maxRecords ? Number(maxRecords) : 50000; // Aumentar límite por defecto
    
    // Validar y limpiar parámetros de fecha
    let fromDate = null;
    let toDate = null;
    
    if (from && typeof from === 'string' && from !== 'null' && from !== 'undefined') {
      fromDate = from;
    }
    if (to && typeof to === 'string' && to !== 'null' && to !== 'undefined') {
      toDate = to;
    }
    
    console.log(`[MercadoPago Controller] Llamando getAllMovements con limit: ${limitValue}, maxRecords: ${maxRecordsValue}, from: ${fromDate}, to: ${toDate}`);
    
    data = await getAllMovements({
      limit: limitValue,
      maxRecords: maxRecordsValue,
      from: fromDate,
      to: toDate
    });
    
    console.log(`[MercadoPago Controller] getAllMovements retornó ${data?.results?.length || 0} movimientos`);
  } else {
    // Obtener movimientos con paginación manual
    data = await getMovements({
      limit: limit ? Number(limit) : 100,
      offset: offset ? Number(offset) : 0,
      from: from || null,
      to: to || null
    });
  }

  return sendSuccess(res, data);
});

/**
 * Obtener un movimiento por ID
 */
export const obtenerMovimientoPorId = asyncHandler(async (req, res) => {
  const { id } = req.params;
  
  if (!id) {
    return res.status(400).json({
      success: false,
      message: 'ID de movimiento requerido'
    });
  }

  try {
    const data = await getMovementById(id);
    return sendSuccess(res, data);
  } catch (error) {
    const status = error?.statusCode || 500;
    if (status === 404) {
      return res.status(404).json({
        ok: false,
        error: `No se encontró el pago con ID ${id} en Mercado Pago`
      });
    }
    throw error;
  }
});

/**
 * Obtener lista de POS
 */
export const obtenerPOSList = asyncHandler(async (req, res) => {
  const data = await getPOSList();
  return sendSuccess(res, data);
});

/**
 * Obtener un POS por ID
 */
export const obtenerPOSPorId = asyncHandler(async (req, res) => {
  const { id } = req.params;
  
  if (!id) {
    return res.status(400).json({
      success: false,
      message: 'ID de POS requerido'
    });
  }

  const data = await getPOSById(id);
  return sendSuccess(res, data);
});

/**
 * Obtener movimientos de POS
 */
export const obtenerPOSMovimientos = asyncHandler(async (req, res) => {
  const { userId, from, to, maxRecords } = req.query;

  if (!userId) {
    // Intentar obtener el userId de la información de la cuenta
    const accountInfo = await getAccountInfo();
    const userIdFromAccount = accountInfo?.id;
    
    if (!userIdFromAccount) {
      return res.status(400).json({
        success: false,
        message: 'User ID requerido. Proporciona el parámetro userId o asegúrate de que la cuenta esté configurada correctamente.'
      });
    }

    // Validar y limpiar parámetros de fecha
    let fromDate = null;
    let toDate = null;
    
    if (from && typeof from === 'string' && from !== 'null' && from !== 'undefined') {
      fromDate = from;
    }
    if (to && typeof to === 'string' && to !== 'null' && to !== 'undefined') {
      toDate = to;
    }

    const data = await getAllPOSMovements(userIdFromAccount, {
      from: fromDate,
      to: toDate,
      maxRecords: maxRecords ? Number(maxRecords) : 10000
    });

    return sendSuccess(res, data);
  }

  // Validar y limpiar parámetros de fecha
  let fromDate = null;
  let toDate = null;
  
  if (from && typeof from === 'string' && from !== 'null' && from !== 'undefined') {
    fromDate = from;
  }
  if (to && typeof to === 'string' && to !== 'null' && to !== 'undefined') {
    toDate = to;
  }

  const data = await getAllPOSMovements(userId, {
    from: fromDate,
    to: toDate,
    maxRecords: maxRecords ? Number(maxRecords) : 10000
  });

  return sendSuccess(res, data);
});

/**
 * Obtener lista de tiendas
 */
export const obtenerTiendas = asyncHandler(async (req, res) => {
  const data = await getStoresList();
  return sendSuccess(res, data);
});

/**
 * Crear una tienda
 */
export const crearTienda = asyncHandler(async (req, res) => {
  const data = await createStore(req.body);
  return sendSuccess(res, data, 201);
});

/**
 * Crear un POS
 */
export const crearPOS = asyncHandler(async (req, res) => {
  const data = await createPOS(req.body);
  return sendSuccess(res, data, 201);
});

/**
 * Obtener lista de dispositivos Point físicos
 */
export const obtenerPointDevices = asyncHandler(async (req, res) => {
  const { limit, offset } = req.query;
  const data = await getPointDevices({
    limit: limit ? Number(limit) : 50,
    offset: offset ? Number(offset) : 0
  });
  return sendSuccess(res, data);
});

/**
 * Obtener información de un dispositivo Point específico
 */
export const obtenerPointDevicePorId = asyncHandler(async (req, res) => {
  const { id } = req.params;
  
  if (!id) {
    return res.status(400).json({
      success: false,
      message: 'ID de dispositivo Point requerido'
    });
  }

  const data = await getPointDeviceById(id);
  return sendSuccess(res, data);
});

/**
 * Obtener pagos/transacciones de un dispositivo Point
 */
export const obtenerPointDevicePagos = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { from, to, limit, offset } = req.query;

  if (!id) {
    return res.status(400).json({
      success: false,
      message: 'ID de dispositivo Point requerido'
    });
  }

  // Validar y limpiar parámetros de fecha
  let fromDate = null;
  let toDate = null;
  
  if (from && typeof from === 'string' && from !== 'null' && from !== 'undefined') {
    fromDate = from;
  }
  if (to && typeof to === 'string' && to !== 'null' && to !== 'undefined') {
    toDate = to;
  }

  const data = await getPointDevicePayments(id, {
    from: fromDate,
    to: toDate,
    limit: limit ? Number(limit) : 100,
    offset: offset ? Number(offset) : 0
  });

  return sendSuccess(res, data);
});

/**
 * Crear un link de pago
 */
export const crearLinkPago = asyncHandler(async (req, res) => {
  const { amount, installments, title } = req.body;

  const data = await createPaymentLink({
    amount,
    installments,
    title
  });

  return sendSuccess(res, data, 201);
});

