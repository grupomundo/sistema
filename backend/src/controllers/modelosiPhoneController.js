import { asyncHandler } from '../middlewares/asyncHandler.js';
import { obtenerModeloIphone, obtenerModelosIphone } from '../services/modelosiPhoneService.js';
import { sendSuccess } from '../utils/httpResponses.js';

const sanitizeModelo = raw => {
  if (raw === undefined || raw === null) return '';
  try {
    return decodeURIComponent(String(raw)).trim();
  } catch {
    return String(raw).trim();
  }
};

export const listarModelos = asyncHandler(async (_req, res) => {
  const modelos = await obtenerModelosIphone();
  return sendSuccess(res, modelos);
});

export const obtenerOpcionesPorNombre = asyncHandler(async (req, res) => {
  const modelo = sanitizeModelo(req.params?.modelo);
  const resultado = await obtenerModeloIphone(modelo);
  return sendSuccess(res, resultado);
});

