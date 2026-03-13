export class AppError extends Error {
  constructor(message, statusCode = 400, code = 'APP_ERROR') {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export const notFound = (resource = 'Recurso') =>
  new AppError(`${resource} no encontrado`, 404, 'NOT_FOUND');

export const unauthorized = (message = 'No autorizado') =>
  new AppError(message, 401, 'UNAUTHORIZED');

export const forbidden = (message = 'Acceso denegado') =>
  new AppError(message, 403, 'FORBIDDEN');

export const conflict = (message = 'Conflicto de datos') =>
  new AppError(message, 409, 'CONFLICT');

export const validationError = (message = 'Datos inválidos') =>
  new AppError(message, 422, 'VALIDATION_ERROR');

export const internalError = (message = 'Error interno del servidor') =>
  new AppError(message, 500, 'INTERNAL_ERROR');

export const isAppError = error => error instanceof AppError;

