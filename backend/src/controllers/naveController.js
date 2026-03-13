import { asyncHandler } from '../middlewares/asyncHandler.js';
import { sendSuccess, sendError } from '../utils/httpResponses.js';
import {
  searchTransaction,
  normalizeNaveTransaction,
  getPosnetList,
  naveIsConfigured
} from '../services/naveService.js';
import { query } from '../db/index.js';

export const obtenerConfiguracion = asyncHandler(async (_req, res) => {
  const configured = naveIsConfigured();
  const posnets = await getPosnetList();
  return sendSuccess(res, { configured, posnets });
});

export const buscarOperacion = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!id || !id.trim()) {
    return sendError(res, 'Número de operación requerido', 400);
  }

  if (!naveIsConfigured()) {
    return sendError(
      res,
      'Nave no está configurado. Agregá las credenciales en las variables de entorno.',
      503,
      { code: 'NAVE_NOT_CONFIGURED' }
    );
  }

  const rawTransaction = await searchTransaction(id.trim());
  const transaction = normalizeNaveTransaction(rawTransaction);

  if (!transaction) {
    return sendError(res, 'No se pudo procesar la operación de Nave', 404);
  }

  return sendSuccess(res, transaction);
});

export const listarPosnets = asyncHandler(async (_req, res) => {
  const posnets = await getPosnetList();
  return sendSuccess(res, posnets);
});

export const crearPosnet = asyncHandler(async (req, res) => {
  const { nombre, numero_serie, pos_id, id_sucursal } = req.body;

  if (!nombre || !pos_id) {
    return sendError(res, 'Nombre y POS ID son requeridos', 400);
  }

  const [existing] = await query(
    'SELECT id_posnet FROM nave_posnet WHERE pos_id = ? LIMIT 1',
    [pos_id]
  ).catch(() => [[]]);

  if (existing?.pos_id || (Array.isArray(existing) && existing.length > 0)) {
    return sendError(res, 'Ya existe un POS con ese ID', 409);
  }

  const result = await query(
    'INSERT INTO nave_posnet (nombre, numero_serie, pos_id, id_sucursal) VALUES (?, ?, ?, ?)',
    [nombre, numero_serie || null, pos_id, id_sucursal || null]
  );

  return sendSuccess(res, {
    id_posnet: result.insertId,
    nombre,
    numero_serie,
    pos_id,
    id_sucursal
  }, 201);
});

export const verificarOperacionRegistrada = asyncHandler(async (req, res) => {
  const { operacion } = req.params;

  if (!operacion || !operacion.trim()) {
    return sendError(res, 'Número de operación requerido', 400);
  }

  const rows = await query(
    'SELECT id_pago, id_venta, metodo, monto FROM ventas_pago WHERE mp_operacion = ? LIMIT 1',
    [operacion.trim()]
  );

  const yaRegistrada = Array.isArray(rows) && rows.length > 0;

  return sendSuccess(res, {
    registrada: yaRegistrada,
    pago: yaRegistrada ? rows[0] : null
  });
});
