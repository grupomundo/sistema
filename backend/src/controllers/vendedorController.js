import { asyncHandler } from '../middlewares/asyncHandler.js';
import {
  listarVendedoresService,
  obtenerVendedorService,
  crearVendedorService,
  actualizarVendedorService,
  eliminarVendedorService
} from '../services/vendedorService.js';
import { validationError } from '../utils/errors.js';
import { sendSuccess } from '../utils/httpResponses.js';

const toPositiveInt = value => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

export const listarVendedores = asyncHandler(async (req, res) => {
  const idSucursal = toPositiveInt(req.query?.id_sucursal ?? req.query?.sucursal);
  const vendedores = await listarVendedoresService({
    id_sucursal: idSucursal ?? undefined
  });
  return sendSuccess(res, vendedores);
});

export const obtenerVendedor = asyncHandler(async (req, res) => {
  const idVendedor = toPositiveInt(req.params?.id_vendedor ?? req.params?.id);
  if (!idVendedor) {
    throw validationError('id_vendedor inválido');
  }
  const vendedor = await obtenerVendedorService(idVendedor);
  return sendSuccess(res, vendedor);
});

export const crearVendedor = asyncHandler(async (req, res) => {
  const vendedor = await crearVendedorService(req.body);
  return sendSuccess(res, vendedor, 201);
});

export const actualizarVendedor = asyncHandler(async (req, res) => {
  const idVendedor = toPositiveInt(req.params?.id_vendedor ?? req.params?.id);
  if (!idVendedor) {
    throw validationError('id_vendedor inválido');
  }
  const vendedor = await actualizarVendedorService(idVendedor, req.body);
  return sendSuccess(res, vendedor);
});

export const eliminarVendedor = asyncHandler(async (req, res) => {
  const idVendedor = toPositiveInt(req.params?.id_vendedor ?? req.params?.id);
  if (!idVendedor) {
    throw validationError('id_vendedor inválido');
  }
  const vendedor = await eliminarVendedorService(idVendedor);
  return sendSuccess(res, vendedor);
});



