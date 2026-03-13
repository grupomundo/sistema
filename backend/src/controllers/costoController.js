import {
  deleteCosto,
  getCostoById,
  getCostos,
  upsertCostos,
  getCostosNave,
  upsertCostosNave
} from '../models/costoModel.js';
import { handleControllerError, sendError, sendSuccess } from '../utils/httpResponses.js';

const toPositiveInt = value => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

const toDecimal = value => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const isAdmin = rol => ['admin', 'superadmin'].includes(rol);

const normalizeCosto = costo => ({
  id_costos: toPositiveInt(costo.id_costos ?? costo.id_costo ?? costo.id),
  cobro_debito: toDecimal(costo.cobro_debito),
  cobro_credito: toDecimal(costo.cobro_credito),
  cuotas_3: toDecimal(costo.cuotas_3 ?? costo['3_cuotas']),
  cuotas_6: toDecimal(costo.cuotas_6 ?? costo['6_cuotas']),
  cuotas_9: toDecimal(costo.cuotas_9 ?? costo['9_cuotas']),
  cuotas_12: toDecimal(costo.cuotas_12 ?? costo['12_cuotas'])
});

export async function listarCostos(_req, res) {
  try {
    const costos = await getCostos();
    return sendSuccess(res, costos);
  } catch (error) {
    return handleControllerError(res, error, 'No se pudieron obtener los costos');
  }
}

export async function actualizarCostos(req, res) {
  try {
    if (!isAdmin(req.user?.rol)) {
      return sendError(res, 'Solo los administradores pueden modificar costos', 403);
    }

    const payload = Array.isArray(req.body?.costos)
      ? req.body.costos
      : Array.isArray(req.body)
      ? req.body
      : [];

    if (!payload.length) {
      return sendError(res, 'Debe enviar al menos un costo', 400);
    }

    const normalizados = payload.map(normalizeCosto);
    const costosActualizados = await upsertCostos(normalizados);
    return sendSuccess(res, costosActualizados);
  } catch (error) {
    return handleControllerError(res, error, 'No se pudieron actualizar los costos');
  }
}

export async function eliminarCosto(req, res) {
  try {
    if (!isAdmin(req.user?.rol)) {
      return sendError(res, 'Solo los administradores pueden eliminar costos', 403);
    }

    const idCosto = toPositiveInt(req.params?.id_costo ?? req.params?.id);
    if (!idCosto) {
      return sendError(res, 'id_costo inválido', 400);
    }

    const costo = await getCostoById(idCosto);
    if (!costo) {
      return sendError(res, 'Costo no encontrado', 404);
    }

    await deleteCosto(idCosto);
    return sendSuccess(res, { id_costo: idCosto, eliminado: true });
  } catch (error) {
    return handleControllerError(res, error, 'No se pudo eliminar el costo');
  }
}

export async function listarCostosNave(_req, res) {
  try {
    const costos = await getCostosNave();
    return sendSuccess(res, costos);
  } catch (error) {
    return handleControllerError(res, error, 'No se pudieron obtener los costos de Nave');
  }
}

export async function actualizarCostosNave(req, res) {
  try {
    if (!isAdmin(req.user?.rol)) {
      return sendError(res, 'Solo los administradores pueden modificar costos', 403);
    }

    const payload = Array.isArray(req.body?.costos)
      ? req.body.costos
      : Array.isArray(req.body)
      ? req.body
      : [];

    if (!payload.length) {
      return sendError(res, 'Debe enviar al menos un costo', 400);
    }

    const normalizados = payload.map(c => ({
      id_costos_nave: toPositiveInt(c.id_costos_nave ?? c.id),
      cuotas_3: toDecimal(c.cuotas_3 ?? c['3_cuotas']),
      cuotas_6: toDecimal(c.cuotas_6 ?? c['6_cuotas'])
    }));

    const costosActualizados = await upsertCostosNave(normalizados);
    return sendSuccess(res, costosActualizados);
  } catch (error) {
    return handleControllerError(res, error, 'No se pudieron actualizar los costos de Nave');
  }
}


