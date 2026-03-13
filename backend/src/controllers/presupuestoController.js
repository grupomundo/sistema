import {
  createPrecioIphoneSellado,
  createPrecioIphoneUsado,
  createPrecioMultimarca,
  deletePrecioIphoneSellado,
  deletePrecioIphoneUsado,
  deletePrecioMultimarca,
  listIphoneSellados,
  listIphoneUsados,
  listPresupuestos,
  listPresupuestosMultimarca,
  REFERENCIA_TIPOS,
  updatePrecioIphoneSellado,
  updatePrecioIphoneUsado,
  updatePrecioMultimarca
} from '../models/presupuestoModel.js';
import { handleControllerError, sendError, sendSuccess } from '../utils/httpResponses.js';

const ADMIN_ROLES = new Set(['admin', 'superadmin']);

const sanitizeString = value => {
  if (value === undefined || value === null) return null;
  const trimmed = String(value).trim();
  return trimmed || null;
};

const toDecimal = value => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const validateRequired = (fields, res) => {
  for (const { value, message } of fields) {
    if (!value && value !== 0) {
      sendError(res, message, 400);
      return false;
    }
  }
  return true;
};

const sanitizeSelladoPayload = body => ({
  modelo: sanitizeString(body?.modelo),
  almacenamiento: sanitizeString(body?.almacenamiento),
  precioUSD: toDecimal(body?.precioUSD ?? body?.precio_usd),
  oferta_tarjeta: toDecimal(body?.oferta_tarjeta)
});

const sanitizeUsadoPayload = body => ({
  modelo: sanitizeString(body?.modelo),
  almacenamiento: sanitizeString(body?.almacenamiento),
  bateria: sanitizeString(body?.bateria),
  precioUSD: toDecimal(body?.precioUSD ?? body?.precio_usd),
  oferta_tarjeta: toDecimal(body?.oferta_tarjeta)
});

const sanitizeMultimarcaPayload = body => ({
  marca: sanitizeString(body?.marca),
  modelo: sanitizeString(body?.modelo),
  almacenamiento: sanitizeString(body?.almacenamiento),
  ram: sanitizeString(body?.ram),
  precioARS: toDecimal(body?.precioARS ?? body?.precio_ars),
  oferta_tarjeta: toDecimal(body?.oferta_tarjeta)
});

const getSucursalId = req => Number(req.sucursalId ?? req.user?.id_sucursal ?? 0) || null;

const resolveScopedSucursalId = req => {
  const queryValue = Number(req.query?.sucursal ?? req.query?.id_sucursal);
  const hasQuery = Number.isFinite(queryValue) && queryValue > 0;
  const userSucursalId = getSucursalId(req);

  if (hasQuery) {
    if (ADMIN_ROLES.has(req.user?.rol) || queryValue === userSucursalId) {
      return queryValue;
    }
    return null;
  }

  return userSucursalId;
};

export async function listarPresupuestos(req, res) {
  try {
    const sucursalId = getSucursalId(req);
    if (!sucursalId) {
      return sendError(res, 'El usuario no tiene una sucursal asignada', 401);
    }
    const data = await listPresupuestos(sucursalId);
    return sendSuccess(res, data);
  } catch (error) {
    return handleControllerError(res, error, 'No se pudieron obtener las tablas de referencia');
  }
}

export async function crearPresupuesto(req, res) {
  try {
    const sucursalId = getSucursalId(req);
    if (!sucursalId) {
      return sendError(res, 'El usuario no tiene una sucursal asignada', 401);
    }
    const tipo = sanitizeString(req.body?.tipo);
    if (!tipo) {
      return sendError(res, 'Debe indicar el tipo de tabla a actualizar', 400);
    }

    switch (tipo) {
      case REFERENCIA_TIPOS.IPHONE_SELLADO: {
        const payload = sanitizeSelladoPayload(req.body);

        if (
          !validateRequired(
            [
              { value: payload.modelo, message: 'El modelo es obligatorio' },
              { value: payload.almacenamiento, message: 'El almacenamiento es obligatorio' },
              { value: payload.precioUSD ?? null, message: 'El precioUSD es obligatorio' }
            ],
            res
          )
        ) {
          return;
        }

        const registro = await createPrecioIphoneSellado({ ...payload, id_sucursal: sucursalId });
        return sendSuccess(res, { tipo, registro }, 201);
      }

      case REFERENCIA_TIPOS.IPHONE_USADO: {
        const payload = sanitizeUsadoPayload(req.body);

        if (
          !validateRequired(
            [
              { value: payload.modelo, message: 'El modelo es obligatorio' },
              { value: payload.almacenamiento, message: 'El almacenamiento es obligatorio' },
              { value: payload.bateria, message: 'El porcentaje de batería es obligatorio' },
              { value: payload.precioUSD ?? null, message: 'El precioUSD es obligatorio' }
            ],
            res
          )
        ) {
          return;
        }

        const registro = await createPrecioIphoneUsado({ ...payload, id_sucursal: sucursalId });
        return sendSuccess(res, { tipo, registro }, 201);
      }

      case REFERENCIA_TIPOS.MULTIMARCA: {
        const payload = sanitizeMultimarcaPayload(req.body);

        if (
          !validateRequired(
            [
              { value: payload.marca, message: 'La marca es obligatoria' },
              { value: payload.modelo, message: 'El modelo es obligatorio' },
              { value: payload.precioARS ?? null, message: 'El precioARS es obligatorio' }
            ],
            res
          )
        ) {
          return;
        }

        const registro = await createPrecioMultimarca({ ...payload, id_sucursal: sucursalId });
        return sendSuccess(res, { tipo, registro }, 201);
      }

      default:
        return sendError(res, 'Tipo de tabla de referencia inválido', 400);
    }
  } catch (error) {
    return handleControllerError(res, error, 'No se pudo registrar la referencia solicitada');
  }
}

export async function actualizarPresupuesto(req, res) {
  try {
    const sucursalId = getSucursalId(req);
    if (!sucursalId) {
      return sendError(res, 'El usuario no tiene una sucursal asignada', 401);
    }
    const tipo = sanitizeString(req.params?.tipo ?? req.body?.tipo);
    const id = Number(req.params?.id);

    if (!tipo || !id) {
      return sendError(res, 'Tipo e id son obligatorios', 400);
    }

    switch (tipo) {
      case REFERENCIA_TIPOS.IPHONE_SELLADO: {
        const payload = sanitizeSelladoPayload(req.body);
        if (
          !validateRequired(
            [
              { value: payload.modelo, message: 'El modelo es obligatorio' },
              { value: payload.almacenamiento, message: 'El almacenamiento es obligatorio' },
              { value: payload.precioUSD ?? null, message: 'El precioUSD es obligatorio' }
            ],
            res
          )
        ) {
          return;
        }
        const registro = await updatePrecioIphoneSellado(id, payload, sucursalId);
        if (!registro) {
          return sendError(res, 'Registro no encontrado para esta sucursal', 404);
        }
        return sendSuccess(res, { tipo, registro });
      }

      case REFERENCIA_TIPOS.IPHONE_USADO: {
        const payload = sanitizeUsadoPayload(req.body);
        if (
          !validateRequired(
            [
              { value: payload.modelo, message: 'El modelo es obligatorio' },
              { value: payload.almacenamiento, message: 'El almacenamiento es obligatorio' },
              { value: payload.bateria, message: 'El porcentaje de batería es obligatorio' },
              { value: payload.precioUSD ?? null, message: 'El precioUSD es obligatorio' }
            ],
            res
          )
        ) {
          return;
        }
        const registro = await updatePrecioIphoneUsado(id, payload, sucursalId);
        if (!registro) {
          return sendError(res, 'Registro no encontrado para esta sucursal', 404);
        }
        return sendSuccess(res, { tipo, registro });
      }

      case REFERENCIA_TIPOS.MULTIMARCA: {
        const payload = sanitizeMultimarcaPayload(req.body);
        if (
          !validateRequired(
            [
              { value: payload.marca, message: 'La marca es obligatoria' },
              { value: payload.modelo, message: 'El modelo es obligatorio' },
              { value: payload.precioARS ?? null, message: 'El precioARS es obligatorio' }
            ],
            res
          )
        ) {
          return;
        }
        const registro = await updatePrecioMultimarca(id, payload, sucursalId);
        if (!registro) {
          return sendError(res, 'Registro no encontrado para esta sucursal', 404);
        }
        return sendSuccess(res, { tipo, registro });
      }

      default:
        return sendError(res, 'Tipo de tabla de referencia inválido', 400);
    }
  } catch (error) {
    return handleControllerError(res, error, 'No se pudo actualizar la referencia solicitada');
  }
}

export async function eliminarPresupuesto(req, res) {
  try {
    const sucursalId = getSucursalId(req);
    if (!sucursalId) {
      return sendError(res, 'El usuario no tiene una sucursal asignada', 401);
    }
    const tipo = sanitizeString(req.params?.tipo ?? req.body?.tipo);
    const id = Number(req.params?.id);

    if (!tipo || !id) {
      return sendError(res, 'Tipo e id son obligatorios', 400);
    }

    let eliminados = 0;
    switch (tipo) {
      case REFERENCIA_TIPOS.IPHONE_SELLADO:
        eliminados = await deletePrecioIphoneSellado(id, sucursalId);
        break;
      case REFERENCIA_TIPOS.IPHONE_USADO:
        eliminados = await deletePrecioIphoneUsado(id, sucursalId);
        break;
      case REFERENCIA_TIPOS.MULTIMARCA:
        eliminados = await deletePrecioMultimarca(id, sucursalId);
        break;
      default:
        return sendError(res, 'Tipo de tabla de referencia inválido', 400);
    }

    if (!eliminados) {
      return sendError(res, 'Registro no encontrado', 404);
    }

    return sendSuccess(res, { tipo, id, eliminado: true });
  } catch (error) {
    return handleControllerError(res, error, 'No se pudo eliminar la referencia solicitada');
  }
}

const handleListadoPorTipo = async (req, res, fetcher, errorMessage) => {
  try {
    const sucursalId = resolveScopedSucursalId(req);
    if (!sucursalId) {
      const requested = Number(req.query?.sucursal ?? req.query?.id_sucursal);
      const statusCode = Number.isFinite(requested) && requested > 0 ? 403 : 401;
      return sendError(res, 'No tenés permisos para consultar esta sucursal', statusCode);
    }
    const data = await fetcher(sucursalId);
    return sendSuccess(res, data);
  } catch (error) {
    return handleControllerError(res, error, errorMessage);
  }
};

export const listarIphoneSelladosPorSucursal = (req, res) =>
  handleListadoPorTipo(req, res, listIphoneSellados, 'No se pudieron obtener los iPhone sellados');

export const listarIphoneUsadosPorSucursal = (req, res) =>
  handleListadoPorTipo(req, res, listIphoneUsados, 'No se pudieron obtener los iPhone usados');

export const listarMultimarcaPorSucursal = (req, res) =>
  handleListadoPorTipo(req, res, listPresupuestosMultimarca, 'No se pudo obtener la tabla multimarca');



