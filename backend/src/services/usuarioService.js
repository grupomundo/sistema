import jwt from 'jsonwebtoken';
import {
  createUsuario,
  findUsuarioByEmail,
  findUsuarioById,
  findUsuarioByUsername,
  listUsuarios,
  setUsuarioActivo,
  updateUsuario
} from '../models/usuarioModel.js';
import { authConfig } from '../config/env.js';
import { comparePassword, hashPassword } from '../utils/password.js';
import { AppError, conflict, notFound, validationError } from '../utils/errors.js';

const ADMIN_ROLES = ['admin', 'superadmin'];

export const sanitizeUsuario = usuario => {
  if (!usuario) return null;
  const { password, ...resto } = usuario;
  return resto;
};

export async function listarUsuariosService({ includeInactivos = false, id_sucursal = null } = {}) {
  const usuarios = await listUsuarios({ includeInactivos, id_sucursal });
  return usuarios.map(sanitizeUsuario);
}

export async function obtenerUsuarioService(id_usuario) {
  const usuario = await findUsuarioById(id_usuario);
  if (!usuario) {
    throw notFound('Usuario');
  }
  return sanitizeUsuario(usuario);
}

async function ensureDisponibilidad({ email, username }, excludeId = null) {
  if (email) {
    const existenteEmail = await findUsuarioByEmail(email);
    if (existenteEmail && existenteEmail.id_usuario !== excludeId) {
      throw conflict('El email ya está registrado');
    }
  }
  if (username) {
    const existenteUser = await findUsuarioByUsername(username);
    if (existenteUser && existenteUser.id_usuario !== excludeId) {
      throw conflict('El nombre de usuario ya está en uso');
    }
  }
}

export async function crearUsuarioService(payload) {
  if (!payload?.id_sucursal || !payload?.username || !payload?.password) {
    throw validationError('id_sucursal, username y password son obligatorios');
  }
  
  const passwordTrimmed = payload.password?.trim();
  if (!passwordTrimmed || passwordTrimmed.length < 6) {
    throw validationError('La contraseña debe tener al menos 6 caracteres');
  }

  await ensureDisponibilidad({
    email: payload.email?.toLowerCase(),
    username: payload.username
  });

  const hashed = await hashPassword(passwordTrimmed);
  const usuario = await createUsuario({
    ...payload,
    email: payload.email?.toLowerCase() ?? null,
    password: hashed
  });
  return sanitizeUsuario(usuario);
}

export async function actualizarUsuarioService(id_usuario, payload) {
  const existente = await findUsuarioById(id_usuario);
  if (!existente) throw notFound('Usuario');

  const updates = { ...payload };

  await ensureDisponibilidad(
    {
      email: updates.email?.toLowerCase(),
      username: updates.username
    },
    id_usuario
  );

  // Solo hashear y actualizar password si se proporciona y no está vacío
  if (updates.password && updates.password.trim()) {
    updates.password = await hashPassword(updates.password.trim());
  } else {
    // Eliminar password del objeto si está vacío para no actualizarlo
    delete updates.password;
  }

  const actualizado = await updateUsuario(id_usuario, updates);
  return sanitizeUsuario(actualizado);
}

export async function actualizarPerfilService(id_usuario, payload = {}) {
  const existente = await findUsuarioById(id_usuario);
  if (!existente) throw notFound('Usuario');

  const updates = {};

  if (Object.prototype.hasOwnProperty.call(payload, 'nombre')) {
    const nombre = payload.nombre?.trim();
    if (!nombre) {
      throw validationError('El nombre es obligatorio');
    }
    updates.nombre = nombre;
  }

  if (Object.prototype.hasOwnProperty.call(payload, 'username')) {
    const username = payload.username?.trim();
    if (!username) {
      throw validationError('El usuario es obligatorio');
    }
    updates.username = username;
  }

  if (Object.prototype.hasOwnProperty.call(payload, 'email')) {
    const email = payload.email?.trim();
    if (!email) {
      throw validationError('El email es obligatorio');
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      throw validationError('Email inválido');
    }
    updates.email = email.toLowerCase();
  }

  if (Object.prototype.hasOwnProperty.call(payload, 'password')) {
    const passwordTrimmed = payload.password?.trim();
    if (passwordTrimmed) {
      if (passwordTrimmed.length < 6) {
        throw validationError('La contraseña debe tener al menos 6 caracteres');
      }
      updates.password = await hashPassword(passwordTrimmed);
    }
  }

  if (!Object.keys(updates).length) {
    throw validationError('No hay datos para actualizar');
  }

  await ensureDisponibilidad(
    {
      email: updates.email,
      username: updates.username
    },
    id_usuario
  );

  const actualizado = await updateUsuario(id_usuario, updates);
  return sanitizeUsuario(actualizado);
}

export async function cambiarEstadoUsuarioService(id_usuario, activo) {
  const usuario = await setUsuarioActivo(id_usuario, activo);
  if (!usuario) throw notFound('Usuario');
  return sanitizeUsuario(usuario);
}

export async function autenticarUsuarioService(identifier, password) {
  if (!identifier || !password) {
    throw validationError('Credenciales incompletas');
  }

  const normalizado = identifier.includes('@')
    ? await findUsuarioByEmail(identifier.toLowerCase())
    : await findUsuarioByUsername(identifier);

  if (!normalizado || !normalizado.activo) {
    throw new AppError('Credenciales inválidas', 401, 'INVALID_CREDENTIALS');
  }

  const coincide = await comparePassword(password, normalizado.password);
  if (!coincide) {
    throw new AppError('Credenciales inválidas', 401, 'INVALID_CREDENTIALS');
  }

  const tokenPayload = {
    id_usuario: normalizado.id_usuario,
    id_sucursal: normalizado.id_sucursal,
    rol: normalizado.rol,
    sucursal: normalizado.sucursal
      ? {
          nombre: normalizado.sucursal.nombre,
          direccion: normalizado.sucursal.direccion
        }
      : null
  };

  const token = jwt.sign(tokenPayload, authConfig.jwtSecret, {
    expiresIn: authConfig.jwtExpiresIn
  });

  return {
    token,
    usuario: sanitizeUsuario(normalizado)
  };
}

export const esAdmin = usuario => ADMIN_ROLES.includes(usuario?.rol);

