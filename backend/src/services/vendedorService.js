import {
  createVendedor,
  deleteVendedor,
  findVendedorById,
  listVendedores,
  updateVendedor
} from '../models/vendedorModel.js';
import { notFound, validationError } from '../utils/errors.js';

const toPositiveInt = value => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

export async function listarVendedoresService(filters = {}) {
  const normalized = {};
  const idSucursal = toPositiveInt(filters.id_sucursal ?? filters.sucursal);
  if (idSucursal) {
    normalized.id_sucursal = idSucursal;
  }
  return listVendedores(normalized);
}

export async function obtenerVendedorService(id) {
  const idVendedor = toPositiveInt(id);
  if (!idVendedor) {
    throw notFound('Vendedor');
  }
  const vendedor = await findVendedorById(idVendedor);
  if (!vendedor) {
    throw notFound('Vendedor');
  }
  return vendedor;
}

const validateVendedorPayload = (payload) => {
  const idSucursal = toPositiveInt(payload?.id_sucursal);
  const nombre = payload?.nombre?.trim();
  const apellido = payload?.apellido?.trim();

  if (!idSucursal) {
    throw validationError('Seleccioná una sucursal válida');
  }
  if (!nombre) {
    throw validationError('Ingresá el nombre del vendedor');
  }

  return {
    id_sucursal: idSucursal,
    nombre,
    apellido: apellido || null
  };
};

export async function crearVendedorService(payload) {
  const data = validateVendedorPayload(payload);
  return createVendedor(data);
}

export async function actualizarVendedorService(id, payload) {
  const idVendedor = toPositiveInt(id);
  if (!idVendedor) {
    throw notFound('Vendedor');
  }
  const existing = await findVendedorById(idVendedor);
  if (!existing) {
    throw notFound('Vendedor');
  }

  const data = validateVendedorPayload(payload);
  return updateVendedor(idVendedor, data);
}

export async function eliminarVendedorService(id) {
  const idVendedor = toPositiveInt(id);
  if (!idVendedor) {
    throw notFound('Vendedor');
  }

  const existing = await findVendedorById(idVendedor);
  if (!existing) {
    throw notFound('Vendedor');
  }

  await deleteVendedor(idVendedor);
  return existing;
}


