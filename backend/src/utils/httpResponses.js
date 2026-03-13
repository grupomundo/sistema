export function sendSuccess(res, data = null, statusCode = 200, meta = null) {
  const payload = { ok: true, data };
  if (meta) payload.meta = meta;
  return res.status(statusCode).json(payload);
}

export function sendError(res, message, statusCode = 400, extra = null) {
  const payload = { ok: false, error: message };
  if (extra && typeof extra === 'object') {
    payload.meta = extra;
  }
  return res.status(statusCode).json(payload);
}

export function handleControllerError(res, error, defaultMessage = 'Error interno del servidor') {
  if (error?.statusCode) {
    return sendError(res, error.message, error.statusCode, { code: error.code });
  }
  console.error('[Controller Error]', defaultMessage, error?.message || error);
  if (error?.code) console.error('  Código:', error.code, error?.sqlMessage || '');

  // Errores de validación/negocio: devolver mensaje original.
  const isSqlError = Boolean(error?.code && error?.sqlMessage);
  const message = isSqlError
    ? (defaultMessage + (error.sqlMessage ? `: ${error.sqlMessage}` : ''))
    : (error?.message || defaultMessage);
  return sendError(res, message, 500);
}


