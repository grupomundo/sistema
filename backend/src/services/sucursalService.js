import {
  createSucursal,
  deleteSucursal,
  findSucursalById,
  listSucursales,
  updateSucursal
} from '../models/sucursalModel.js';
import { AppError, conflict, notFound, validationError } from '../utils/errors.js';
import { deleteLogoFile } from '../utils/storage.js';

const hasField = (payload, field) => Object.prototype.hasOwnProperty.call(payload ?? {}, field);

const normalizeNullable = (value) => {
  if (value === undefined || value === null) return null;
  const trimmed = String(value).trim();
  return trimmed === '' ? null : trimmed;
};

const sanitizeSucursalPayload = (payload = {}) => {
  const data = {};
  if (hasField(payload, 'nombre')) {
    data.nombre = String(payload.nombre ?? '').trim();
  }
  if (hasField(payload, 'direccion')) {
    data.direccion = normalizeNullable(payload.direccion);
  }
  if (hasField(payload, 'telefono')) {
    data.telefono = normalizeNullable(payload.telefono);
  }
  if (hasField(payload, 'logo')) {
    data.logo = normalizeNullable(payload.logo);
  }
  return data;
};

export async function listarSucursalesService() {
  return listSucursales();
}

export async function obtenerSucursalService(id_sucursal) {
  const sucursal = await findSucursalById(id_sucursal);
  if (!sucursal) throw notFound('Sucursal');
  return sucursal;
}

export async function crearSucursalService(payload) {
  const data = sanitizeSucursalPayload(payload);
  if (!data.nombre) {
    throw validationError('El nombre es obligatorio');
  }
  return createSucursal(data);
}

export async function actualizarSucursalService(id_sucursal, payload) {
  const existente = await findSucursalById(id_sucursal);
  if (!existente) throw notFound('Sucursal');
  const data = sanitizeSucursalPayload(payload);
  const updated = await updateSucursal(id_sucursal, data);
  if (hasField(payload, 'logo') && existente.logo && existente.logo !== data.logo) {
    await deleteLogoFile(existente.logo);
  }
  return updated;
}

export async function eliminarSucursalService(id_sucursal) {
  const existente = await findSucursalById(id_sucursal);
  if (!existente) throw notFound('Sucursal');
  try {
    const affected = await deleteSucursal(id_sucursal);
    if (!affected) {
      throw new AppError('No se pudo eliminar la sucursal', 400, 'DELETE_FAILED');
    }
    return { id_sucursal, eliminado: true };
  } catch (error) {
    if (error?.errno === 1451 || error?.code === 'ER_ROW_IS_REFERENCED_2') {
      throw conflict('La sucursal tiene registros asociados y no puede eliminarse');
    }
    throw error;
  }
  await deleteLogoFile(existente.logo);
}

