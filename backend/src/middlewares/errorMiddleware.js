import { sendError } from '../utils/httpResponses.js';
import { isAppError } from '../utils/errors.js';
import { corsConfig } from '../config/env.js';

// Función helper para agregar headers CORS
function addCorsHeaders(req, res) {
  const origin = req.headers.origin;
  if (origin) {
    // Verificar si el origen está permitido
    const allowedOrigins = corsConfig.allowedOrigins || [];
    if (allowedOrigins.includes(origin)) {
      res.header('Access-Control-Allow-Origin', origin);
      res.header('Access-Control-Allow-Credentials', 'true');
    }
  }
}

export function notFoundHandler(req, res, _next) {
  addCorsHeaders(req, res);
  return sendError(res, 'Ruta no encontrada', 404);
}

export function errorHandler(err, req, res, _next) {
  // Siempre agregar headers CORS antes de responder
  addCorsHeaders(req, res);
  
  if (isAppError(err)) {
    // Log de errores para debugging
    console.log('⚠️ Error AppError:', {
      message: err.message,
      statusCode: err.statusCode,
      code: err.code,
      path: req.path,
      method: req.method,
      body: req.body
    });
    return sendError(res, err.message, err.statusCode ?? 400, { code: err.code });
  }
  
  // Log detallado de errores no controlados
  console.error('❌ Error no controlado:', {
    message: err.message,
    code: err.code,
    path: req.path,
    method: req.method,
    stack: err.stack
  });
  
  return sendError(res, 'Error interno del servidor', 500);
}

