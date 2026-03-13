import { asyncHandler } from '../middlewares/asyncHandler.js';
import {
  actualizarClienteService,
  buscarClientesService,
  crearClienteService,
  eliminarClienteService,
  listarClientesService,
  obtenerClienteService
} from '../services/clienteService.js';
import { sendSuccess } from '../utils/httpResponses.js';

export const listarClientes = asyncHandler(async (req, res) => {
  const search = req.query?.search;
  const clientes = await listarClientesService(search);
  return sendSuccess(res, clientes);
});

export const buscarClientes = asyncHandler(async (req, res) => {
  const filtros = {
    nombre: req.query?.nombre,
    telefono: req.query?.telefono,
    dni: req.query?.dni
  };
  const clientes = await buscarClientesService(filtros);
  return sendSuccess(res, clientes);
});

export const obtenerCliente = asyncHandler(async (req, res) => {
  const cliente = await obtenerClienteService(Number(req.params.id_cliente));
  return sendSuccess(res, cliente);
});

export const crearCliente = asyncHandler(async (req, res) => {
  const cliente = await crearClienteService(req.body);
  return sendSuccess(res, cliente, 201);
});

export const actualizarCliente = asyncHandler(async (req, res) => {
  const cliente = await actualizarClienteService(Number(req.params.id_cliente), req.body);
  return sendSuccess(res, cliente);
});

export const eliminarCliente = asyncHandler(async (req, res) => {
  const resultado = await eliminarClienteService(Number(req.params.id_cliente));
  return sendSuccess(res, resultado);
});

