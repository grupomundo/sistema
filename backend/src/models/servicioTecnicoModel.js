import { getPool, query } from '../db/index.js';

const BASE_SELECT = `
  SELECT
    st.id_servicio,
    st.id_sucursal,
    s.nombre AS sucursal_nombre,
    st.id_equipo,
    st.id_item,
    st.id_cliente,
    c.nombre AS cliente_nombre,
    c.apellido AS cliente_apellido,
    c.telefono AS cliente_telefono,
    st.id_venta,
    st.id_garantia,
    st.modelo,
    st.color,
    st.almacenamiento,
    st.bateria,
    st.imei,
    st.usado_sellado,
    st.estado,
    st.tipo_servicio,
    st.origen_ingreso,
    st.observacion_inicial,
    st.diagnostico,
    st.detalle_reparacion,
    st.detalles,
    st.costo_trabajo,
    st.precio_cobro,
    st.fecha_ingreso,
    st.fecha_trabajo,
    st.fecha_finalizacion,
    st.id_sucursal_destino,
    sd.nombre AS sucursal_destino_nombre
  FROM servicio_tecnico_iphone st
  LEFT JOIN sucursales s ON s.id_sucursal = st.id_sucursal
  LEFT JOIN clientes c ON c.id_cliente = st.id_cliente
  LEFT JOIN sucursales sd ON sd.id_sucursal = st.id_sucursal_destino
`;

const BASE_SELECT_LEGACY = `
  SELECT
    st.id_servicio,
    NULL AS id_sucursal,
    NULL AS sucursal_nombre,
    NULL AS id_equipo,
    NULL AS id_item,
    NULL AS id_cliente,
    NULL AS cliente_nombre,
    NULL AS cliente_apellido,
    NULL AS cliente_telefono,
    NULL AS id_venta,
    NULL AS id_garantia,
    st.modelo,
    st.color,
    st.almacenamiento,
    st.bateria,
    st.imei,
    st.usado_sellado,
    st.estado,
    st.tipo_servicio,
    'externo' AS origen_ingreso,
    NULL AS observacion_inicial,
    st.diagnostico,
    st.detalle_reparacion,
    st.detalles,
    st.costo_trabajo,
    NULL AS precio_cobro,
    st.fecha_ingreso,
    st.fecha_trabajo,
    NULL AS fecha_finalizacion,
    NULL AS id_sucursal_destino,
    NULL AS sucursal_destino_nombre
  FROM servicio_tecnico_iphone st
`;

const mapServicio = row => ({
  id_servicio: row.id_servicio,
  id_sucursal: row.id_sucursal ?? null,
  sucursal_nombre: row.sucursal_nombre ?? null,
  id_equipo: row.id_equipo ?? null,
  id_item: row.id_item ?? null,
  id_cliente: row.id_cliente ?? null,
  cliente_nombre: row.cliente_nombre ?? null,
  cliente_apellido: row.cliente_apellido ?? null,
  cliente_telefono: row.cliente_telefono ?? null,
  id_venta: row.id_venta ?? null,
  id_garantia: row.id_garantia ?? null,
  modelo: row.modelo,
  color: row.color,
  almacenamiento: row.almacenamiento,
  bateria: row.bateria,
  imei: row.imei,
  usado_sellado: row.usado_sellado,
  estado: mapEstadoServicioFromDB(row.estado),
  tipo_servicio: row.tipo_servicio,
  origen_ingreso: row.origen_ingreso ?? 'externo',
  observacion_inicial: row.observacion_inicial ?? null,
  diagnostico: row.diagnostico,
  detalle_reparacion: row.detalle_reparacion,
  detalles: row.detalles,
  costo_trabajo: row.costo_trabajo !== null ? Number(row.costo_trabajo) : null,
  precio_cobro: row.precio_cobro !== null ? Number(row.precio_cobro) : null,
  fecha_ingreso: row.fecha_ingreso,
  fecha_trabajo: row.fecha_trabajo,
  fecha_finalizacion: row.fecha_finalizacion ?? null,
  id_sucursal_destino: row.id_sucursal_destino ?? null,
  sucursal_destino_nombre: row.sucursal_destino_nombre ?? null
});

export async function listServiciosTecnico({ estado = null, tipo_servicio = null, q = null } = {}) {
  try {
    const filters = [];
    const params = [];

    if (estado) {
      filters.push('st.estado = ?');
      params.push(mapEstadoServicioToDB(estado));
    }

    if (tipo_servicio) {
      filters.push('st.tipo_servicio = ?');
      params.push(tipo_servicio);
    }

    if (q) {
      const search = `%${q}%`;
      filters.push(
        '(st.modelo LIKE ? OR st.imei LIKE ? OR st.observacion_inicial LIKE ? OR st.diagnostico LIKE ? OR st.detalle_reparacion LIKE ?)'
      );
      params.push(search, search, search, search, search);
    }

    const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
    const rows = await query(
      `
        ${BASE_SELECT}
        ${whereClause}
        ORDER BY st.id_servicio DESC
      `,
      params
    );

    return rows.map(mapServicio);
  } catch (error) {
    if (!isSchemaCompatibilityError(error)) {
      throw error;
    }

    const filters = [];
    const params = [];

    if (estado) {
      filters.push('st.estado = ?');
      params.push(mapEstadoServicioToDB(estado));
    }

    if (tipo_servicio) {
      filters.push('st.tipo_servicio = ?');
      params.push(tipo_servicio);
    }

    if (q) {
      const search = `%${q}%`;
      filters.push(
        '(st.modelo LIKE ? OR st.imei LIKE ? OR st.diagnostico LIKE ? OR st.detalle_reparacion LIKE ?)'
      );
      params.push(search, search, search, search);
    }

    const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
    const rows = await query(
      `
        ${BASE_SELECT_LEGACY}
        ${whereClause}
        ORDER BY st.id_servicio DESC
      `,
      params
    );
    return rows.map(mapServicio);
  }
}

export async function findServicioTecnicoById(id_servicio, connection = null) {
  try {
    const rows = await query(
      `
        ${BASE_SELECT}
        WHERE st.id_servicio = ?
        LIMIT 1
      `,
      [id_servicio],
      connection
    );
    if (!rows[0]) return null;
    return mapServicio(rows[0]);
  } catch (error) {
    if (!isSchemaCompatibilityError(error)) {
      throw error;
    }
    const rows = await query(
      `
        ${BASE_SELECT_LEGACY}
        WHERE st.id_servicio = ?
        LIMIT 1
      `,
      [id_servicio],
      connection
    );
    if (!rows[0]) return null;
    return mapServicio(rows[0]);
  }
}

export async function createServicioTecnico(data) {
  const executor = data.connection ?? getPool();
  try {
    const [result] = await executor.execute(
      `
        INSERT INTO servicio_tecnico_iphone
          (
            id_sucursal,
            id_equipo,
            id_item,
            id_cliente,
            id_venta,
            id_garantia,
            modelo,
            color,
            almacenamiento,
            bateria,
            imei,
            usado_sellado,
            estado,
            tipo_servicio,
            origen_ingreso,
            observacion_inicial,
            diagnostico,
            detalle_reparacion,
            detalles,
            costo_trabajo,
            precio_cobro,
            fecha_ingreso,
            fecha_trabajo,
            fecha_finalizacion,
            id_sucursal_destino
          )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        data.id_sucursal ?? null,
        data.id_equipo ?? null,
        data.id_item ?? null,
        data.id_cliente ?? null,
        data.id_venta ?? null,
        data.id_garantia ?? null,
        data.modelo,
        data.color ?? null,
        data.almacenamiento ?? null,
        data.bateria ?? null,
        data.imei ?? null,
        data.usado_sellado ?? 'Usado',
        mapEstadoServicioToDB(data.estado ?? 'pendiente'),
        data.tipo_servicio ?? 'externo',
        data.origen_ingreso ?? 'externo',
        data.observacion_inicial ?? null,
        data.diagnostico ?? null,
        data.detalle_reparacion ?? null,
        data.detalles ?? null,
        data.costo_trabajo ?? null,
        data.precio_cobro ?? null,
        data.fecha_ingreso ?? null,
        data.fecha_trabajo ?? null,
        data.fecha_finalizacion ?? null,
        data.id_sucursal_destino ?? null
      ]
    );
    return result.insertId;
  } catch (error) {
    if (!isSchemaCompatibilityError(error)) {
      throw error;
    }
    const [result] = await executor.execute(
      `
        INSERT INTO servicio_tecnico_iphone
          (
            modelo,
            color,
            almacenamiento,
            bateria,
            imei,
            usado_sellado,
            estado,
            tipo_servicio,
            diagnostico,
            detalle_reparacion,
            detalles,
            costo_trabajo,
            fecha_ingreso,
            fecha_trabajo
          )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        data.modelo,
        data.color ?? null,
        data.almacenamiento ?? null,
        data.bateria ?? null,
        data.imei ?? null,
        data.usado_sellado ?? 'Usado',
        mapEstadoServicioToDB(data.estado ?? 'pendiente'),
        data.tipo_servicio ?? 'externo',
        data.diagnostico ?? null,
        data.detalle_reparacion ?? null,
        data.detalles ?? null,
        data.costo_trabajo ?? null,
        data.fecha_ingreso ?? null,
        data.fecha_trabajo ?? null
      ]
    );
    return result.insertId;
  }
}

export async function updateServicioTecnico(id_servicio, data) {
  const set = [];
  const values = [];
  const allowed = [
    'modelo',
    'color',
    'almacenamiento',
    'bateria',
    'imei',
    'usado_sellado',
    'estado',
    'tipo_servicio',
    'origen_ingreso',
    'observacion_inicial',
    'diagnostico',
    'detalle_reparacion',
    'detalles',
    'costo_trabajo',
    'precio_cobro',
    'id_sucursal',
    'id_equipo',
    'id_item',
    'id_cliente',
    'id_venta',
    'id_garantia',
    'fecha_ingreso',
    'fecha_trabajo',
    'fecha_finalizacion',
    'id_sucursal_destino'
  ];

  for (const field of allowed) {
    if (Object.prototype.hasOwnProperty.call(data, field)) {
      set.push(`${field} = ?`);
      values.push(field === 'estado' ? mapEstadoServicioToDB(data[field]) : data[field]);
    }
  }

  if (!set.length) return findServicioTecnicoById(id_servicio);

  values.push(id_servicio);
  const executor = getPool();
  try {
    await executor.execute(
      `UPDATE servicio_tecnico_iphone SET ${set.join(', ')} WHERE id_servicio = ?`,
      values
    );
    return findServicioTecnicoById(id_servicio);
  } catch (error) {
    if (!isSchemaCompatibilityError(error)) {
      throw error;
    }
    const legacyAllowed = [
      'modelo',
      'color',
      'almacenamiento',
      'bateria',
      'imei',
      'usado_sellado',
      'estado',
      'tipo_servicio',
      'diagnostico',
      'detalle_reparacion',
      'detalles',
      'costo_trabajo',
      'fecha_ingreso',
      'fecha_trabajo'
    ];
    const legacySet = [];
    const legacyValues = [];
    for (const field of legacyAllowed) {
      if (Object.prototype.hasOwnProperty.call(data, field)) {
        legacySet.push(`${field} = ?`);
        legacyValues.push(field === 'estado' ? mapEstadoServicioToDB(data[field]) : data[field]);
      }
    }
    if (!legacySet.length) return findServicioTecnicoById(id_servicio);
    legacyValues.push(id_servicio);
    await executor.execute(
      `UPDATE servicio_tecnico_iphone SET ${legacySet.join(', ')} WHERE id_servicio = ?`,
      legacyValues
    );
    return findServicioTecnicoById(id_servicio);
  }
}

export async function updateServicioTecnicoEstado(id_servicio, estado) {
  const executor = getPool();
  await executor.execute(
    'UPDATE servicio_tecnico_iphone SET estado = ? WHERE id_servicio = ?',
    [mapEstadoServicioToDB(estado), id_servicio]
  );
  return findServicioTecnicoById(id_servicio);
}

export async function removeServicioTecnico(id_servicio) {
  const executor = getPool();
  const [result] = await executor.execute(
    'DELETE FROM servicio_tecnico_iphone WHERE id_servicio = ?',
    [id_servicio]
  );
  return result.affectedRows;
}

const mapEstadoIphoneToDB = estado => {
  if (!estado) return estado;
  const trimmed = estado.trim();
  if (trimmed === 'Servicio Técnico' || trimmed === 'Servicio Tecnico') {
    return 'Servicio Tcnico';
  }
  return trimmed;
};

export async function findIphoneForServicio(id_equipo, connection = null) {
  const rows = await query(
    `
      SELECT
        e.id_equipo,
        e.modelo,
        e.color,
        e.almacenamiento,
        e.bateria,
        e.imei,
        e.estado,
        e.usado_sellado,
        (
          SELECT id_item
          FROM items
          WHERE tipo = 'iPhone' AND id_equipo = e.id_equipo
          LIMIT 1
        ) AS id_item
      FROM equipos_iphone e
      WHERE e.id_equipo = ?
      LIMIT 1
    `,
    [id_equipo],
    connection
  );
  return rows[0] ?? null;
}

export async function findVentaClienteByIphone(id_equipo, connection = null) {
  const rows = await query(
    `
      SELECT
        v.id_venta,
        v.id_cliente
      FROM items i
      INNER JOIN ventas_detalle vd
        ON vd.tipo = 'iPhone' AND vd.id_item = i.id_item
      INNER JOIN ventas v
        ON v.id_venta = vd.id_venta
      WHERE i.tipo = 'iPhone'
        AND i.id_equipo = ?
        AND v.estado_venta = 'confirmada'
      ORDER BY v.fecha DESC, v.id_venta DESC
      LIMIT 1
    `,
    [id_equipo],
    connection
  );
  return rows[0] ?? null;
}

export async function sendIphoneToServicioTecnico(id_equipo, connection = null) {
  const executor = connection ?? getPool();
  await executor.execute(
    `
      UPDATE equipos_iphone
      SET estado = ?, ubicacion = ?
      WHERE id_equipo = ?
    `,
    [mapEstadoIphoneToDB('Servicio Técnico'), 'Servicio Técnico', id_equipo]
  );
}

export async function returnIphoneFromServicioTecnico(id_equipo, ubicacion, connection = null) {
  const executor = connection ?? getPool();
  await executor.execute(
    `
      UPDATE equipos_iphone
      SET estado = ?, ubicacion = ?
      WHERE id_equipo = ?
    `,
    ['Disponible', ubicacion, id_equipo]
  );
}

export async function listObservacionesByServicio(id_servicio, connection = null) {
  try {
    const rows = await query(
      `
        SELECT
          o.id_observacion,
          o.id_servicio,
          o.id_usuario,
          o.observacion,
          o.fecha_hora,
          o.orden,
          u.nombre AS usuario_nombre
        FROM servicio_tecnico_observaciones o
        LEFT JOIN usuarios u ON u.id_usuario = o.id_usuario
        WHERE o.id_servicio = ?
        ORDER BY o.orden ASC, o.fecha_hora ASC, o.id_observacion ASC
      `,
      [id_servicio],
      connection
    );
    return rows.map(row => ({
      id_observacion: row.id_observacion,
      id_servicio: row.id_servicio,
      id_usuario: row.id_usuario ?? null,
      usuario_nombre: row.usuario_nombre ?? null,
      observacion: row.observacion,
      fecha_hora: row.fecha_hora,
      orden: row.orden
    }));
  } catch (error) {
    if (isMissingTableError(error)) {
      return [];
    }
    throw error;
  }
}

export async function getNextObservacionOrden(id_servicio, connection = null) {
  try {
    const rows = await query(
      `
        SELECT COALESCE(MAX(orden), 0) + 1 AS next_orden
        FROM servicio_tecnico_observaciones
        WHERE id_servicio = ?
      `,
      [id_servicio],
      connection
    );
    return Number(rows?.[0]?.next_orden ?? 1);
  } catch (error) {
    if (isMissingTableError(error)) {
      return 1;
    }
    throw error;
  }
}

export async function createObservacionServicio(id_servicio, data, connection = null) {
  const executor = connection ?? getPool();
  try {
    const [result] = await executor.execute(
      `
        INSERT INTO servicio_tecnico_observaciones
          (id_servicio, id_usuario, observacion, fecha_hora, orden)
        VALUES (?, ?, ?, ?, ?)
      `,
      [
        id_servicio,
        data.id_usuario ?? null,
        data.observacion,
        data.fecha_hora ?? null,
        data.orden
      ]
    );
    return result.insertId;
  } catch (error) {
    if (isMissingTableError(error)) {
      return null;
    }
    throw error;
  }
}

function isSchemaCompatibilityError(error) {
  return (
    error?.code === 'ER_BAD_FIELD_ERROR' ||
    error?.code === 'ER_NO_SUCH_TABLE' ||
    error?.errno === 1054 ||
    error?.errno === 1146
  );
}

function isMissingTableError(error) {
  return error?.code === 'ER_NO_SUCH_TABLE' || error?.errno === 1146;
}

function mapEstadoServicioToDB(estado = '') {
  const value = String(estado).trim().toLowerCase();
  if (value === 'en reparación' || value === 'en reparacion') return 'en reparacin';
  if (value === 'sin solución' || value === 'sin solucion') return 'sin solucin';
  return value;
}

function mapEstadoServicioFromDB(estado = '') {
  const value = String(estado).trim().toLowerCase();
  if (value === 'en reparacin') return 'en reparación';
  if (value === 'sin solucin') return 'sin solución';
  return value;
}
