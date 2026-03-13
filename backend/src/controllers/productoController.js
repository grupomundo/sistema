import { asyncHandler } from '../middlewares/asyncHandler.js';
import {
  actualizarProductoService,
  crearProductoService,
  eliminarProductoService,
  guardarPrecioProductoService,
  listarProductosService,
  obtenerProductoService
} from '../services/productoService.js';
import { esAdmin } from '../services/usuarioService.js';
import { sendSuccess } from '../utils/httpResponses.js';
import { validationError } from '../utils/errors.js';

const parseNumber = value => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export const listarProductos = asyncHandler(async (req, res) => {
  const productos = await listarProductosService(req.user.id_sucursal);
  return sendSuccess(res, productos);
});

export const obtenerProducto = asyncHandler(async (req, res) => {
  const producto = await obtenerProductoService(Number(req.params.id_producto));
  const preciosVisibles = esAdmin(req.user)
    ? producto.precios
    : producto.precios?.filter(precio => precio.id_sucursal === req.user.id_sucursal);
  return sendSuccess(res, { ...producto, precios: preciosVisibles });
});

export const crearProducto = asyncHandler(async (req, res) => {
  if (!req.body?.nombre) {
    throw validationError('El nombre es obligatorio');
  }
  const payload = {
    nombre: req.body.nombre,
    categoria: req.body.categoria,
    marca: req.body.marca,
    stock: req.body.stock !== undefined ? Number(req.body.stock) : undefined,
    detalles: req.body.detalles,
    precio_venta: req.body.precio_venta !== undefined ? Number(req.body.precio_venta) : undefined,
    moneda: req.body.moneda ?? 'ARS',
    imagen: req.file?.filename ?? req.body?.imagen ?? undefined
  };
  if (payload.stock !== undefined && (!Number.isInteger(payload.stock) || payload.stock < 0)) {
    throw validationError('El stock debe ser un entero mayor o igual a 0');
  }
  const producto = await crearProductoService(payload, req.user.id_sucursal);
  return sendSuccess(res, producto, 201);
});

export const actualizarProducto = asyncHandler(async (req, res) => {
  const payload = {
    ...req.body,
    imagen: req.file?.filename ?? req.body?.imagen
  };
  const producto = await actualizarProductoService(Number(req.params.id_producto), payload);
  return sendSuccess(res, producto);
});

export const eliminarProducto = asyncHandler(async (req, res) => {
  const resultado = await eliminarProductoService(Number(req.params.id_producto));
  return sendSuccess(res, resultado);
});

export const actualizarPrecioProducto = asyncHandler(async (req, res) => {
  const idProducto = Number(req.params.id_producto);
  const idSucursal = esAdmin(req.user)
    ? Number(req.body?.id_sucursal ?? req.params.id_sucursal ?? req.user.id_sucursal)
    : req.user.id_sucursal;
  const precio = parseNumber(req.body?.precio_venta);
  if (precio === null || precio < 0) {
    throw validationError('precio_venta inválido');
  }
  const moneda = req.body?.moneda ?? 'ARS';
  const data = await guardarPrecioProductoService(idProducto, idSucursal, precio, moneda);
  return sendSuccess(res, data);
});

