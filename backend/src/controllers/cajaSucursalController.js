import {
  createCaja,
  deleteCaja,
  getCajaById,
  listCajas,
  updateCaja
} from '../models/cajaSucursalModel.js';
import {
  listarMovimientos as listCajaMovements,
  listarCierres,
  obtenerResumenMovimientos,
  obtenerSeriesDiarias,
  obtenerPorMetodo,
  obtenerPorCaja,
  abrirCaja,
  cerrarCaja,
  registrarTransferencia,
  registrarAjuste,
  actualizarMovimiento,
  eliminarMovimiento
} from '../models/cajaModel.js';
import { normalizePagination } from '../utils/pagination.js';
import { handleControllerError, sendError, sendSuccess } from '../utils/httpResponses.js';

const toPositiveInt = value => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

const toNumber = value => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const sanitizeString = value => {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const trimmed = String(value).trim();
  return trimmed || null;
};

const isAdmin = rol => ['admin', 'superadmin'].includes(rol);

const normalizeTipoMovimiento = value => {
  const sanitized = sanitizeString(value);
  if (!sanitized) return null;
  const lower = sanitized.toLowerCase();
  if (['ingreso', 'egreso', 'transferencia'].includes(lower)) {
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  }
  return sanitized;
};

const normalizeDateParam = (value, endOfDay = false) => {
  const sanitized = sanitizeString(value);
  if (!sanitized) return null;
  if (sanitized.length === 10) {
    return endOfDay ? `${sanitized} 23:59:59` : `${sanitized} 00:00:00`;
  }
  const parsed = new Date(sanitized);
  if (Number.isNaN(parsed.getTime())) return null;
  return sanitized;
};

export async function listarCajas(req, res) {
  try {
    const estado = sanitizeString(req.query?.estado);
    const requestedSucursal = toPositiveInt(req.query?.id_sucursal);
    const idSucursal = isAdmin(req.user?.rol) ? requestedSucursal ?? null : req.user?.id_sucursal;

    const cajas = await listCajas({
      id_sucursal: idSucursal,
      estado: estado ?? null
    });

    return sendSuccess(res, cajas);
  } catch (error) {
    return handleControllerError(res, error, 'No se pudieron obtener las cajas');
  }
}

export async function listarMovimientosCaja(req, res) {
  try {
    // Validar que req.user esté definido
    if (!req.user) {
      return sendError(res, 'Usuario no autenticado', 401);
    }

    // Si es admin, puede especificar otra sucursal, sino usa la del usuario
    const requestedSucursal = toPositiveInt(req.query?.id_sucursal);
    const idSucursal = isAdmin(req.user?.rol) 
      ? (requestedSucursal ?? req.user?.id_sucursal ?? null)
      : req.user?.id_sucursal ?? null;

    if (!idSucursal) {
      return sendError(res, 'No se pudo determinar la sucursal del usuario', 400);
    }

    const { limit, offset } = normalizePagination(req.query);
    const resultado = await listCajaMovements(
      {
        id_sucursal: idSucursal,
        id_caja: toPositiveInt(req.query?.id_caja),
        tipo: normalizeTipoMovimiento(req.query?.tipo),
        metodo_pago: sanitizeString(req.query?.metodo_pago),
        usuario: toPositiveInt(req.query?.id_usuario),
        desde: normalizeDateParam(req.query?.desde, false),
        hasta: normalizeDateParam(req.query?.hasta, true),
        texto: sanitizeString(req.query?.texto)
      },
      { limit: Number(limit) || 50, offset: Number(offset) || 0 }
    );

    return sendSuccess(res, resultado.rows, 200, {
      total: resultado.total,
      limit,
      offset
    });
  } catch (error) {
    return handleControllerError(res, error, 'No se pudieron obtener los movimientos de caja');
  }
}

export async function actualizarMovimientoCaja(req, res) {
  try {
    if (!req.user) return sendError(res, 'Usuario no autenticado', 401);
    const idMov = toPositiveInt(req.params?.id);
    if (!idMov) return sendError(res, 'ID de movimiento inválido', 400);

    const idSucursal = isAdmin(req.user?.rol) ? toPositiveInt(req.body?.id_sucursal) ?? req.user?.id_sucursal : req.user?.id_sucursal;
    if (!idSucursal) return sendError(res, 'No se pudo determinar la sucursal', 400);

    const body = req.body || {};
    const payload = {};
    if (body.descripcion !== undefined) payload.descripcion = sanitizeString(body.descripcion);
    if (body.monto !== undefined) payload.monto = toNumber(body.monto);
    if (body.fecha !== undefined) {
      const f = typeof body.fecha === 'string' ? body.fecha.replace('T', ' ').slice(0, 19) : body.fecha;
      payload.fecha = f && f.length >= 16 ? (f.length === 16 ? `${f}:00` : f) : body.fecha;
    }
    if (body.categoria !== undefined) payload.categoria = sanitizeString(body.categoria);
    if (body.metodo_pago !== undefined) payload.metodo_pago = sanitizeString(body.metodo_pago);
    if (body.tipo !== undefined) payload.tipo = normalizeTipoMovimiento(body.tipo);
    if (body.id_caja_origen !== undefined) payload.id_caja_origen = toPositiveInt(body.id_caja_origen) || null;
    if (body.id_caja_destino !== undefined) payload.id_caja_destino = toPositiveInt(body.id_caja_destino) || null;
    if (body.moneda !== undefined) payload.moneda = sanitizeString(body.moneda);

    const actualizado = await actualizarMovimiento(idMov, payload, idSucursal);
    if (!actualizado) return sendError(res, 'Movimiento no encontrado', 404);
    return sendSuccess(res, actualizado);
  } catch (error) {
    return handleControllerError(res, error, 'No se pudo actualizar el movimiento');
  }
}

export async function eliminarMovimientoCaja(req, res) {
  try {
    if (!req.user) return sendError(res, 'Usuario no autenticado', 401);
    const idMov = toPositiveInt(req.params?.id);
    if (!idMov) return sendError(res, 'ID de movimiento inválido', 400);

    const idSucursal = isAdmin(req.user?.rol) ? toPositiveInt(req.query?.id_sucursal) ?? req.user?.id_sucursal : req.user?.id_sucursal;
    if (!idSucursal) return sendError(res, 'No se pudo determinar la sucursal', 400);

    await eliminarMovimiento(idMov, idSucursal);
    return sendSuccess(res, { id_movimiento: idMov, eliminado: true });
  } catch (error) {
    return handleControllerError(res, error, 'No se pudo eliminar el movimiento');
  }
}

export async function dashboardCaja(req, res) {
  try {
    if (!req.user) {
      return sendError(res, 'Usuario no autenticado', 401);
    }

    const requestedSucursal = toPositiveInt(req.query?.id_sucursal);
    const idSucursal = isAdmin(req.user?.rol)
      ? (requestedSucursal ?? req.user?.id_sucursal ?? null)
      : req.user?.id_sucursal ?? null;

    if (!idSucursal) {
      return sendError(res, 'No se pudo determinar la sucursal del usuario', 400);
    }

    const idCaja = toPositiveInt(req.query?.id_caja);
    const desde = normalizeDateParam(req.query?.desde, false);
    const hasta = normalizeDateParam(req.query?.hasta, true);

    const resumen = await obtenerResumenMovimientos({ id_sucursal: idSucursal, id_caja: idCaja, desde, hasta });
    const series = await obtenerSeriesDiarias({ id_sucursal: idSucursal, id_caja: idCaja, desde, hasta });
    const porMetodo = await obtenerPorMetodo({ id_sucursal: idSucursal, id_caja: idCaja, desde, hasta });
    const cajas = await obtenerPorCaja({ id_sucursal: idSucursal, desde, hasta });

    let comparativa = { ingresos: 0, egresos: 0, balance: 0, movimientos: 0 };
    const desdeDate = desde ? new Date(desde) : null;
    const hastaDate = hasta ? new Date(hasta) : null;
    if (desdeDate && hastaDate && !Number.isNaN(desdeDate.getTime()) && !Number.isNaN(hastaDate.getTime())) {
      const diffMs = hastaDate.getTime() - desdeDate.getTime();
      const prevHasta = new Date(desdeDate.getTime() - 24 * 60 * 60 * 1000);
      const prevDesde = new Date(prevHasta.getTime() - diffMs);
      const prevDesdeStr = prevDesde.toISOString().slice(0, 10);
      const prevHastaStr = prevHasta.toISOString().slice(0, 10);
      const prevResumen = await obtenerResumenMovimientos({
        id_sucursal: idSucursal,
        id_caja: idCaja,
        desde: prevDesdeStr,
        hasta: prevHastaStr
      });
      comparativa = {
        ingresos: Number(prevResumen.ingresos ?? 0),
        egresos: Number(prevResumen.egresos ?? 0),
        balance: Number(prevResumen.ingresos ?? 0) - Number(prevResumen.egresos ?? 0),
        movimientos: Number(prevResumen.movimientos ?? 0)
      };
    }

    const balance = Number(resumen.ingresos ?? 0) - Number(resumen.egresos ?? 0);

    return sendSuccess(res, {
      rango: { desde, hasta },
      resumen: {
        ingresos: Number(resumen.ingresos ?? 0),
        egresos: Number(resumen.egresos ?? 0),
        balance,
        movimientos: Number(resumen.movimientos ?? 0),
        transferencias: Number(resumen.transferencias ?? 0)
      },
      comparativa,
      series: series.map((item) => ({
        fecha: item.fecha,
        ingresos: Number(item.ingresos ?? 0),
        egresos: Number(item.egresos ?? 0),
        balance: Number(item.ingresos ?? 0) - Number(item.egresos ?? 0)
      })),
      porMetodo: porMetodo.map((item) => ({
        metodo_pago: item.metodo_pago,
        ingresos: Number(item.ingresos ?? 0),
        egresos: Number(item.egresos ?? 0),
        total: Number(item.ingresos ?? 0) + Number(item.egresos ?? 0),
        cantidad: Number(item.cantidad ?? 0)
      })),
      cajas: cajas.map((item) => ({
        id_caja: item.id_caja,
        nombre: item.nombre,
        moneda: item.moneda,
        ingresos: Number(item.ingresos ?? 0),
        egresos: Number(item.egresos ?? 0),
        balance: Number(item.ingresos ?? 0) - Number(item.egresos ?? 0)
      }))
    });
  } catch (error) {
    return handleControllerError(res, error, 'No se pudo obtener el dashboard de caja');
  }
}

export async function abrirCajaSucursal(req, res) {
  try {
    const idCaja = toPositiveInt(req.body?.id_caja);
    if (!idCaja) {
      return sendError(res, 'id_caja inválido', 400);
    }

    const caja = await getCajaById(idCaja);
    if (!caja) {
      return sendError(res, 'Caja no encontrada', 404);
    }

    if (!isAdmin(req.user?.rol) && caja.id_sucursal !== req.user?.id_sucursal) {
      return sendError(res, 'No autorizado para abrir esta caja', 403);
    }

    const saldoInicial = toNumber(req.body?.saldo_inicial);
    const fechaApertura = req.body?.fecha_apertura ?? new Date();
    const observaciones = sanitizeString(req.body?.observaciones);

    const resultado = await abrirCaja({
      id_caja: idCaja,
      id_sucursal: caja.id_sucursal,
      id_usuario: req.user?.id_usuario ?? null,
      saldo_inicial: saldoInicial,
      fecha_apertura: fechaApertura,
      observaciones,
      moneda: caja.moneda
    });

    const actualizada = await getCajaById(idCaja);
    return sendSuccess(res, { ...actualizada, apertura: resultado }, 201);
  } catch (error) {
    return handleControllerError(res, error, 'No se pudo abrir la caja');
  }
}

export async function cerrarCajaSucursal(req, res) {
  try {
    const idCaja = toPositiveInt(req.body?.id_caja);
    if (!idCaja) {
      return sendError(res, 'id_caja inválido', 400);
    }

    const caja = await getCajaById(idCaja);
    if (!caja) {
      return sendError(res, 'Caja no encontrada', 404);
    }

    if (!isAdmin(req.user?.rol) && caja.id_sucursal !== req.user?.id_sucursal) {
      return sendError(res, 'No autorizado para cerrar esta caja', 403);
    }

    const saldoFinal = toNumber(req.body?.saldo_final);
    const fechaCierre = req.body?.fecha_cierre ?? new Date();
    const observaciones = sanitizeString(req.body?.observaciones);

    const resultado = await cerrarCaja({
      id_caja: idCaja,
      id_sucursal: caja.id_sucursal,
      id_usuario: req.user?.id_usuario ?? null,
      saldo_final: saldoFinal ?? undefined,
      fecha_cierre: fechaCierre,
      observaciones,
      moneda: caja.moneda
    });

    const actualizada = await getCajaById(idCaja);
    return sendSuccess(res, { caja: actualizada, ...resultado }, 200);
  } catch (error) {
    return handleControllerError(res, error, 'No se pudo cerrar la caja');
  }
}

export async function transferirCaja(req, res) {
  try {
    const idCajaOrigen = toPositiveInt(req.body?.id_caja_origen);
    const idCajaDestino = toPositiveInt(req.body?.id_caja_destino);
    const monto = toNumber(req.body?.monto);
    const moneda = sanitizeString(req.body?.moneda) ?? 'ARS';

    if (!idCajaOrigen || !idCajaDestino) {
      return sendError(res, 'Debe indicar cajas de origen y destino', 400);
    }
    if (monto === null || monto <= 0) {
      return sendError(res, 'El monto debe ser mayor a 0', 400);
    }

    const descripcion = sanitizeString(req.body?.descripcion);
    const fecha = req.body?.fecha ?? new Date();

    await registrarTransferencia({
      id_sucursal: req.user?.id_sucursal,
      id_caja_origen: idCajaOrigen,
      id_caja_destino: idCajaDestino,
      monto,
      moneda,
      descripcion,
      fecha,
      id_usuario: req.user?.id_usuario ?? null
    });

    return sendSuccess(res, { ok: true });
  } catch (error) {
    return handleControllerError(res, error, 'No se pudo registrar la transferencia');
  }
}

export async function ajustarCaja(req, res) {
  try {
    const idCaja = toPositiveInt(req.body?.id_caja);
    const tipo = normalizeTipoMovimiento(req.body?.tipo);
    const monto = toNumber(req.body?.monto);
    const moneda = sanitizeString(req.body?.moneda) ?? 'ARS';

    if (!idCaja) {
      return sendError(res, 'id_caja inválido', 400);
    }
    if (!['Ingreso', 'Egreso'].includes(tipo)) {
      return sendError(res, 'El tipo debe ser Ingreso o Egreso', 400);
    }
    if (monto === null || monto <= 0) {
      return sendError(res, 'El monto debe ser mayor a 0', 400);
    }

    const caja = await getCajaById(idCaja);
    if (!caja) {
      return sendError(res, 'Caja no encontrada', 404);
    }
    if (!isAdmin(req.user?.rol) && caja.id_sucursal !== req.user?.id_sucursal) {
      return sendError(res, 'No autorizado para ajustar esta caja', 403);
    }

    const CATEGORIAS_VALIDAS = [
      'Ajuste', 'Retiro Efectivo', 'Transferencia Bancaria',
      'Gasto', 'Ingreso Manual', 'Devolución', 'Otro'
    ];
    let categoria = sanitizeString(req.body?.categoria) ?? 'Ajuste';
    if (!CATEGORIAS_VALIDAS.includes(categoria)) {
      categoria = 'Ajuste';
    }

    const concepto = sanitizeString(req.body?.concepto);
    const descripcion = sanitizeString(req.body?.descripcion);
    const fecha = req.body?.fecha ?? new Date();

    const movimientoId = await registrarAjuste({
      id_sucursal: caja.id_sucursal,
      id_caja: idCaja,
      tipo,
      monto,
      moneda,
      categoria,
      concepto,
      descripcion,
      fecha,
      id_usuario: req.user?.id_usuario ?? null
    });

    return sendSuccess(res, { id_movimiento: movimientoId }, 201);
  } catch (error) {
    return handleControllerError(res, error, 'No se pudo registrar el ajuste');
  }
}

export async function listarCierresCaja(req, res) {
  try {
    if (!req.user) {
      return sendError(res, 'Usuario no autenticado', 401);
    }

    const requestedSucursal = toPositiveInt(req.query?.id_sucursal);
    const idSucursal = isAdmin(req.user?.rol)
      ? (requestedSucursal ?? req.user?.id_sucursal ?? null)
      : req.user?.id_sucursal ?? null;

    if (!idSucursal) {
      return sendError(res, 'No se pudo determinar la sucursal del usuario', 400);
    }

    const { limit, offset } = normalizePagination(req.query);
    const idCaja = toPositiveInt(req.query?.id_caja);

    const resultado = await listarCierres({
      id_sucursal: idSucursal,
      id_caja: idCaja,
      desde: req.query?.desde || null,
      hasta: req.query?.hasta || null,
      limit: Number(limit) || 20,
      offset: Number(offset) || 0
    });

    return sendSuccess(res, resultado.rows, 200, {
      total: resultado.total,
      limit,
      offset
    });
  } catch (error) {
    return handleControllerError(res, error, 'No se pudieron obtener los cierres de caja');
  }
}

export async function obtenerCaja(req, res) {
  try {
    const idCaja = toPositiveInt(req.params?.id_caja ?? req.params?.id);
    if (!idCaja) {
      return sendError(res, 'id_caja inválido', 400);
    }

    const caja = await getCajaById(idCaja);
    if (!caja) {
      return sendError(res, 'Caja no encontrada', 404);
    }

    if (!isAdmin(req.user?.rol) && caja.id_sucursal !== req.user?.id_sucursal) {
      return sendError(res, 'No autorizado para ver esta caja', 403);
    }

    return sendSuccess(res, caja);
  } catch (error) {
    return handleControllerError(res, error, 'No se pudo obtener la caja');
  }
}

export async function crearCaja(req, res) {
  try {
    const id_sucursal = toPositiveInt(req.body?.id_sucursal) ?? req.user?.id_sucursal;
    if (!id_sucursal) {
      return sendError(res, 'Debe indicar la sucursal', 400);
    }

    if (!isAdmin(req.user?.rol) && id_sucursal !== req.user?.id_sucursal) {
      return sendError(res, 'No autorizado para crear cajas en otra sucursal', 403);
    }

    const nombre = sanitizeString(req.body?.nombre);
    if (!nombre) {
      return sendError(res, 'El nombre de la caja es obligatorio', 400);
    }

    const saldoInicial = toNumber(req.body?.saldo_inicial) ?? 0;

    const payload = {
      id_sucursal,
      nombre,
      descripcion: sanitizeString(req.body?.descripcion),
      moneda: sanitizeString(req.body?.moneda) ?? 'USD',
      saldo_inicial: saldoInicial,
      saldo_actual: toNumber(req.body?.saldo_actual) ?? saldoInicial,
      estado: sanitizeString(req.body?.estado) ?? 'abierta',
      fecha_apertura: req.body?.fecha_apertura ?? new Date(),
      fecha_cierre: req.body?.fecha_cierre ?? null,
      usuario_apertura: toPositiveInt(req.body?.usuario_apertura) ?? req.user?.id_usuario ?? null,
      usuario_cierre: toPositiveInt(req.body?.usuario_cierre)
    };

    const idCaja = await createCaja(payload);
    const caja = await getCajaById(idCaja);
    return sendSuccess(res, caja, 201);
  } catch (error) {
    return handleControllerError(res, error, 'No se pudo crear la caja');
  }
}

export async function actualizarCaja(req, res) {
  try {
    const idCaja = toPositiveInt(req.params?.id_caja ?? req.params?.id);
    if (!idCaja) {
      return sendError(res, 'id_caja inválido', 400);
    }

    const existente = await getCajaById(idCaja);
    if (!existente) {
      return sendError(res, 'Caja no encontrada', 404);
    }

    if (!isAdmin(req.user?.rol) && existente.id_sucursal !== req.user?.id_sucursal) {
      return sendError(res, 'No autorizado para modificar esta caja', 403);
    }

    const payload = {
      id_sucursal: toPositiveInt(req.body?.id_sucursal),
      nombre: sanitizeString(req.body?.nombre),
      descripcion: sanitizeString(req.body?.descripcion),
      moneda: sanitizeString(req.body?.moneda),
      saldo_inicial: toNumber(req.body?.saldo_inicial),
      saldo_actual: toNumber(req.body?.saldo_actual),
      estado: sanitizeString(req.body?.estado),
      fecha_apertura: req.body?.fecha_apertura,
      fecha_cierre: req.body?.fecha_cierre,
      usuario_apertura: toPositiveInt(req.body?.usuario_apertura),
      usuario_cierre: toPositiveInt(req.body?.usuario_cierre)
    };

    if (!Object.values(payload).some(value => value !== undefined && value !== null && value !== '')) {
      return sendError(res, 'No se enviaron datos para actualizar', 400);
    }

    await updateCaja(idCaja, payload);
    const caja = await getCajaById(idCaja);
    return sendSuccess(res, caja);
  } catch (error) {
    return handleControllerError(res, error, 'No se pudo actualizar la caja');
  }
}

export async function eliminarCaja(req, res) {
  try {
    const idCaja = toPositiveInt(req.params?.id_caja ?? req.params?.id);
    if (!idCaja) {
      return sendError(res, 'id_caja inválido', 400);
    }

    const existente = await getCajaById(idCaja);
    if (!existente) {
      return sendError(res, 'Caja no encontrada', 404);
    }

    if (!isAdmin(req.user?.rol) && existente.id_sucursal !== req.user?.id_sucursal) {
      return sendError(res, 'No autorizado para eliminar esta caja', 403);
    }

    await deleteCaja(idCaja);
    return sendSuccess(res, { id_caja: idCaja, eliminado: true });
  } catch (error) {
    return handleControllerError(res, error, 'No se pudo eliminar la caja');
  }
}


