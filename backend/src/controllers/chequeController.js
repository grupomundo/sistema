import { asyncHandler } from '../middlewares/asyncHandler.js';
import {
  actualizarChequeService,
  crearChequeService,
  eliminarChequeService,
  listarChequesService,
  obtenerChequeService
} from '../services/chequeService.js';
import { esAdmin } from '../services/usuarioService.js';
import { sendSuccess } from '../utils/httpResponses.js';
import { forbidden, validationError } from '../utils/errors.js';

const toPositiveInt = value => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

const toNumber = value => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const toBoolean = value => {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === 1;
  const normalized = String(value).trim().toLowerCase();
  if (['true', '1', 'si', 'sí'].includes(normalized)) return true;
  if (['false', '0', 'no'].includes(normalized)) return false;
  return null;
};

const sanitizeString = value => {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const trimmed = String(value).trim();
  return trimmed || null;
};

const assertRequired = (value, message) => {
  if (value === undefined || value === null || value === '') {
    throw validationError(message);
  }
};

export const listarCheques = asyncHandler(async (req, res) => {
  const requestedSucursal = toPositiveInt(req.query?.id_sucursal);
  const idSucursal = esAdmin(req.user) ? requestedSucursal ?? null : req.user?.id_sucursal;
  const cheques = await listarChequesService({ id_sucursal: idSucursal });
  return sendSuccess(res, cheques);
});

export const obtenerCheque = asyncHandler(async (req, res) => {
  const idCheque = toPositiveInt(req.params?.id_cheque ?? req.params?.id);
  if (!idCheque) {
    throw validationError('id_cheque inválido');
  }
  const cheque = await obtenerChequeService(idCheque);
  if (!esAdmin(req.user) && cheque.id_sucursal !== req.user?.id_sucursal) {
    throw forbidden('No autorizado para ver este cheque');
  }
  return sendSuccess(res, cheque);
});

export const crearCheque = asyncHandler(async (req, res) => {
  const idSucursal = esAdmin(req.user)
    ? toPositiveInt(req.body?.id_sucursal) ?? req.user?.id_sucursal
    : req.user?.id_sucursal;
  if (!idSucursal) {
    throw validationError('Debe indicar la sucursal');
  }

  const emisor = sanitizeString(req.body?.emisor);
  const numeroCuentaEmisora = sanitizeString(req.body?.numero_cuenta_emisora);
  const entidadEmisora = sanitizeString(req.body?.entidad_emisora);
  const fechaEmision = sanitizeString(req.body?.fecha_emision);
  const diferido = toBoolean(req.body?.diferido);
  const fechaCobro = sanitizeString(req.body?.fecha_cobro);
  const cobrador = sanitizeString(req.body?.cobrador);
  const moneda = sanitizeString(req.body?.moneda) ?? 'ARS';
  const monto = toNumber(req.body?.monto);

  assertRequired(emisor, 'El emisor es obligatorio');
  assertRequired(numeroCuentaEmisora, 'El número de cuenta emisora es obligatorio');
  assertRequired(entidadEmisora, 'La entidad emisora es obligatoria');
  assertRequired(fechaEmision, 'La fecha de emisión es obligatoria');

  if (diferido === null) {
    throw validationError('El campo diferido es obligatorio y debe ser booleano');
  }

  if (diferido && !fechaCobro) {
    throw validationError('La fecha de cobro es obligatoria para cheques diferidos');
  }

  if (!['ARS', 'USD'].includes(moneda)) {
    throw validationError('La moneda debe ser ARS o USD');
  }

  if (monto === null || monto < 0) {
    throw validationError('El monto es obligatorio y debe ser mayor o igual a 0');
  }

  const payload = {
    id_sucursal: idSucursal,
    emisor,
    numero_cuenta_emisora: numeroCuentaEmisora,
    entidad_emisora: entidadEmisora,
    fecha_emision: fechaEmision,
    diferido,
    fecha_cobro: fechaCobro,
    cobrador,
    moneda,
    monto,
    archivo: req.file?.filename ?? sanitizeString(req.body?.archivo)
  };

  const cheque = await crearChequeService(payload);
  return sendSuccess(res, cheque, 201);
});

export const actualizarCheque = asyncHandler(async (req, res) => {
  const idCheque = toPositiveInt(req.params?.id_cheque ?? req.params?.id);
  if (!idCheque) {
    throw validationError('id_cheque inválido');
  }

  const existente = await obtenerChequeService(idCheque);
  if (!esAdmin(req.user) && existente.id_sucursal !== req.user?.id_sucursal) {
    throw forbidden('No autorizado para modificar este cheque');
  }

  const payload = {
    id_sucursal: esAdmin(req.user) ? toPositiveInt(req.body?.id_sucursal) : undefined,
    emisor: sanitizeString(req.body?.emisor),
    numero_cuenta_emisora: sanitizeString(req.body?.numero_cuenta_emisora),
    entidad_emisora: sanitizeString(req.body?.entidad_emisora),
    fecha_emision: sanitizeString(req.body?.fecha_emision),
    diferido: req.body?.diferido !== undefined ? toBoolean(req.body?.diferido) : undefined,
    fecha_cobro: sanitizeString(req.body?.fecha_cobro),
    cobrador: sanitizeString(req.body?.cobrador),
    moneda: sanitizeString(req.body?.moneda),
    monto: req.body?.monto !== undefined ? toNumber(req.body?.monto) : undefined,
    archivo: req.file?.filename ?? (Object.prototype.hasOwnProperty.call(req.body ?? {}, 'archivo')
      ? sanitizeString(req.body?.archivo)
      : undefined)
  };

  if (payload.diferido === null) {
    throw validationError('El campo diferido debe ser booleano');
  }

  if (payload.moneda && !['ARS', 'USD'].includes(payload.moneda)) {
    throw validationError('La moneda debe ser ARS o USD');
  }

  if (payload.monto !== undefined && (payload.monto === null || payload.monto < 0)) {
    throw validationError('El monto debe ser mayor o igual a 0');
  }

  const cheque = await actualizarChequeService(idCheque, payload);
  return sendSuccess(res, cheque);
});

export const eliminarCheque = asyncHandler(async (req, res) => {
  const idCheque = toPositiveInt(req.params?.id_cheque ?? req.params?.id);
  if (!idCheque) {
    throw validationError('id_cheque inválido');
  }
  const cheque = await obtenerChequeService(idCheque);
  if (!esAdmin(req.user) && cheque.id_sucursal !== req.user?.id_sucursal) {
    throw forbidden('No autorizado para eliminar este cheque');
  }
  const resultado = await eliminarChequeService(idCheque);
  return sendSuccess(res, resultado);
});
