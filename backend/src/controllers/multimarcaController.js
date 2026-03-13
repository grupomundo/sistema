import { asyncHandler } from '../middlewares/asyncHandler.js';
import {
  actualizarEstadoMultimarcaService,
  actualizarMultimarcaService,
  crearMultimarcaService,
  eliminarMultimarcaService,
  guardarPrecioMultimarcaService,
  listarMultimarcaService,
  obtenerMultimarcaService
} from '../services/multimarcaService.js';
import { esAdmin } from '../services/usuarioService.js';
import { sendSuccess } from '../utils/httpResponses.js';
import { validationError } from '../utils/errors.js';

const parseNumber = value => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export const listarMultimarca = asyncHandler(async (req, res) => {
  const estado = req.query?.estado;
  const data = await listarMultimarcaService(req.user.id_sucursal, { estado });
  return sendSuccess(res, data);
});

export const obtenerMultimarca = asyncHandler(async (req, res) => {
  const idEquipo = Number(req.params.id_equipo ?? req.params.id_multimarca);
  const equipo = await obtenerMultimarcaService(idEquipo);
  const preciosVisibles = esAdmin(req.user)
    ? equipo.precios
    : equipo.precios?.filter(precio => precio.id_sucursal === req.user.id_sucursal);
  return sendSuccess(res, { ...equipo, precios: preciosVisibles });
});

export const crearMultimarca = asyncHandler(async (req, res) => {
  if (!req.body?.marca || !req.body?.modelo) {
    throw validationError('marca y modelo son obligatorios');
  }
  const payload = {
    marca: req.body.marca,
    modelo: req.body.modelo,
    almacenamiento: req.body.almacenamiento,
    estado: req.body.estado ?? 'Disponible',
    imei: req.body.imei,
    detalles: req.body.detalles,
    fecha_ingreso: req.body.fecha_ingreso,
    precio: req.body.precio
  };
  if (payload.precio !== undefined && !Number.isFinite(Number(payload.precio))) {
    throw validationError('precio inválido');
  }
  const equipo = await crearMultimarcaService(payload, req.user.id_sucursal);
  return sendSuccess(res, equipo, 201);
});

export const actualizarMultimarca = asyncHandler(async (req, res) => {
  const idEquipo = Number(req.params.id_equipo ?? req.params.id_multimarca);
  const payload = { ...req.body };
  // Si se envía precio, asegurar que se incluya id_sucursal del usuario
  if (payload.precio !== undefined && !payload.id_sucursal) {
    payload.id_sucursal = req.user.id_sucursal;
  }
  const equipo = await actualizarMultimarcaService(idEquipo, payload);
  return sendSuccess(res, equipo);
});

export const cambiarEstadoMultimarca = asyncHandler(async (req, res) => {
  const { estado } = req.body ?? {};
  if (!estado) {
    throw validationError('Debe indicar el estado');
  }
  const idEquipo = Number(req.params.id_equipo ?? req.params.id_multimarca);
  const equipo = await actualizarEstadoMultimarcaService(idEquipo, estado);
  return sendSuccess(res, equipo);
});

export const eliminarMultimarca = asyncHandler(async (req, res) => {
  const idEquipo = Number(req.params.id_equipo ?? req.params.id_multimarca);
  const resultado = await eliminarMultimarcaService(idEquipo);
  return sendSuccess(res, resultado);
});

export const guardarPrecioMultimarca = asyncHandler(async (req, res) => {
  const idEquipo = Number(req.params.id_equipo ?? req.params.id_multimarca);
  const idSucursal = esAdmin(req.user)
    ? Number(req.body?.id_sucursal ?? req.params.id_sucursal ?? req.user.id_sucursal)
    : req.user.id_sucursal;
  const precio = parseNumber(req.body?.precio);
  if (precio === null) {
    throw validationError('precio inválido');
  }
  const data = await guardarPrecioMultimarcaService(idEquipo, idSucursal, precio);
  return sendSuccess(res, data);
});

