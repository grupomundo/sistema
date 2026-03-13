import {
  createIphone,
  findIphoneById,
  findIphoneWithPrecios,
  getValorStockPorSucursal,
  listIphonesBySucursal,
  migrarUbicacionesEquipos,
  removeIphone,
  updateIphone,
  updateIphoneEstado,
  upsertIphonePrecio
} from '../models/iphoneModel.js';
import { notFound, validationError } from '../utils/errors.js';
import { transaction } from '../db/index.js';

export async function listarIphonesService(id_sucursal, filtros = {}) {
  return listIphonesBySucursal(id_sucursal, filtros);
}

export async function obtenerIphoneService(id_equipo) {
  const equipo = await findIphoneWithPrecios(id_equipo);
  if (!equipo) throw notFound('iPhone');
  return equipo;
}

export async function crearIphoneService(payload, id_sucursal) {
  if (!payload?.modelo || !payload?.estado) {
    throw validationError('modelo y estado son obligatorios');
  }
  
  // Validar y normalizar id_sucursal
  const sucursalId = Number(id_sucursal);
  if (!sucursalId || !Number.isFinite(sucursalId) || sucursalId <= 0) {
    throw validationError('id_sucursal es requerido y debe ser un número válido (1 o 2)');
  }
  
  // Validar que la sucursal sea 1 o 2
  if (sucursalId !== 1 && sucursalId !== 2) {
    throw validationError('id_sucursal debe ser 1 o 2');
  }

  // Validar precio antes de crear el equipo
  if (payload.precio_usd === undefined || payload.precio_usd === null || payload.precio_usd === '') {
    throw validationError('El precio USD es requerido para crear un equipo');
  }

  const precioNum = Number(payload.precio_usd);
  if (!Number.isFinite(precioNum) || precioNum < 0) {
    throw validationError('El precio debe ser un número mayor o igual a 0');
  }

  try {
    // Usar transacción para asegurar que si falla el precio, se revierta la creación del equipo
    const id_equipo = await transaction(async (connection) => {
      // Crear el equipo dentro de la transacción, pasando id_sucursal para crear el item correctamente
      const equipoId = await createIphone(payload, connection, sucursalId);
      
      // Guardar precio dentro de la misma transacción
      try {
        await upsertIphonePrecio(equipoId, sucursalId, { precio_usd: precioNum }, connection);
      } catch (precioError) {
        // Log del error para debugging
        console.error('Error al guardar precio de iPhone:', {
          id_equipo: equipoId,
          sucursalId,
          precio_usd: precioNum,
          error: precioError?.message,
          code: precioError?.code,
          sqlState: precioError?.sqlState,
          sqlMessage: precioError?.sqlMessage
        });
        
        // Si el error es de base de datos, lanzar un error más descriptivo
        if (precioError?.code) {
          if (precioError.code === 'ER_NO_REFERENCED_ROW_2' || precioError.code === 'ER_NO_REFERENCED_ROW') {
            throw validationError(`No se pudo guardar el precio: El equipo o la sucursal no existe en la base de datos`);
          }
          if (precioError.code === 'ER_DUP_ENTRY') {
            // Esto no debería pasar con ON DUPLICATE KEY UPDATE, pero por si acaso
            throw validationError(`No se pudo guardar el precio: Ya existe un precio para este equipo y sucursal`);
          }
        }
        
        // Error genérico de base de datos
        throw new Error(`Error al guardar el precio del iPhone: ${precioError?.message || precioError?.sqlMessage || 'Error desconocido de base de datos'}`);
      }
      
      return equipoId;
    });
    
    return obtenerIphoneService(id_equipo);
  } catch (error) {
    if (error?.code === 'ER_DUP_ENTRY') {
      throw validationError('El IMEI ya está registrado');
    }
    // Si ya es un error de validación, re-lanzarlo
    if (error?.statusCode === 400 || error?.message?.includes('requerido') || error?.message?.includes('debe ser')) {
      throw error;
    }
    // Re-lanzar otros errores
    throw error;
  }
}

export async function actualizarIphoneService(id_equipo, payload, id_sucursal = null, precio_usd = undefined) {
  const existente = await findIphoneById(id_equipo);
  if (!existente) throw notFound('iPhone');

  try {
    await updateIphone(id_equipo, payload);
    
    // Actualizar precio si se proporciona y hay sucursal
    if (id_sucursal && precio_usd !== undefined) {
      await upsertIphonePrecio(id_equipo, id_sucursal, { precio_usd });
    }
  } catch (error) {
    if (error?.code === 'ER_DUP_ENTRY') {
      throw validationError('El IMEI ya está registrado');
    }
    throw error;
  }

  return obtenerIphoneService(id_equipo);
}

export async function actualizarEstadoIphoneService(id_equipo, estado) {
  const existente = await findIphoneById(id_equipo);
  if (!existente) throw notFound('iPhone');
  await updateIphoneEstado(id_equipo, estado);
  return obtenerIphoneService(id_equipo);
}

export async function eliminarIphoneService(id_equipo) {
  const existente = await findIphoneById(id_equipo);
  if (!existente) throw notFound('iPhone');
  try {
    await removeIphone(id_equipo);
  } catch (error) {
    if (error?.code === 'ER_ROW_IS_REFERENCED_2') {
      throw validationError('No se puede eliminar el iPhone porque está referenciado en otros registros');
    }
    throw error;
  }
  return { id_equipo, eliminado: true };
}

export async function guardarPrecioIphoneService(id_equipo, id_sucursal, precio_usd) {
  const equipo = await findIphoneById(id_equipo);
  if (!equipo) throw notFound('iPhone');
  const precio = await upsertIphonePrecio(id_equipo, id_sucursal, { precio_usd });
  return precio;
}

export async function obtenerValorStockService() {
  return getValorStockPorSucursal();
}

export async function migrarUbicacionesService() {
  return migrarUbicacionesEquipos();
}

