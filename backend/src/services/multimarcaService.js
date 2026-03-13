import {
  createMultimarca,
  findMultimarcaById,
  findMultimarcaWithPrecios,
  listMultimarcaBySucursal,
  removeMultimarca,
  updateMultimarca,
  updateMultimarcaEstado,
  upsertMultimarcaPrecio
} from '../models/multimarcaModel.js';
import { notFound, validationError } from '../utils/errors.js';

export const listarMultimarcaService = (id_sucursal, filtros = {}) =>
  listMultimarcaBySucursal(id_sucursal, filtros);

export async function obtenerMultimarcaService(id_equipo) {
  const equipo = await findMultimarcaWithPrecios(id_equipo);
  if (!equipo) throw notFound('Equipo multimarca');
  return equipo;
}

export async function crearMultimarcaService(payload, id_sucursal) {
  if (!payload?.marca || !payload?.modelo) {
    throw validationError('marca y modelo son obligatorios');
  }
  if (!id_sucursal) {
    throw validationError('id_sucursal es requerido para crear un equipo');
  }
  try {
    // Pasar id_sucursal a createMultimarca para crear el item correctamente
    const id_equipo = await createMultimarca(payload, null, id_sucursal);
    // Guardar precio si se proporciona (incluso si es 0 o null, pero no undefined)
    if (payload.precio !== undefined && payload.precio !== null) {
      const precioNum = Number(payload.precio);
      if (Number.isFinite(precioNum) && precioNum >= 0) {
        await upsertMultimarcaPrecio(id_equipo, id_sucursal, { precio: precioNum });
      }
    }
    return obtenerMultimarcaService(id_equipo);
  } catch (error) {
    if (error?.code === 'ER_DUP_ENTRY') {
      throw validationError('El IMEI ya está registrado');
    }
    throw error;
  }
}

export async function actualizarMultimarcaService(id_equipo, payload, id_sucursal = null) {
  const existente = await findMultimarcaById(id_equipo);
  if (!existente) throw notFound('Equipo multimarca');

  // Extraer precio del payload antes de actualizar el equipo
  const precio = payload.precio;
  const idSucursalParaPrecio = payload.id_sucursal || id_sucursal;
  
  // Remover campos que no pertenecen a la tabla equipos_multimarca
  const { precio: _, id_sucursal: __, ...datosEquipo } = payload;

  try {
    await updateMultimarca(id_equipo, datosEquipo);
    
    // Actualizar precio si se proporciona y hay sucursal
    if (precio !== undefined && precio !== null && idSucursalParaPrecio) {
      const precioNum = Number(precio);
      if (Number.isFinite(precioNum) && precioNum >= 0) {
        await upsertMultimarcaPrecio(id_equipo, idSucursalParaPrecio, {
          precio: precioNum
        });
      }
    }
  } catch (error) {
    if (error?.code === 'ER_DUP_ENTRY') {
      throw validationError('El IMEI ya está registrado');
    }
    throw error;
  }

  return obtenerMultimarcaService(id_equipo);
}

export async function actualizarEstadoMultimarcaService(id_equipo, estado) {
  const equipo = await updateMultimarcaEstado(id_equipo, estado);
  if (!equipo) throw notFound('Equipo multimarca');
  return obtenerMultimarcaService(id_equipo);
}

export async function eliminarMultimarcaService(id_equipo, { hardDelete = false } = {}) {
  const existente = await findMultimarcaById(id_equipo);
  if (!existente) throw notFound('Equipo multimarca');
  if (hardDelete) {
    await removeMultimarca(id_equipo);
    return { id_equipo, eliminado: true };
  }
  await updateMultimarcaEstado(id_equipo, 'Reservado');
  return { id_equipo, eliminado: true };
}

export async function guardarPrecioMultimarcaService(id_equipo, id_sucursal, precio) {
  const equipo = await findMultimarcaById(id_equipo);
  if (!equipo) throw notFound('Equipo multimarca');
  return upsertMultimarcaPrecio(id_equipo, id_sucursal, { precio });
}

