import { asyncHandler } from '../middlewares/asyncHandler.js';
import {
  actualizarEstadoIphoneService,
  actualizarIphoneService,
  crearIphoneService,
  eliminarIphoneService,
  guardarPrecioIphoneService,
  listarIphonesService,
  migrarUbicacionesService,
  obtenerIphoneService,
  obtenerValorStockService
} from '../services/iphoneService.js';
import { esAdmin } from '../services/usuarioService.js';
import { sendSuccess } from '../utils/httpResponses.js';
import { validationError } from '../utils/errors.js';

const parseNumber = value => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const mapEstadoToDB = (estado) => {
  if (!estado) return estado;
  const trimmed = estado.trim();
  if (trimmed === 'Servicio Técnico' || trimmed === 'Servicio Tecnico') {
    return 'Servicio Tcnico';
  }
  return trimmed;
};

export const listarIphones = asyncHandler(async (req, res) => {
  const estado = req.query?.estado;
  const idSucursal = req.user?.id_sucursal;
  if (!idSucursal) {
    throw validationError('El usuario no tiene sucursal asignada');
  }
  const data = await listarIphonesService(idSucursal, { estado });
  return sendSuccess(res, data);
});

export const obtenerIphone = asyncHandler(async (req, res) => {
  const equipo = await obtenerIphoneService(Number(req.params.id_equipo));
  const todosLosPrecios = equipo.precios ?? [];
  const preciosVisibles = esAdmin(req.user)
    ? todosLosPrecios
    : todosLosPrecios.filter(precio => precio.id_sucursal === req.user.id_sucursal);
  const precioSucursal =
    todosLosPrecios.find(precio => precio.id_sucursal === req.user.id_sucursal) ?? null;

  return sendSuccess(res, {
    ...equipo,
    precio: precioSucursal,
    precio_usd: precioSucursal?.precio_usd ?? null,
    precios: preciosVisibles
  });
});

export const crearIphone = asyncHandler(async (req, res) => {
  // Validar que el usuario tenga sucursal asignada
  const idSucursalUsuario = req.user?.id_sucursal;
  if (!idSucursalUsuario) {
    throw validationError('El usuario no tiene sucursal asignada');
  }

  // Normalizar id_sucursal a número
  const sucursalId = Number(idSucursalUsuario);
  if (!sucursalId || !Number.isFinite(sucursalId) || (sucursalId !== 1 && sucursalId !== 2)) {
    throw validationError('El usuario debe tener una sucursal válida asignada (1 o 2)');
  }

  // Validar modelo (obligatorio)
  if (!req.body?.modelo || !req.body.modelo.trim()) {
    throw validationError('modelo es obligatorio');
  }

  const payload = {
    modelo: req.body.modelo.trim(),
    color: req.body.color?.trim() || null,
    almacenamiento: req.body.almacenamiento?.trim() || null,
    bateria: req.body.bateria?.trim() || null,
    imei: req.body.imei?.trim() || null,
    estado: mapEstadoToDB(req.body.estado?.trim() || 'Disponible'),
    usado_sellado: req.body.usado_sellado?.trim() || 'Usado',
    detalles: req.body.detalles?.trim() || null,
    fecha_ingreso: req.body.fecha_ingreso || null,
    ubicacion: req.body.ubicacion?.trim() || null,
    proveedor: req.body.proveedor?.trim() || null
  };

  // Validar precio_usd (obligatorio)
  let precio = undefined;
  if (req.body?.precio_usd !== undefined && req.body.precio_usd !== null && req.body.precio_usd !== '') {
    precio = Number(req.body.precio_usd);
    if (!Number.isFinite(precio) || precio < 0) {
      throw validationError('precio_usd debe ser un número mayor o igual a 0');
    }
  } else {
    throw validationError('precio_usd es obligatorio');
  }

  const equipo = await crearIphoneService(
    { ...payload, precio_usd: precio },
    sucursalId
  );
  return sendSuccess(res, equipo, 201);
});

export const actualizarIphone = asyncHandler(async (req, res) => {
  // Validar que el usuario tenga sucursal asignada
  if (!req.user?.id_sucursal) {
    throw validationError('El usuario no tiene sucursal asignada');
  }

  const payload = {
    modelo: req.body.modelo?.trim() || null,
    color: req.body.color?.trim() || null,
    almacenamiento: req.body.almacenamiento?.trim() || null,
    bateria: req.body.bateria?.trim() || null,
    imei: req.body.imei?.trim() || null,
    estado: req.body.estado ? mapEstadoToDB(req.body.estado.trim()) : null,
    usado_sellado: req.body.usado_sellado?.trim() || null,
    detalles: req.body.detalles?.trim() || null,
    fecha_ingreso: req.body.fecha_ingreso || null,
    ubicacion: req.body.ubicacion?.trim() || null,
    proveedor: req.body.proveedor?.trim() || null
  };

  // Remover campos undefined/null que no deben actualizarse
  Object.keys(payload).forEach(key => {
    if (payload[key] === null || payload[key] === undefined) {
      delete payload[key];
    }
  });

  // Validar precio_usd si se proporciona
  let precio = undefined;
  if (req.body?.precio_usd !== undefined && req.body.precio_usd !== null && req.body.precio_usd !== '') {
    precio = Number(req.body.precio_usd);
    if (!Number.isFinite(precio) || precio < 0) {
      throw validationError('precio_usd debe ser un número mayor o igual a 0');
    }
  }

  const equipo = await actualizarIphoneService(
    Number(req.params.id_equipo),
    payload,
    req.user.id_sucursal,
    precio
  );
  return sendSuccess(res, equipo);
});

export const cambiarEstadoIphone = asyncHandler(async (req, res) => {
  const { estado } = req.body ?? {};
  if (!estado) {
    throw validationError('Debe indicar el estado');
  }
  const estadoMapeado = mapEstadoToDB(estado.trim());
  const equipo = await actualizarEstadoIphoneService(Number(req.params.id_equipo), estadoMapeado);
  return sendSuccess(res, equipo);
});

export const eliminarIphone = asyncHandler(async (req, res) => {
  const resultado = await eliminarIphoneService(Number(req.params.id_equipo));
  return sendSuccess(res, resultado);
});

export const obtenerValorStock = asyncHandler(async (req, res) => {
  if (!esAdmin(req.user)) {
    throw validationError('Solo administradores pueden ver el valor de stock');
  }
  const data = await obtenerValorStockService();
  return sendSuccess(res, data);
});

export const migrarUbicaciones = asyncHandler(async (req, res) => {
  const data = await migrarUbicacionesService();
  return sendSuccess(res, data);
});

export const guardarPrecioIphone = asyncHandler(async (req, res) => {
  const idEquipo = Number(req.params.id_equipo);
  const idSucursal = esAdmin(req.user)
    ? Number(req.body?.id_sucursal ?? req.params.id_sucursal ?? req.user.id_sucursal)
    : req.user.id_sucursal;
  const precio = parseNumber(req.body?.precio_usd);
  if (precio === null) {
    throw validationError('precio_usd inválido');
  }
  const data = await guardarPrecioIphoneService(idEquipo, idSucursal, precio);
  return sendSuccess(res, data);
});
