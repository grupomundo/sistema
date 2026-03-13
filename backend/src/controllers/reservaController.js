import {
  createReserva,
  deleteReserva,
  getReservaById,
  listReservas,
  updateReserva
} from '../models/reservaModel.js';
import { registrarMovimiento } from '../models/cajaModel.js';
import { handleControllerError, sendError, sendSuccess } from '../utils/httpResponses.js';
import { getClienteById } from '../models/clienteModel.js';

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
const ESTADOS_VALIDOS = new Set(['Pendiente', 'Falta entregar', 'Finalizada', 'Cancelada']);
const MONEDAS_VALIDAS = new Set(['ARS', 'USD']);

const normalizeEstado = value => {
  const sanitized = sanitizeString(value);
  if (!sanitized) return null;
  const estado = sanitized.toLowerCase();
  if (estado === 'pendiente') return 'Pendiente';
  if (estado === 'falta entregar') return 'Falta entregar';
  if (estado === 'finalizada') return 'Finalizada';
  if (estado === 'cancelada') return 'Cancelada';
  return null;
};

const normalizeFecha = value => {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

export async function listarReservas(req, res) {
  try {
    const estado = normalizeEstado(req.query?.estado);
    const requestedSucursal = toPositiveInt(req.query?.id_sucursal);
    const soloSenas = String(req.query?.solo_senas || '').toLowerCase() === 'true';
    const idSucursal = isAdmin(req.user?.rol) ? requestedSucursal ?? null : req.user?.id_sucursal;

    const reservas = await listReservas({
      id_sucursal: idSucursal,
      estado: estado ?? null,
      solo_senas: soloSenas
    });

    return sendSuccess(res, reservas);
  } catch (error) {
    return handleControllerError(res, error, 'No se pudieron obtener las reservas');
  }
}

export async function obtenerReserva(req, res) {
  try {
    const idReserva = toPositiveInt(req.params?.id_reserva ?? req.params?.id);
    if (!idReserva) {
      return sendError(res, 'id_reserva inválido', 400);
    }

    const reserva = await getReservaById(idReserva);
    if (!reserva) {
      return sendError(res, 'Reserva no encontrada', 404);
    }

    if (!isAdmin(req.user?.rol) && reserva.id_sucursal !== req.user?.id_sucursal) {
      return sendError(res, 'No autorizado para ver esta reserva', 403);
    }

    return sendSuccess(res, reserva);
  } catch (error) {
    return handleControllerError(res, error, 'No se pudo obtener la reserva');
  }
}

export async function crearReserva(req, res) {
  try {
    const id_sucursal = toPositiveInt(req.body?.id_sucursal) ?? req.user?.id_sucursal;
    if (!id_sucursal) {
      return sendError(res, 'Debe indicar la sucursal', 400);
    }

    const id_cliente = toPositiveInt(req.body?.id_cliente);
    if (!id_cliente) {
      return sendError(res, 'Debe indicar un cliente válido', 400);
    }
    const cliente = await getClienteById(id_cliente);
    if (!cliente) {
      return sendError(res, 'Cliente no encontrado', 404);
    }

    const monto = toNumber(req.body?.monto);
    if (monto === null || monto <= 0) {
      return sendError(res, 'Debe indicar un monto válido mayor a 0', 400);
    }

    const moneda = (sanitizeString(req.body?.moneda) || 'ARS').toUpperCase();
    if (!MONEDAS_VALIDAS.has(moneda)) {
      return sendError(res, 'Moneda inválida', 400);
    }

    const estado = normalizeEstado(req.body?.estado) || 'Pendiente';
    if (!ESTADOS_VALIDOS.has(estado)) {
      return sendError(res, 'Estado inválido', 400);
    }

    const fechaSenadoRaw = req.body?.fecha_senado;
    const fecha_senado = fechaSenadoRaw && String(fechaSenadoRaw).trim() ? normalizeFecha(fechaSenadoRaw) : null;
    if (fechaSenadoRaw && String(fechaSenadoRaw).trim() && fecha_senado === null) {
      return sendError(res, 'fecha_senado inválida', 400);
    }

    const fechaEntregaRaw = req.body?.fecha_entrega;
    let fecha_entrega = fechaEntregaRaw && String(fechaEntregaRaw).trim() ? normalizeFecha(fechaEntregaRaw) : null;
    if (fechaEntregaRaw && String(fechaEntregaRaw).trim() && fecha_entrega === null) {
      return sendError(res, 'fecha_entrega inválida', 400);
    }
    if (estado === 'Finalizada' && !fecha_entrega) {
      fecha_entrega = new Date();
    }
    if (estado !== 'Finalizada') {
      fecha_entrega = null;
    }

    const id_caja = toPositiveInt(req.body?.id_caja) || null;

    const payload = {
      id_sucursal,
      id_cliente,
      tipo: 'iPhone',
      id_item: 0,
      id_caja,
      monto,
      moneda,
      cliente: `${cliente.nombre || ''} ${cliente.apellido || ''}`.trim() || null,
      telefono: cliente.telefono || null,
      estado,
      fecha: req.body?.fecha ?? new Date(),
      fecha_senado: fecha_senado || new Date(),
      fecha_entrega,
      modelo_equipo: sanitizeString(req.body?.modelo_equipo) || null,
      color_equipo: sanitizeString(req.body?.color_equipo) || null,
      almacenamiento_equipo: sanitizeString(req.body?.almacenamiento_equipo) || null
    };

    const idReserva = await createReserva(payload);

    if (id_caja && monto > 0) {
      const clienteNombre = `${cliente.nombre || ''} ${cliente.apellido || ''}`.trim();
      await registrarMovimiento({
        id_sucursal,
        id_caja_destino: id_caja,
        tipo: 'Ingreso',
        categoria: 'Seña',
        metodo_pago: 'Seña',
        moneda,
        monto,
        descripcion: `Seña #${idReserva} - ${clienteNombre}`,
        fecha: new Date(),
        id_usuario: req.user?.id_usuario
      }, null, { legacy: false });
    }

    const reserva = await getReservaById(idReserva);
    return sendSuccess(res, reserva, 201);
  } catch (error) {
    if (
      error.code === 'ER_BAD_FIELD_ERROR' ||
      error.code === 'ER_TRUNCATED_WRONG_VALUE_FOR_FIELD' ||
      error.code === 'ER_NO_REFERENCED_ROW_2'
    ) {
      return sendError(res, `Error en los datos: ${error.message}`, 400);
    }
    return handleControllerError(res, error, 'No se pudo crear la reserva');
  }
}

export async function actualizarReserva(req, res) {
  try {
    const idReserva = toPositiveInt(req.params?.id_reserva ?? req.params?.id);
    if (!idReserva) {
      return sendError(res, 'id_reserva inválido', 400);
    }

    const existente = await getReservaById(idReserva);
    if (!existente) {
      return sendError(res, 'Reserva no encontrada', 404);
    }

    if (!isAdmin(req.user?.rol) && existente.id_sucursal !== req.user?.id_sucursal) {
      return sendError(res, 'No autorizado para modificar esta reserva', 403);
    }
    if (existente.tipo !== 'iPhone' || Number(existente.id_item) !== 0) {
      return sendError(res, 'Este endpoint solo permite editar señas de iPhone', 400);
    }

    const id_cliente =
      req.body?.id_cliente !== undefined ? toPositiveInt(req.body?.id_cliente) : undefined;
    if (req.body?.id_cliente !== undefined && !id_cliente) {
      return sendError(res, 'Debe indicar un cliente válido', 400);
    }
    let cliente = null;
    if (id_cliente) {
      cliente = await getClienteById(id_cliente);
      if (!cliente) {
        return sendError(res, 'Cliente no encontrado', 404);
      }
    }

    const estadoRecibido = req.body?.estado !== undefined ? normalizeEstado(req.body?.estado) : undefined;
    if (req.body?.estado !== undefined && !estadoRecibido) {
      return sendError(res, 'Estado inválido', 400);
    }
    const estadoFinal = estadoRecibido ?? existente.estado;
    if (!ESTADOS_VALIDOS.has(estadoFinal)) {
      return sendError(res, 'Estado inválido', 400);
    }

    const monto = toNumber(req.body?.monto);
    if (req.body?.monto !== undefined && (monto === null || monto <= 0)) {
      return sendError(res, 'Debe indicar un monto válido mayor a 0', 400);
    }

    const moneda =
      req.body?.moneda !== undefined
        ? (sanitizeString(req.body?.moneda) || '').toUpperCase()
        : undefined;
    if (moneda !== undefined && !MONEDAS_VALIDAS.has(moneda)) {
      return sendError(res, 'Moneda inválida', 400);
    }

    const fechaSenadoRaw = req.body?.fecha_senado;
    const fecha_senado = fechaSenadoRaw && String(fechaSenadoRaw).trim() ? normalizeFecha(fechaSenadoRaw) : undefined;
    if (fechaSenadoRaw && String(fechaSenadoRaw).trim() && fecha_senado === null) {
      return sendError(res, 'fecha_senado inválida', 400);
    }

    const fechaEntregaRaw = req.body?.fecha_entrega;
    let fecha_entrega = fechaEntregaRaw && String(fechaEntregaRaw).trim() ? normalizeFecha(fechaEntregaRaw) : undefined;
    if (fechaEntregaRaw && String(fechaEntregaRaw).trim() && fecha_entrega === null) {
      return sendError(res, 'fecha_entrega inválida', 400);
    }
    if (estadoFinal === 'Finalizada' && !fecha_entrega) {
      fecha_entrega = existente.fecha_entrega || new Date();
    }
    if (estadoFinal !== 'Finalizada') {
      fecha_entrega = null;
    }

    const id_caja_update = req.body?.id_caja !== undefined ? toPositiveInt(req.body?.id_caja) : undefined;

    const payload = {
      id_sucursal:
        req.body?.id_sucursal !== undefined ? toPositiveInt(req.body?.id_sucursal) : undefined,
      id_cliente: id_cliente ?? undefined,
      tipo: 'iPhone',
      id_item: 0,
      id_caja: id_caja_update,
      monto: monto ?? undefined,
      moneda: moneda ?? undefined,
      cliente: cliente
        ? `${cliente.nombre || ''} ${cliente.apellido || ''}`.trim() || null
        : undefined,
      telefono: cliente ? cliente.telefono || null : undefined,
      estado: estadoFinal,
      fecha: req.body?.fecha,
      fecha_senado: fecha_senado ?? undefined,
      fecha_entrega,
      modelo_equipo: req.body?.modelo_equipo !== undefined ? (sanitizeString(req.body.modelo_equipo) || null) : undefined,
      color_equipo: req.body?.color_equipo !== undefined ? (sanitizeString(req.body.color_equipo) || null) : undefined,
      almacenamiento_equipo: req.body?.almacenamiento_equipo !== undefined ? (sanitizeString(req.body.almacenamiento_equipo) || null) : undefined
    };

    if (req.body?.id_sucursal !== undefined && !payload.id_sucursal) {
      return sendError(res, 'Debe indicar una sucursal válida', 400);
    }

    if (!Object.values(payload).some(value => value !== undefined && value !== null && value !== '')) {
      return sendError(res, 'No se enviaron datos para actualizar', 400);
    }

    await updateReserva(idReserva, payload);
    const reserva = await getReservaById(idReserva);
    return sendSuccess(res, reserva);
  } catch (error) {
    return handleControllerError(res, error, 'No se pudo actualizar la reserva');
  }
}

export async function eliminarReserva(req, res) {
  try {
    const idReserva = toPositiveInt(req.params?.id_reserva ?? req.params?.id);
    if (!idReserva) {
      return sendError(res, 'id_reserva inválido', 400);
    }

    const existente = await getReservaById(idReserva);
    if (!existente) {
      return sendError(res, 'Reserva no encontrada', 404);
    }

    if (!isAdmin(req.user?.rol) && existente.id_sucursal !== req.user?.id_sucursal) {
      return sendError(res, 'No autorizado para eliminar esta reserva', 403);
    }

    await deleteReserva(idReserva);
    return sendSuccess(res, { id_reserva: idReserva, eliminado: true });
  } catch (error) {
    return handleControllerError(res, error, 'No se pudo eliminar la reserva');
  }
}

export async function cancelarReserva(req, res) {
  try {
    const idReserva = toPositiveInt(req.params?.id_reserva ?? req.params?.id);
    if (!idReserva) {
      return sendError(res, 'id_reserva inválido', 400);
    }

    const existente = await getReservaById(idReserva);
    if (!existente) {
      return sendError(res, 'Reserva no encontrada', 404);
    }

    if (!isAdmin(req.user?.rol) && existente.id_sucursal !== req.user?.id_sucursal) {
      return sendError(res, 'No autorizado para cancelar esta reserva', 403);
    }

    if (existente.estado === 'Cancelada') {
      return sendError(res, 'La reserva ya está cancelada', 400);
    }

    const devolverDinero = req.body?.devolver_dinero === true;

    await updateReserva(idReserva, { estado: 'Cancelada' });

    if (devolverDinero && existente.id_caja && existente.monto > 0) {
      const clienteNombre = existente.cliente
        ? `${existente.cliente.nombre || ''} ${existente.cliente.apellido || ''}`.trim()
        : '';
      await registrarMovimiento({
        id_sucursal: existente.id_sucursal,
        id_caja_origen: existente.id_caja,
        tipo: 'Egreso',
        categoria: 'Devolución Seña',
        metodo_pago: 'Devolución',
        moneda: existente.moneda || 'ARS',
        monto: existente.monto,
        descripcion: `Devolución seña #${idReserva}${clienteNombre ? ` - ${clienteNombre}` : ''}`,
        fecha: new Date(),
        id_usuario: req.user?.id_usuario
      }, null, { legacy: false });
    }

    const reserva = await getReservaById(idReserva);
    return sendSuccess(res, { ...reserva, dinero_devuelto: devolverDinero });
  } catch (error) {
    return handleControllerError(res, error, 'No se pudo cancelar la reserva');
  }
}


