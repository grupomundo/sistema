import { asyncHandler } from '../middlewares/asyncHandler.js';
import {
  agregarObservacionServicioService,
  actualizarEstadoServicioTecnicoService,
  actualizarServicioTecnicoService,
  crearServicioTecnicoDesdeEquipoService,
  crearServicioTecnicoService,
  eliminarServicioTecnicoService,
  finalizarServicioTecnicoService,
  listarObservacionesServicioService,
  listarServiciosTecnicoService,
  obtenerServicioTecnicoService
} from '../services/servicioTecnicoService.js';
import { sendSuccess } from '../utils/httpResponses.js';
import { validationError } from '../utils/errors.js';

const parseNumber = value => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const parseOptionalInteger = value => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw validationError('ID inválido');
  }
  return parsed;
};

export const listarServiciosTecnico = asyncHandler(async (req, res) => {
  const estado = req.query?.estado ?? null;
  const tipo_servicio = req.query?.tipo_servicio ?? null;
  const q = req.query?.q ? String(req.query.q).trim() : null;
  const data = await listarServiciosTecnicoService({ estado, tipo_servicio, q });
  return sendSuccess(res, data);
});

export const obtenerServicioTecnico = asyncHandler(async (req, res) => {
  const servicio = await obtenerServicioTecnicoService(Number(req.params.id_servicio));
  return sendSuccess(res, servicio);
});

export const crearServicioTecnico = asyncHandler(async (req, res) => {
  const costoTrabajo = parseNumber(req.body?.costo_trabajo);
  const precioCobro = parseNumber(req.body?.precio_cobro);
  if (req.body?.costo_trabajo !== undefined && costoTrabajo === null) {
    throw validationError('costo_trabajo inválido');
  }
  if (req.body?.precio_cobro !== undefined && precioCobro === null) {
    throw validationError('precio_cobro inválido');
  }
  if (costoTrabajo !== null && costoTrabajo < 0) {
    throw validationError('costo_trabajo debe ser mayor o igual a 0');
  }
  if (precioCobro !== null && precioCobro < 0) {
    throw validationError('precio_cobro debe ser mayor o igual a 0');
  }

  const payload = {
    modelo: req.body?.modelo?.trim(),
    id_sucursal: req.body?.id_sucursal
      ? parseOptionalInteger(req.body.id_sucursal)
      : req.user?.id_sucursal ?? null,
    id_equipo: parseOptionalInteger(req.body?.id_equipo),
    id_item: parseOptionalInteger(req.body?.id_item),
    id_cliente: parseOptionalInteger(req.body?.id_cliente),
    id_venta: parseOptionalInteger(req.body?.id_venta),
    id_garantia: parseOptionalInteger(req.body?.id_garantia),
    color: req.body?.color?.trim() || null,
    almacenamiento: req.body?.almacenamiento?.trim() || null,
    bateria: req.body?.bateria?.trim() || null,
    imei: req.body?.imei?.trim() || null,
    usado_sellado: req.body?.usado_sellado?.trim() || 'Usado',
    estado: req.body?.estado?.trim() || 'pendiente',
    tipo_servicio: req.body?.tipo_servicio?.trim() || 'externo',
    origen_ingreso: req.body?.origen_ingreso?.trim() || null,
    observacion_inicial: req.body?.observacion_inicial?.trim() || null,
    diagnostico: req.body?.diagnostico?.trim() || null,
    detalle_reparacion: req.body?.detalle_reparacion?.trim() || null,
    detalles: req.body?.detalles?.trim() || null,
    costo_trabajo: costoTrabajo,
    precio_cobro: precioCobro,
    fecha_ingreso: req.body?.fecha_ingreso || null,
    fecha_trabajo: req.body?.fecha_trabajo || null
  };

  const servicio = await crearServicioTecnicoService(payload);
  return sendSuccess(res, servicio, 201);
});

export const actualizarServicioTecnico = asyncHandler(async (req, res) => {
  const costoTrabajo = parseNumber(req.body?.costo_trabajo);
  const precioCobro = parseNumber(req.body?.precio_cobro);
  if (req.body?.costo_trabajo !== undefined && costoTrabajo === null) {
    throw validationError('costo_trabajo inválido');
  }
  if (req.body?.precio_cobro !== undefined && precioCobro === null) {
    throw validationError('precio_cobro inválido');
  }
  if (costoTrabajo !== null && costoTrabajo < 0) {
    throw validationError('costo_trabajo debe ser mayor o igual a 0');
  }
  if (precioCobro !== null && precioCobro < 0) {
    throw validationError('precio_cobro debe ser mayor o igual a 0');
  }

  const payload = {
    modelo: req.body?.modelo?.trim(),
    id_sucursal: req.body?.id_sucursal !== undefined ? parseOptionalInteger(req.body.id_sucursal) : undefined,
    id_equipo: req.body?.id_equipo !== undefined ? parseOptionalInteger(req.body.id_equipo) : undefined,
    id_item: req.body?.id_item !== undefined ? parseOptionalInteger(req.body.id_item) : undefined,
    id_cliente: req.body?.id_cliente !== undefined ? parseOptionalInteger(req.body.id_cliente) : undefined,
    id_venta: req.body?.id_venta !== undefined ? parseOptionalInteger(req.body.id_venta) : undefined,
    id_garantia: req.body?.id_garantia !== undefined ? parseOptionalInteger(req.body.id_garantia) : undefined,
    color: req.body?.color?.trim(),
    almacenamiento: req.body?.almacenamiento?.trim(),
    bateria: req.body?.bateria?.trim(),
    imei: req.body?.imei?.trim(),
    usado_sellado: req.body?.usado_sellado?.trim(),
    estado: req.body?.estado?.trim(),
    tipo_servicio: req.body?.tipo_servicio?.trim(),
    origen_ingreso: req.body?.origen_ingreso?.trim(),
    observacion_inicial: req.body?.observacion_inicial?.trim(),
    diagnostico: req.body?.diagnostico?.trim(),
    detalle_reparacion: req.body?.detalle_reparacion?.trim(),
    detalles: req.body?.detalles?.trim(),
    costo_trabajo: req.body?.costo_trabajo !== undefined ? costoTrabajo : undefined,
    precio_cobro: req.body?.precio_cobro !== undefined ? precioCobro : undefined,
    fecha_ingreso: req.body?.fecha_ingreso,
    fecha_trabajo: req.body?.fecha_trabajo
  };

  Object.keys(payload).forEach(key => {
    if (payload[key] === undefined) {
      delete payload[key];
    }
  });

  const servicio = await actualizarServicioTecnicoService(
    Number(req.params.id_servicio),
    payload
  );
  return sendSuccess(res, servicio);
});

export const cambiarEstadoServicioTecnico = asyncHandler(async (req, res) => {
  const { estado } = req.body ?? {};
  if (!estado) {
    throw validationError('Debe indicar el estado');
  }
  const servicio = await actualizarEstadoServicioTecnicoService(
    Number(req.params.id_servicio),
    estado.trim()
  );
  return sendSuccess(res, servicio);
});

export const eliminarServicioTecnico = asyncHandler(async (req, res) => {
  const resultado = await eliminarServicioTecnicoService(Number(req.params.id_servicio));
  return sendSuccess(res, resultado);
});

export const crearServicioTecnicoDesdeEquipo = asyncHandler(async (req, res) => {
  const rawCosto = req.body?.costo_trabajo;
  const rawPrecio = req.body?.precio_cobro;
  const costoTrabajo = parseNumber(rawCosto);
  const precioCobro = parseNumber(rawPrecio);
  if (rawCosto !== undefined && rawCosto !== null && costoTrabajo === null) {
    throw validationError('costo_trabajo inválido');
  }
  if (rawPrecio !== undefined && rawPrecio !== null && precioCobro === null) {
    throw validationError('precio_cobro inválido');
  }

  const payload = {
    id_equipo: Number(req.body?.id_equipo),
    id_sucursal: req.body?.id_sucursal
      ? parseOptionalInteger(req.body.id_sucursal)
      : req.user?.id_sucursal ?? null,
    tipo_servicio: req.body?.tipo_servicio?.trim() || 'stock propio',
    id_cliente: parseOptionalInteger(req.body?.id_cliente),
    id_venta: parseOptionalInteger(req.body?.id_venta),
    diagnostico: req.body?.diagnostico?.trim() || null,
    detalle_reparacion: req.body?.detalle_reparacion?.trim() || null,
    detalles: req.body?.detalles?.trim() || null,
    costo_trabajo: costoTrabajo,
    precio_cobro: precioCobro,
    observacion_inicial: req.body?.observacion_inicial?.trim() || null,
    fecha_ingreso: req.body?.fecha_ingreso || null,
    fecha_trabajo: req.body?.fecha_trabajo || null
  };

  const servicio = await crearServicioTecnicoDesdeEquipoService(payload, {
    id_usuario: req.user?.id_usuario ?? null,
    id_sucursal: req.user?.id_sucursal ?? null
  });
  return sendSuccess(res, servicio, 201);
});

export const listarObservacionesServicio = asyncHandler(async (req, res) => {
  const observaciones = await listarObservacionesServicioService(Number(req.params.id_servicio));
  return sendSuccess(res, observaciones);
});

export const finalizarServicioTecnico = asyncHandler(async (req, res) => {
  const costoTrabajo = parseNumber(req.body?.costo_trabajo);
  const precioCobro = parseNumber(req.body?.precio_cobro);

  const payload = {
    id_sucursal_destino: Number(req.body?.id_sucursal_destino),
    costo_trabajo: costoTrabajo,
    precio_cobro: precioCobro,
    detalle_reparacion: req.body?.detalle_reparacion?.trim() || null,
    diagnostico: req.body?.diagnostico?.trim() || null,
    observacion_finalizacion: req.body?.observacion_finalizacion?.trim() || null
  };

  const servicio = await finalizarServicioTecnicoService(
    Number(req.params.id_servicio),
    payload,
    { id_usuario: req.user?.id_usuario ?? null }
  );
  return sendSuccess(res, servicio);
});

export const agregarObservacionServicio = asyncHandler(async (req, res) => {
  const data = await agregarObservacionServicioService(
    Number(req.params.id_servicio),
    { observacion: req.body?.observacion },
    { id_usuario: req.user?.id_usuario ?? null }
  );
  return sendSuccess(res, data, 201);
});
