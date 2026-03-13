import {
  createCliente,
  deleteCliente,
  getAllClientes,
  getClienteById,
  searchClientes,
  updateCliente
} from '../models/clienteModel.js';
import { notFound, validationError } from '../utils/errors.js';

export async function listarClientesService(search) {
  const term = search?.trim();
  return getAllClientes(term?.length ? term : undefined);
}

export async function buscarClientesService(filtros = {}) {
  return searchClientes(filtros);
}

export async function obtenerClienteService(id_cliente) {
  const cliente = await getClienteById(id_cliente);
  if (!cliente) throw notFound('Cliente');
  return cliente;
}

export async function crearClienteService(payload) {
  if (!payload?.nombre) {
    throw validationError('El nombre es obligatorio');
  }
  const id = await createCliente(payload);
  return obtenerClienteService(id);
}

export async function actualizarClienteService(id_cliente, payload) {
  const cliente = await getClienteById(id_cliente);
  if (!cliente) throw notFound('Cliente');
  await updateCliente(id_cliente, payload);
  return obtenerClienteService(id_cliente);
}

export async function eliminarClienteService(id_cliente) {
  const cliente = await getClienteById(id_cliente);
  if (!cliente) throw notFound('Cliente');
  await deleteCliente(id_cliente);
  return { id_cliente, eliminado: true };
}

