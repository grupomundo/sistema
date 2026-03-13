import jwt from 'jsonwebtoken';
import { authConfig } from '../config/env.js';
import { findUsuarioById } from '../models/usuarioModel.js';
import { forbidden, unauthorized } from '../utils/errors.js';

export async function authenticate(req, _res, next) {
  try {
    console.log('=== Middleware authenticate ejecutado ===');
    console.log('Path:', req.path);
    console.log('Method:', req.method);
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

    if (!token) {
      console.log('Error: Token no proporcionado');
      throw unauthorized('Token no proporcionado');
    }

    console.log('Token encontrado, verificando...');
    const decoded = jwt.verify(token, authConfig.jwtSecret);
    console.log('Token válido, usuario ID:', decoded.id_usuario);
    
    try {
      const usuario = await findUsuarioById(decoded.id_usuario);
      
      if (!usuario || !usuario.activo) {
        throw unauthorized('Usuario inactivo o inexistente');
      }

      req.user = {
        id_usuario: usuario.id_usuario,
        nombre: usuario.nombre,
        rol: usuario.rol,
        id_sucursal: usuario.id_sucursal,
        sucursal: usuario.sucursal
      };

      next();
    } catch (dbError) {
      // Manejar errores de base de datos específicamente
      if (dbError.code === 'ETIMEDOUT' || dbError.code === 'ECONNRESET' || dbError.code === 'PROTOCOL_CONNECTION_LOST') {
        console.error('Error de conexión MySQL en autenticación:', dbError.code);
        next(unauthorized('Error de conexión con la base de datos. Por favor, intenta nuevamente.'));
      } else {
        next(dbError);
      }
    }
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      next(unauthorized('Token expirado'));
    } else if (error.name === 'JsonWebTokenError') {
      next(unauthorized('Token inválido'));
    } else {
      next(error);
    }
  }
}

export const authorize =
  (...rolesPermitidos) =>
  (req, _res, next) => {
    if (!req.user) {
      return next(unauthorized());
    }
    if (rolesPermitidos.length && !rolesPermitidos.includes(req.user.rol)) {
      return next(forbidden());
    }
    return next();
  };

export function requireSucursal(req, _res, next) {
  if (!req.user?.id_sucursal) {
    return next(unauthorized('El usuario no tiene sucursal asignada'));
  }
  req.sucursalId = req.user.id_sucursal;
  return next();
}

