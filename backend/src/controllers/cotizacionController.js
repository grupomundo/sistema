import { asyncHandler } from '../middlewares/asyncHandler.js';
import { obtenerCotizacionBlue } from '../services/cotizacionService.js';
import { sendSuccess } from '../utils/httpResponses.js';

const isForceRefresh = value => {
  if (!value) return false;
  const normalized = String(value).toLowerCase();
  return normalized === '1' || normalized === 'true';
};

export const obtenerCotizacionUsdBlue = asyncHandler(async (req, res) => {
  const cotizacion = await obtenerCotizacionBlue({
    forceRefresh: isForceRefresh(req.query?.refresh)
  });
  return sendSuccess(res, cotizacion);
});

