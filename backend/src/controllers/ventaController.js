import {
  createVenta,
  deleteVenta,
  getEstadisticasEquipos,
  getEstadisticasIphones,
  getVentaById,
  getVentasBySucursal,
  listVentas,
  updateVenta
} from '../models/ventaModel.js';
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

const parsePlanCanje = value => {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
};

const normalizeItems = (items = [], defaultMoneda = 'USD') =>
  items
    .map(item => ({
      tipo_item: sanitizeString(item.tipo_item ?? item.tipo),
      referencia: sanitizeString(item.referencia),
      descripcion: sanitizeString(item.descripcion),
      cantidad: toNumber(item.cantidad) ?? 1,
      precio_unitario: toNumber(item.precio_unitario ?? item.precio),
      precio_total: toNumber(item.precio_total ?? item.total),
      moneda: sanitizeString(item.moneda) ?? defaultMoneda,
      id_equipo: toPositiveInt(item.id_equipo),
      id_producto: toPositiveInt(item.id_producto),
      id_item: toPositiveInt(item.id_item ?? item.id_producto), // id_item obligatorio en ventas_detalle; id_producto como fallback
      notas: sanitizeString(item.notas)
    }))
    .filter(item => item.descripcion || item.id_equipo || item.id_producto || item.id_item);

const normalizePagos = (pagos = [], defaultMoneda = 'USD') =>
  pagos
    .map(pago => ({
      metodo_pago: sanitizeString(pago.metodo_pago ?? pago.metodo),
      monto: toNumber(pago.monto),
      moneda: sanitizeString(pago.moneda) ?? defaultMoneda,
      referencia: sanitizeString(pago.referencia),
      id_caja: toPositiveInt(pago.id_caja),
      tarjeta: sanitizeString(pago.tarjeta),
      cantidad_cuotas: toPositiveInt(pago.cantidad_cuotas),
      precio_sin_impuestos: toNumber(pago.precio_sin_impuestos),
      mp_operacion: sanitizeString(
        pago.mp_operacion ?? pago.numero_operacion_mp ?? pago.mp_operacion_mp ?? pago.operacion
      ),
      notas: sanitizeString(pago.notas)
    }))
    .filter(pago => pago.metodo_pago || pago.monto !== null);

const isAdmin = rol => ['admin', 'superadmin'].includes(rol);

export async function listarVentas(req, res) {
  try {
    // Validar que req.user esté definido
    if (!req.user) {
      console.error('Error: req.user no está definido');
      return sendError(res, 'Usuario no autenticado', 401);
    }

    const limit = toPositiveInt(req.query?.limit) ?? null;
    const offset = toPositiveInt(req.query?.offset) ?? 0;
    const estado = sanitizeString(req.query?.estado);
    const requestedSucursal = toPositiveInt(req.query?.id_sucursal);

    const idSucursal = isAdmin(req.user?.rol) ? requestedSucursal : req.user?.id_sucursal;

    const options = {};
    if (limit) {
      options.limit = limit;
      options.offset = Math.max(0, offset);
    }

    // Solo agregar filtros si tienen valores válidos
    if (idSucursal) {
      options.id_sucursal = idSucursal;
    }
    if (estado) {
      options.estado = estado;
    }

    console.log('Consultando ventas con opciones:', options);
    const ventas = await listVentas(options);
    console.log(`Se encontraron ${Array.isArray(ventas) ? ventas.length : 0} ventas`);

    if (!Array.isArray(ventas)) {
      console.error('Error: listVentas no devolvió un array:', typeof ventas);
      return sendSuccess(res, []);
    }

    return sendSuccess(res, ventas);
  } catch (error) {
    console.error('Error en listarVentas:', error);
    console.error('Stack trace:', error.stack);
    console.error('Error name:', error.name);
    console.error('Error message:', error.message);
    return handleControllerError(res, error, 'No se pudieron obtener las ventas');
  }
}

export async function listarVentasPorSucursal(req, res) {
  try {
    const idSucursal = toPositiveInt(req.params?.id_sucursal);
    if (!idSucursal) {
      return sendError(res, 'id_sucursal inválido', 400);
    }

    if (!isAdmin(req.user?.rol) && idSucursal !== req.user?.id_sucursal) {
      return sendError(res, 'No autorizado para consultar otra sucursal', 403);
    }

    const ventas = await getVentasBySucursal(idSucursal);
    return sendSuccess(res, ventas);
  } catch (error) {
    return handleControllerError(res, error, 'No se pudieron obtener las ventas por sucursal');
  }
}

export async function obtenerVenta(req, res) {
  try {
    const idVenta = toPositiveInt(req.params?.id_venta ?? req.params?.id);
    if (!idVenta) {
      return sendError(res, 'id_venta inválido', 400);
    }

    const venta = await getVentaById(idVenta);
    if (!venta) {
      return sendError(res, 'Venta no encontrada', 404);
    }

    if (!isAdmin(req.user?.rol) && venta.id_sucursal !== req.user?.id_sucursal) {
      return sendError(res, 'No autorizado para ver esta venta', 403);
    }

    return sendSuccess(res, venta);
  } catch (error) {
    return handleControllerError(res, error, 'No se pudo obtener la venta');
  }
}

export async function crearVenta(req, res) {
  try {
    const id_sucursal = toPositiveInt(req.body?.id_sucursal) ?? req.user?.id_sucursal;
    if (!id_sucursal) {
      return sendError(res, 'Debe indicar la sucursal', 400);
    }

    const moneda = sanitizeString(req.body?.moneda) ?? 'USD';
    const itemsNorm = normalizeItems(req.body?.items ?? [], moneda);
    const pagosNorm = normalizePagos(req.body?.pagos ?? [], moneda);

    if (!itemsNorm.length) {
      return sendError(res, 'Debe incluir al menos un item en la venta', 400);
    }

    if (!pagosNorm.length) {
      return sendError(res, 'Debe incluir al menos un pago', 400);
    }

    const total = toNumber(req.body?.total);
    if (total === null) {
      return sendError(res, 'El total es obligatorio y lo define el frontend', 400);
    }

    const cotizacion = toNumber(req.body?.cotizacion);
    if (cotizacion === null || cotizacion <= 0) {
      return sendError(res, 'La cotización de la venta es obligatoria y la define el frontend', 400);
    }

    const payload = {
      id_sucursal,
      id_cliente: toPositiveInt(req.body?.id_cliente),
      id_usuario: req.user?.id_usuario ?? null,
      numero_venta: sanitizeString(req.body?.numero_venta),
      fecha: req.body?.fecha ?? new Date(),
      subtotal: toNumber(req.body?.subtotal),
      descuento: toNumber(req.body?.descuento),
      total,
      moneda,
      cotizacion,
      metodo_pago: sanitizeString(req.body?.metodo_pago),
      estado_venta: sanitizeString(req.body?.estado_venta) ?? 'pendiente',
      tipo: sanitizeString(req.body?.tipo), // Tipo de venta: iPhone, Multimarca, Producto
      plan_canje: parsePlanCanje(req.body?.plan_canje),
      notas: sanitizeString(req.body?.notas),
      items: itemsNorm,
      pagos: pagosNorm
    };

    const venta = await createVenta(payload);
    return sendSuccess(res, venta, 201);
  } catch (error) {
    return handleControllerError(res, error, 'No se pudo crear la venta');
  }
}

export async function actualizarVenta(req, res) {
  try {
    const idVenta = toPositiveInt(req.params?.id_venta ?? req.params?.id);
    if (!idVenta) {
      return sendError(res, 'id_venta inválido', 400);
    }

    const existente = await getVentaById(idVenta);
    if (!existente) {
      return sendError(res, 'Venta no encontrada', 404);
    }

    if (!isAdmin(req.user?.rol) && existente.id_sucursal !== req.user?.id_sucursal) {
      return sendError(res, 'No autorizado para modificar esta venta', 403);
    }

    const moneda = sanitizeString(req.body?.moneda) ?? existente.moneda ?? 'USD';
    const items =
      req.body?.items !== undefined ? normalizeItems(req.body.items, moneda) : undefined;
    const pagos =
      req.body?.pagos !== undefined ? normalizePagos(req.body.pagos, moneda) : undefined;

    // id_sucursal: columna NOT NULL; si no se envía o es inválido, usar el de la venta existente
    const id_sucursal = toPositiveInt(req.body?.id_sucursal) ?? existente?.id_sucursal;
    const payload = {
      ...(id_sucursal != null && { id_sucursal }),
      id_cliente: toPositiveInt(req.body?.id_cliente),
      numero_venta: sanitizeString(req.body?.numero_venta),
      fecha: req.body?.fecha,
      subtotal: toNumber(req.body?.subtotal),
      descuento: toNumber(req.body?.descuento),
      total: toNumber(req.body?.total),
      moneda,
      cotizacion: toNumber(req.body?.cotizacion),
      metodo_pago: sanitizeString(req.body?.metodo_pago),
      estado_venta: sanitizeString(req.body?.estado_venta),
      plan_canje: req.body?.plan_canje !== undefined ? parsePlanCanje(req.body.plan_canje) : undefined,
      notas: sanitizeString(req.body?.notas),
      items,
      pagos
    };

    if (
      !Object.values(payload).some(value => value !== undefined && value !== null && value !== '')
    ) {
      return sendError(res, 'No se enviaron datos para actualizar', 400);
    }

    const ventaActualizada = await updateVenta(idVenta, payload);
    return sendSuccess(res, ventaActualizada);
  } catch (error) {
    // Errores de validación del modelo (throw new Error) → 400 con mensaje claro
    if (error?.message && !error?.statusCode && !error?.code) {
      return sendError(res, error.message, 400);
    }
    return handleControllerError(res, error, 'No se pudo actualizar la venta');
  }
}

export async function obtenerEstadisticasEquipos(req, res) {
  try {
    if (!req.user) {
      return sendError(res, 'Usuario no autenticado', 401);
    }

    const requestedSucursal = toPositiveInt(req.query?.id_sucursal);
    const idSucursal = isAdmin(req.user?.rol) ? requestedSucursal : req.user?.id_sucursal;

    const desde = sanitizeString(req.query?.desde);
    const hasta = sanitizeString(req.query?.hasta);
    const tipoRaw = sanitizeString(req.query?.tipo);
    const tipos = tipoRaw ? tipoRaw.split(',').map(t => t.trim()).filter(Boolean) : undefined;

    const options = {};
    if (idSucursal) options.id_sucursal = idSucursal;
    if (desde) options.desde = desde;
    if (hasta) options.hasta = hasta;
    if (tipos) options.tipos = tipos;

    const rows = await getEstadisticasEquipos(options);
    return sendSuccess(res, rows);
  } catch (error) {
    return handleControllerError(res, error, 'No se pudieron obtener las estadísticas de equipos');
  }
}

export async function obtenerEstadisticasIphones(req, res) {
  req.query = { ...req.query, tipo: 'iPhone' };
  return obtenerEstadisticasEquipos(req, res);
}

export async function eliminarVenta(req, res) {
  try {
    const idVenta = toPositiveInt(req.params?.id_venta ?? req.params?.id);
    if (!idVenta) {
      return sendError(res, 'id_venta inválido', 400);
    }

    const existente = await getVentaById(idVenta);
    if (!existente) {
      return sendError(res, 'Venta no encontrada', 404);
    }

    if (!isAdmin(req.user?.rol) && existente.id_sucursal !== req.user?.id_sucursal) {
      return sendError(res, 'No autorizado para eliminar esta venta', 403);
    }

    await deleteVenta(idVenta);
    return sendSuccess(res, { id_venta: idVenta, eliminado: true });
  } catch (error) {
    return handleControllerError(res, error, 'No se pudo eliminar la venta');
  }
}


