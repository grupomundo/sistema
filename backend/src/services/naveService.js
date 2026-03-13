import axios from 'axios';
import { AppError } from '../utils/errors.js';
import { query } from '../db/index.js';

const NAVE_API_BASE = 'https://api.navenegocios.ar';
const NAVE_AUTH_URL = 'https://auth.navenegocios.ar/oauth/token';

let cachedToken = null;
let tokenExpiresAt = 0;

const getNaveConfig = () => {
  const clientId = process.env.NAVE_CLIENT_ID || '';
  const clientSecret = process.env.NAVE_CLIENT_SECRET || '';
  const audience = process.env.NAVE_AUDIENCE || 'https://api.navenegocios.ar';
  const storeId = process.env.NAVE_STORE_ID || '';
  return { clientId, clientSecret, audience, storeId };
};

const isConfigured = () => {
  const { clientId, clientSecret } = getNaveConfig();
  return Boolean(clientId && clientSecret);
};

const getAuthToken = async () => {
  if (cachedToken && Date.now() < tokenExpiresAt - 60_000) {
    return cachedToken;
  }

  const { clientId, clientSecret, audience } = getNaveConfig();
  if (!clientId || !clientSecret) {
    throw new AppError(
      'Nave no está configurado. Agregá NAVE_CLIENT_ID y NAVE_CLIENT_SECRET en las variables de entorno.',
      500,
      'NAVE_NOT_CONFIGURED'
    );
  }

  try {
    const response = await axios.post(NAVE_AUTH_URL, {
      grant_type: 'client_credentials',
      client_id: clientId,
      client_secret: clientSecret,
      audience
    }, { timeout: 15_000 });

    cachedToken = response.data.access_token;
    tokenExpiresAt = Date.now() + (response.data.expires_in || 3600) * 1000;
    return cachedToken;
  } catch (error) {
    cachedToken = null;
    tokenExpiresAt = 0;
    const msg = error?.response?.data?.error_description || error?.message || 'Error de autenticación con Nave';
    throw new AppError(msg, 401, 'NAVE_AUTH_ERROR');
  }
};

const naveRequest = async (config) => {
  const token = await getAuthToken();
  try {
    const response = await axios({
      baseURL: NAVE_API_BASE,
      timeout: 20_000,
      ...config,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...(config.headers || {})
      }
    });
    return response.data;
  } catch (error) {
    if (error?.response?.status === 401) {
      cachedToken = null;
      tokenExpiresAt = 0;
    }
    const msg =
      error?.response?.data?.message ||
      error?.response?.data?.error ||
      error?.message ||
      'Error al comunicarse con Nave';
    const status = error?.response?.status || 500;
    throw new AppError(msg, status, 'NAVE_API_ERROR');
  }
};

export const getTransactionById = async (operationId) => {
  if (!operationId) {
    throw new AppError('ID de operación requerido', 400, 'NAVE_MISSING_ID');
  }

  const data = await naveRequest({
    method: 'get',
    url: `/v1/transactions/${operationId}`
  });

  return data;
};

export const getOrderById = async (orderId) => {
  if (!orderId) {
    throw new AppError('ID de orden requerido', 400, 'NAVE_MISSING_ID');
  }

  const data = await naveRequest({
    method: 'get',
    url: `/v1/orders/${orderId}`
  });

  return data;
};

export const searchTransaction = async (operationId) => {
  if (!operationId) {
    throw new AppError('Número de operación requerido', 400, 'NAVE_MISSING_ID');
  }

  try {
    return await getTransactionById(operationId);
  } catch {
    try {
      return await getOrderById(operationId);
    } catch {
      throw new AppError(
        `No se encontró la operación ${operationId} en Nave`,
        404,
        'NAVE_NOT_FOUND'
      );
    }
  }
};

const mapNaveCardBrand = (brand = '') => {
  const b = brand.toLowerCase();
  if (b.includes('visa')) return 'Visa';
  if (b.includes('master')) return 'Mastercard';
  if (b.includes('amex') || b.includes('american')) return 'American Express';
  if (b.includes('naranja')) return 'Naranja';
  if (b.includes('cabal')) return 'Cabal';
  if (b.includes('sucredito') || b.includes('sucrédito')) return 'Sucrédito';
  if (b.includes('maestro')) return 'Maestro';
  return brand || 'Tarjeta';
};

export const normalizeNaveTransaction = (raw) => {
  if (!raw) return null;

  const amount = Number(raw.amount ?? raw.transaction_amount ?? raw.total ?? 0);
  const netAmount = Number(raw.net_amount ?? raw.net_received_amount ?? 0);
  const installments = Number(raw.installments ?? raw.cuotas ?? 1);
  const cardBrand = mapNaveCardBrand(
    raw.card_brand ?? raw.payment_method ?? raw.brand ?? ''
  );
  const status = (raw.status ?? raw.state ?? '').toLowerCase();

  return {
    id: raw.id ?? raw.transaction_id ?? raw.operation_id ?? null,
    status,
    approved: ['approved', 'acreditado', 'aprobado', 'completed'].includes(status),
    amount,
    net_amount: netAmount || null,
    currency: raw.currency ?? 'ARS',
    installments,
    card_brand: cardBrand,
    card_last_four: raw.card_last_four ?? raw.last_four_digits ?? null,
    payment_type: raw.payment_type ?? raw.type ?? null,
    date: raw.date ?? raw.created_at ?? raw.date_created ?? null,
    pos_id: raw.pos_id ?? raw.terminal_id ?? null,
    raw
  };
};

export const getPosnetList = async () => {
  try {
    const rows = await query(
      'SELECT id_posnet, nombre, numero_serie, pos_id, id_sucursal, activo FROM nave_posnet WHERE activo = 1 ORDER BY nombre'
    );
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
};

export const naveIsConfigured = isConfigured;
