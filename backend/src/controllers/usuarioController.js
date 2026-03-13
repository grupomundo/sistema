import { asyncHandler } from '../middlewares/asyncHandler.js';
import {
  actualizarUsuarioService,
  cambiarEstadoUsuarioService,
  crearUsuarioService,
  listarUsuariosService,
  obtenerUsuarioService
} from '../services/usuarioService.js';
import { sendError, sendSuccess } from '../utils/httpResponses.js';

const ensureAdmin = req => req.user?.rol === 'admin' || req.user?.rol === 'superadmin';

const requireAdmin = handler =>
  asyncHandler(async (req, res, next) => {
    if (!ensureAdmin(req)) {
      return sendError(res, 'Solo administradores pueden ejecutar esta acción', 403);
    }
    return handler(req, res, next);
  });

export const listarUsuarios = requireAdmin(async (req, res) => {
  const includeInactivos = req.query?.inactivos === 'true';
  const usuarios = await listarUsuariosService({ includeInactivos });
  return sendSuccess(res, usuarios);
});

export const obtenerUsuario = requireAdmin(async (req, res) => {
  const usuario = await obtenerUsuarioService(Number(req.params.id_usuario));
  return sendSuccess(res, usuario);
});

export const crearUsuario = requireAdmin(async (req, res) => {
  const usuario = await crearUsuarioService(req.body);
  return sendSuccess(res, usuario, 201);
});

export const actualizarUsuario = requireAdmin(async (req, res) => {
  const usuario = await actualizarUsuarioService(Number(req.params.id_usuario), req.body);
  return sendSuccess(res, usuario);
});

export const desactivarUsuario = requireAdmin(async (req, res) => {
  const usuario = await cambiarEstadoUsuarioService(Number(req.params.id_usuario), false);
  return sendSuccess(res, usuario);
});


