import {
  createProducto,
  findProductoById,
  findProductoWithPrecios,
  listProductosBySucursal,
  removeProducto,
  updateProducto,
  upsertProductoPrecio
} from '../models/productoModel.js';
import { notFound, validationError } from '../utils/errors.js';
import { deleteProductoImage } from '../utils/storage.js';

export const listarProductosService = id_sucursal => listProductosBySucursal(id_sucursal);

export async function obtenerProductoService(id_producto) {
  const producto = await findProductoWithPrecios(id_producto);
  if (!producto) throw notFound('Producto');
  return producto;
}

export async function crearProductoService(payload, id_sucursal) {
  if (!payload?.nombre) {
    throw validationError('El nombre es obligatorio');
  }
  const id_producto = await createProducto(payload);
  if (payload.precio_venta !== undefined) {
    await upsertProductoPrecio(id_producto, id_sucursal, {
      precio_venta: payload.precio_venta,
      moneda: payload.moneda ?? 'ARS'
    });
  }
  return obtenerProductoService(id_producto);
}

export async function actualizarProductoService(id_producto, payload) {
  const existente = await findProductoById(id_producto);
  if (!existente) throw notFound('Producto');

  await updateProducto(id_producto, payload);

  if (payload.imagen && existente.imagen && existente.imagen !== payload.imagen) {
    await deleteProductoImage(existente.imagen);
  }

  if (payload.precio_venta !== undefined && payload.id_sucursal) {
    await upsertProductoPrecio(id_producto, payload.id_sucursal, {
      precio_venta: payload.precio_venta,
      moneda: payload.moneda ?? 'ARS'
    });
  }

  return obtenerProductoService(id_producto);
}

export async function eliminarProductoService(id_producto) {
  const existente = await findProductoById(id_producto);
  if (!existente) throw notFound('Producto');
  if (existente.imagen) {
    await deleteProductoImage(existente.imagen);
  }
  await removeProducto(id_producto);
  return { id_producto, eliminado: true };
}

export async function guardarPrecioProductoService(id_producto, id_sucursal, precio_venta, moneda = 'ARS') {
  const producto = await findProductoById(id_producto);
  if (!producto) throw notFound('Producto');
  return upsertProductoPrecio(id_producto, id_sucursal, { precio_venta, moneda });
}

