import { asyncHandler } from '../middlewares/asyncHandler.js';
import {
  actualizarSucursalService,
  crearSucursalService,
  eliminarSucursalService,
  listarSucursalesService,
  obtenerSucursalService
} from '../services/sucursalService.js';
import { sendSuccess } from '../utils/httpResponses.js';

export const listarSucursales = asyncHandler(async (_req, res) => {
  const sucursales = await listarSucursalesService();
  return sendSuccess(res, sucursales);
});

export const obtenerSucursal = asyncHandler(async (req, res) => {
  const sucursal = await obtenerSucursalService(Number(req.params.id));
  return sendSuccess(res, sucursal);
});

export const crearSucursal = asyncHandler(async (req, res) => {
  const sucursal = await crearSucursalService(req.body);
  return sendSuccess(res, sucursal, 201);
});

export const actualizarSucursal = asyncHandler(async (req, res) => {
  const sucursal = await actualizarSucursalService(Number(req.params.id), req.body);
  return sendSuccess(res, sucursal);
});

export const eliminarSucursal = asyncHandler(async (req, res) => {
  const resultado = await eliminarSucursalService(Number(req.params.id));
  return sendSuccess(res, resultado);
});
