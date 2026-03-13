import { asyncHandler } from '../middlewares/asyncHandler.js';
import {
  autenticarUsuarioService,
  crearUsuarioService,
  obtenerUsuarioService,
  actualizarPerfilService
} from '../services/usuarioService.js';
import { sendSuccess } from '../utils/httpResponses.js';

export const login = asyncHandler(async (req, res) => {
  const { username, email, password } = req.body ?? {};
  const identifier = username ?? email;

  const { token, usuario } = await autenticarUsuarioService(identifier, password);

  return sendSuccess(res, {
    token,
    usuario,
    id_sucursal: usuario.id_sucursal,
    sucursal: usuario.sucursal
  });
});

export const registrarUsuario = asyncHandler(async (req, res) => {
  const usuario = await crearUsuarioService(req.body);
  return sendSuccess(res, usuario, 201);
});

export const perfil = asyncHandler(async (req, res) => {
  const usuario = await obtenerUsuarioService(req.user.id_usuario);
  return sendSuccess(res, { usuario });
});

export const actualizarPerfil = asyncHandler(async (req, res) => {
  const usuario = await actualizarPerfilService(req.user.id_usuario, req.body);
  return sendSuccess(res, { usuario });
});


