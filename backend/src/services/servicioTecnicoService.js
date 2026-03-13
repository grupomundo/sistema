import {
  createObservacionServicio,
  createServicioTecnico,
  findVentaClienteByIphone,
  findServicioTecnicoById,
  findIphoneForServicio,
  getNextObservacionOrden,
  listObservacionesByServicio,
  listServiciosTecnico,
  removeServicioTecnico,
  returnIphoneFromServicioTecnico,
  sendIphoneToServicioTecnico,
  updateServicioTecnico,
  updateServicioTecnicoEstado
} from '../models/servicioTecnicoModel.js';
import { notFound, validationError } from '../utils/errors.js';
import { transaction, query } from '../db/index.js';

const ESTADOS_VALIDOS = new Set([
  'pendiente',
  'falta repuesto',
  'en reparación',
  'en reparacion',
  'en reparacin',
  'finalizada',
  'sin solución',
  'sin solucion',
  'sin solucin',
  'cancelada'
]);
const TIPOS_SERVICIO_VALIDOS = new Set(['externo', 'plan canje', 'garantia', 'stock propio']);
const ORIGENES_VALIDOS = new Set(['stock', 'garantia', 'externo', 'plan_canje']);
const CONDICIONES_VALIDAS = new Set(['Usado', 'Sellado']);

export async function listarServiciosTecnicoService(filtros = {}) {
  return listServiciosTecnico(filtros);
}

export async function obtenerServicioTecnicoService(id_servicio) {
  const servicio = await findServicioTecnicoById(id_servicio);
  if (!servicio) throw notFound('Servicio técnico');
  return servicio;
}

export async function crearServicioTecnicoService(payload) {
  if (!payload?.modelo) {
    throw validationError('modelo es obligatorio');
  }

  if (payload.estado && !ESTADOS_VALIDOS.has(payload.estado)) {
    throw validationError('estado inválido');
  }

  if (payload.tipo_servicio && !TIPOS_SERVICIO_VALIDOS.has(payload.tipo_servicio)) {
    throw validationError('tipo_servicio inválido');
  }

  if (payload.origen_ingreso && !ORIGENES_VALIDOS.has(payload.origen_ingreso)) {
    throw validationError('origen_ingreso inválido');
  }

  if (payload.usado_sellado && !CONDICIONES_VALIDAS.has(payload.usado_sellado)) {
    throw validationError('usado_sellado inválido');
  }

  if (payload.costo_trabajo !== null && payload.costo_trabajo !== undefined && payload.costo_trabajo < 0) {
    throw validationError('costo_trabajo debe ser mayor o igual a 0');
  }

  if (payload.precio_cobro !== null && payload.precio_cobro !== undefined && payload.precio_cobro < 0) {
    throw validationError('precio_cobro debe ser mayor o igual a 0');
  }

  if (payload.origen_ingreso === 'stock' && payload.precio_cobro !== null && payload.precio_cobro !== undefined) {
    throw validationError('Los equipos propios de stock no deben registrar precio_cobro');
  }

  validarOrigen(payload, { strictExterno: true });

  return transaction(async connection => {
    const id_servicio = await createServicioTecnico({ ...payload, connection });

    if (payload?.observacion_inicial?.trim()) {
      const orden = await getNextObservacionOrden(id_servicio, connection);
      await createObservacionServicio(
        id_servicio,
        {
          id_usuario: null,
          observacion: payload.observacion_inicial.trim(),
          orden
        },
        connection
      );
    }

    return findServicioTecnicoById(id_servicio, connection);
  });
}

export async function actualizarServicioTecnicoService(id_servicio, payload) {
  const existente = await findServicioTecnicoById(id_servicio);
  if (!existente) throw notFound('Servicio técnico');

  if (payload.estado && !ESTADOS_VALIDOS.has(payload.estado)) {
    throw validationError('estado inválido');
  }

  if (payload.tipo_servicio && !TIPOS_SERVICIO_VALIDOS.has(payload.tipo_servicio)) {
    throw validationError('tipo_servicio inválido');
  }

  if (payload.origen_ingreso && !ORIGENES_VALIDOS.has(payload.origen_ingreso)) {
    throw validationError('origen_ingreso inválido');
  }

  if (payload.usado_sellado && !CONDICIONES_VALIDAS.has(payload.usado_sellado)) {
    throw validationError('usado_sellado inválido');
  }

  if (payload.costo_trabajo !== null && payload.costo_trabajo !== undefined && payload.costo_trabajo < 0) {
    throw validationError('costo_trabajo debe ser mayor o igual a 0');
  }

  if (payload.precio_cobro !== null && payload.precio_cobro !== undefined && payload.precio_cobro < 0) {
    throw validationError('precio_cobro debe ser mayor o igual a 0');
  }

  if (
    (payload.origen_ingreso === 'stock' || (!payload.origen_ingreso && existente.origen_ingreso === 'stock')) &&
    payload.precio_cobro !== undefined &&
    payload.precio_cobro !== null
  ) {
    throw validationError('Los equipos propios de stock no deben registrar precio_cobro');
  }

  validarOrigen({ ...existente, ...payload }, { strictExterno: false });
  await updateServicioTecnico(id_servicio, payload);
  return obtenerServicioTecnicoService(id_servicio);
}

export async function actualizarEstadoServicioTecnicoService(id_servicio, estado) {
  const existente = await findServicioTecnicoById(id_servicio);
  if (!existente) throw notFound('Servicio técnico');
  if (!ESTADOS_VALIDOS.has(estado)) {
    throw validationError('estado inválido');
  }
  await updateServicioTecnicoEstado(id_servicio, estado);
  return obtenerServicioTecnicoService(id_servicio);
}

export async function eliminarServicioTecnicoService(id_servicio) {
  const existente = await findServicioTecnicoById(id_servicio);
  if (!existente) throw notFound('Servicio técnico');
  await removeServicioTecnico(id_servicio);
  return { id_servicio, eliminado: true };
}

export async function crearServicioTecnicoDesdeEquipoService(payload, contexto = {}) {
  const id_equipo = Number(payload?.id_equipo);
  if (!Number.isFinite(id_equipo) || id_equipo <= 0) {
    throw validationError('id_equipo inválido');
  }

  const diagnostico = payload?.diagnostico?.trim() || null;

  const id_sucursal = Number(payload?.id_sucursal ?? contexto?.id_sucursal ?? null);
  if (!Number.isFinite(id_sucursal) || id_sucursal <= 0) {
    throw validationError('id_sucursal inválido');
  }

  return transaction(async connection => {
    const equipo = await findIphoneForServicio(id_equipo, connection);
    if (!equipo) throw notFound('iPhone');
    const estadoEquipo = normalizeEstadoEquipo(equipo.estado);

    const tipoServicio = payload?.tipo_servicio?.trim() || 'stock propio';
    let idCliente = payload?.id_cliente ?? null;
    let idVenta = payload?.id_venta ?? null;

    if (tipoServicio === 'stock propio') {
      if (esEstadoVendido(estadoEquipo)) {
        throw validationError('Para PROPIO solo se permiten equipos no vendidos');
      }
      idCliente = null;
    }

    if (tipoServicio === 'garantia') {
      if (!['disponible', 'vendido', 'vendido (cargar venta)'].includes(estadoEquipo)) {
        throw validationError('Para GARANTIA solo se permiten equipos disponibles o vendidos');
      }

      const ventaCliente = await findVentaClienteByIphone(id_equipo, connection);
      if (esEstadoVendido(estadoEquipo)) {
        idVenta = idVenta ?? ventaCliente?.id_venta ?? null;
        idCliente = idCliente ?? ventaCliente?.id_cliente ?? null;
        if (!idCliente) {
          throw validationError(
            'El equipo vendido no tiene cliente asociado. Debes seleccionar o crear un cliente.'
          );
        }
      } else if (!idCliente) {
        throw validationError('Para GARANTIA con equipo disponible debes seleccionar o crear un cliente');
      }
    }

    const servicioPayload = {
      id_sucursal,
      id_equipo: equipo.id_equipo,
      id_item: equipo.id_item ?? null,
      id_cliente: idCliente,
      id_venta: idVenta,
      modelo: equipo.modelo,
      color: equipo.color ?? null,
      almacenamiento: equipo.almacenamiento ?? null,
      bateria: equipo.bateria !== null && equipo.bateria !== undefined ? String(equipo.bateria) : null,
      imei: equipo.imei ?? null,
      usado_sellado: equipo.usado_sellado ?? 'Usado',
      estado: 'pendiente',
      tipo_servicio: tipoServicio,
      origen_ingreso: tipoServicio === 'garantia' ? 'garantia' : 'stock',
      diagnostico,
      observacion_inicial: payload?.observacion_inicial?.trim() || null,
      detalle_reparacion: payload?.detalle_reparacion?.trim() || null,
      detalles: payload?.detalles?.trim() || null,
      costo_trabajo: tipoServicio === 'stock propio' ? null : (payload?.costo_trabajo ?? null),
      precio_cobro:
        tipoServicio === 'externo' ? (payload?.precio_cobro ?? null) : null,
      fecha_ingreso: payload?.fecha_ingreso ?? null,
      fecha_trabajo: payload?.fecha_trabajo ?? null,
      connection
    };

    if (!TIPOS_SERVICIO_VALIDOS.has(servicioPayload.tipo_servicio)) {
      throw validationError('tipo_servicio inválido');
    }

    const id_servicio = await createServicioTecnico(servicioPayload);
    await sendIphoneToServicioTecnico(id_equipo, connection);

    if (payload?.observacion_inicial?.trim()) {
      const orden = await getNextObservacionOrden(id_servicio, connection);
      await createObservacionServicio(
        id_servicio,
        {
          id_usuario: contexto?.id_usuario ?? null,
          observacion: payload.observacion_inicial.trim(),
          orden
        },
        connection
      );
    }

    const servicio = await findServicioTecnicoById(id_servicio, connection);
    return servicio;
  });
}

export async function finalizarServicioTecnicoService(id_servicio, payload, contexto = {}) {
  const existente = await findServicioTecnicoById(id_servicio);
  if (!existente) throw notFound('Servicio técnico');

  if (existente.estado === 'finalizada') {
    throw validationError('Este servicio ya fue finalizado');
  }

  const id_sucursal_destino = Number(payload?.id_sucursal_destino);
  if (!Number.isFinite(id_sucursal_destino) || id_sucursal_destino <= 0) {
    throw validationError('Debe seleccionar una sucursal de destino');
  }

  const costoTrabajo = payload?.costo_trabajo;
  if (costoTrabajo !== null && costoTrabajo !== undefined && costoTrabajo < 0) {
    throw validationError('costo_trabajo debe ser mayor o igual a 0');
  }

  const precioCobro = payload?.precio_cobro;
  if (precioCobro !== null && precioCobro !== undefined && precioCobro < 0) {
    throw validationError('precio_cobro debe ser mayor o igual a 0');
  }

  return transaction(async connection => {
    const updateData = {
      estado: 'finalizada',
      fecha_finalizacion: new Date().toISOString().slice(0, 19).replace('T', ' '),
      id_sucursal_destino
    };

    if (costoTrabajo !== undefined) updateData.costo_trabajo = costoTrabajo;
    if (precioCobro !== undefined) updateData.precio_cobro = precioCobro;
    if (payload?.detalle_reparacion) updateData.detalle_reparacion = payload.detalle_reparacion.trim();
    if (payload?.diagnostico) updateData.diagnostico = payload.diagnostico.trim();

    const set = [];
    const values = [];
    for (const [key, val] of Object.entries(updateData)) {
      set.push(`${key} = ?`);
      values.push(key === 'estado' ? mapEstadoServicioToDBPublic(val) : val);
    }
    values.push(id_servicio);

    await connection.execute(
      `UPDATE servicio_tecnico_iphone SET ${set.join(', ')} WHERE id_servicio = ?`,
      values
    );

    if (existente.id_equipo && existente.origen_ingreso === 'stock') {
      const sucRows = await query(
        'SELECT nombre FROM sucursales WHERE id_sucursal = ? LIMIT 1',
        [id_sucursal_destino],
        connection
      );
      const nombreSucursal = sucRows[0]?.nombre ?? 'Sucursal';
      await returnIphoneFromServicioTecnico(existente.id_equipo, nombreSucursal, connection);
    }

    if (payload?.observacion_finalizacion?.trim()) {
      const orden = await getNextObservacionOrden(id_servicio, connection);
      await createObservacionServicio(
        id_servicio,
        {
          id_usuario: contexto?.id_usuario ?? null,
          observacion: payload.observacion_finalizacion.trim(),
          orden
        },
        connection
      );
    }

    return findServicioTecnicoById(id_servicio, connection);
  });
}

export async function listarObservacionesServicioService(id_servicio) {
  const existente = await findServicioTecnicoById(id_servicio);
  if (!existente) throw notFound('Servicio técnico');
  return listObservacionesByServicio(id_servicio);
}

export async function agregarObservacionServicioService(id_servicio, payload, contexto = {}) {
  const existente = await findServicioTecnicoById(id_servicio);
  if (!existente) throw notFound('Servicio técnico');

  const observacion = payload?.observacion?.trim();
  if (!observacion) {
    throw validationError('observacion es obligatoria');
  }

  return transaction(async connection => {
    const orden = await getNextObservacionOrden(id_servicio, connection);
    const id_observacion = await createObservacionServicio(
      id_servicio,
      {
        id_usuario: contexto?.id_usuario ?? null,
        observacion,
        orden
      },
      connection
    );
    const observaciones = await listObservacionesByServicio(id_servicio, connection);
    return observaciones.find(item => item.id_observacion === id_observacion) ?? null;
  });
}

function validarOrigen(payload, { strictExterno = false } = {}) {
  const origen = payload?.origen_ingreso ?? null;
  if (!origen) return;

  if (origen === 'stock' && !payload.id_equipo && !payload.id_item) {
    throw validationError('Para origen stock debe informar id_equipo o id_item');
  }

  if (origen === 'garantia' && !payload.id_garantia && !payload.id_venta) {
    throw validationError('Para origen garantia debe informar id_garantia o id_venta');
  }

  if (
    strictExterno &&
    origen === 'externo' &&
    (payload.precio_cobro === null || payload.precio_cobro === undefined)
  ) {
    throw validationError('Para origen externo debe informar precio_cobro');
  }
}

function normalizeEstadoEquipo(estado = '') {
  const normalized = String(estado)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  if (normalized === 'servicio tcnico') return 'servicio tecnico';
  return normalized;
}

function esEstadoVendido(estadoNormalizado) {
  return estadoNormalizado === 'vendido' || estadoNormalizado === 'vendido (cargar venta)';
}

function mapEstadoServicioToDBPublic(estado = '') {
  const value = String(estado).trim().toLowerCase();
  if (value === 'en reparación' || value === 'en reparacion') return 'en reparacin';
  if (value === 'sin solución' || value === 'sin solucion') return 'sin solucin';
  return value;
}
