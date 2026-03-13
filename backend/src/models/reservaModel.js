import { query } from '../db/index.js';

const BASE_SELECT = `
  SELECT
    r.id_reserva,
    r.id_reserva AS id,
    r.id_sucursal,
    r.id_cliente,
    r.tipo,
    r.id_item,
    r.id_caja,
    r.monto,
    r.moneda,
    r.cliente,
    r.telefono,
    r.estado,
    r.fecha,
    r.fecha_senado,
    r.fecha_entrega,
    r.modelo_equipo,
    r.color_equipo,
    r.almacenamiento_equipo,
    s.nombre AS sucursal_nombre,
    c.nombre AS cliente_nombre,
    c.apellido AS cliente_apellido,
    c.dni AS cliente_dni,
    c.email AS cliente_email,
    c.telefono AS cliente_telefono,
    cs.nombre AS caja_nombre
  FROM reservas r
  LEFT JOIN sucursales s ON s.id_sucursal = r.id_sucursal
  LEFT JOIN clientes c ON c.id_cliente = r.id_cliente
  LEFT JOIN cajas_sucursal cs ON cs.id_caja = r.id_caja
`;

const numberOrNull = value => (value === null || value === undefined ? null : Number(value));
const intOrNull = value => (value === null || value === undefined ? null : Number(value));

const formatReserva = row => {
  const esSena = intOrNull(row.id_item) === 0;

  let clienteObj = null;
  if (row.id_cliente || row.cliente_nombre || row.cliente) {
    clienteObj = {
      id_cliente: intOrNull(row.id_cliente) ?? null,
      nombre: row.cliente_nombre || (row.cliente ? row.cliente.split(' ')[0] : null),
      apellido:
        row.cliente_apellido ||
        (row.cliente && row.cliente.split(' ').length > 1
          ? row.cliente.split(' ').slice(1).join(' ')
          : null),
      dni: row.cliente_dni || null,
      telefono: row.cliente_telefono || row.telefono || null,
      email: row.cliente_email || null
    };
  }

  return {
    id_reserva: row.id_reserva,
    id: row.id ?? row.id_reserva,
    id_sucursal: row.id_sucursal,
    tipo: esSena ? 'seña' : row.tipo,
    id_item: esSena ? null : intOrNull(row.id_item),
    id_caja: intOrNull(row.id_caja),
    id_cliente: intOrNull(row.id_cliente),
    monto: numberOrNull(row.monto),
    moneda: row.moneda || 'ARS',
    cliente: clienteObj,
    telefono: row.telefono ?? null,
    estado: row.estado,
    fecha: row.fecha,
    fecha_senado: row.fecha_senado ?? row.fecha,
    fecha_entrega: row.fecha_entrega ?? null,
    modelo_equipo: row.modelo_equipo ?? null,
    color_equipo: row.color_equipo ?? null,
    almacenamiento_equipo: row.almacenamiento_equipo ?? null,
    caja_nombre: row.caja_nombre ?? null,
    sucursal: row.sucursal_nombre
      ? { id_sucursal: row.id_sucursal, nombre: row.sucursal_nombre }
      : null
  };
};

export async function listReservas({ id_sucursal = null, estado = null, solo_senas = false } = {}) {
  const filters = [];
  const params = [];

  if (id_sucursal) {
    filters.push('r.id_sucursal = ?');
    params.push(id_sucursal);
  }

  if (estado) {
    filters.push('r.estado = ?');
    params.push(estado);
  }

  if (solo_senas) {
    filters.push('r.tipo = ?');
    params.push('iPhone');
    filters.push('r.id_item = 0');
  }

  const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';

  const rows = await query(
    `
      ${BASE_SELECT}
      ${whereClause}
      ORDER BY r.fecha DESC, r.id_reserva DESC
    `,
    params
  );

  return rows.map(formatReserva);
}

export async function getReservaById(id_reserva) {
  const rows = await query(
    `
      ${BASE_SELECT}
      WHERE r.id_reserva = ?
      LIMIT 1
    `,
    [id_reserva]
  );
  return rows.map(formatReserva)[0] ?? null;
}

export async function createReserva(data) {
  const id_item = data.id_item !== undefined && data.id_item !== null ? Number(data.id_item) : 0;
  const result = await query(
    `
      INSERT INTO reservas
        (
          id_sucursal,
          id_cliente,
          tipo,
          id_item,
          id_caja,
          monto,
          moneda,
          cliente,
          telefono,
          estado,
          fecha,
          fecha_senado,
          fecha_entrega,
          modelo_equipo,
          color_equipo,
          almacenamiento_equipo
        )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      data.id_sucursal,
      data.id_cliente ?? null,
      data.tipo ?? 'iPhone',
      id_item,
      data.id_caja ?? null,
      data.monto ?? null,
      data.moneda ?? 'ARS',
      data.cliente ?? null,
      data.telefono ?? null,
      data.estado ?? 'Pendiente',
      data.fecha ?? new Date(),
      data.fecha_senado ?? data.fecha ?? new Date(),
      data.fecha_entrega ?? null,
      data.modelo_equipo ?? null,
      data.color_equipo ?? null,
      data.almacenamiento_equipo ?? null
    ]
  );
  return result.insertId;
}

export async function updateReserva(id_reserva, data) {
  const updatableFields = {
    id_sucursal: data.id_sucursal,
    id_cliente: data.id_cliente,
    tipo: data.tipo,
    id_item: data.id_item,
    id_caja: data.id_caja,
    monto: data.monto,
    moneda: data.moneda,
    cliente: data.cliente,
    telefono: data.telefono,
    estado: data.estado,
    fecha: data.fecha,
    fecha_senado: data.fecha_senado,
    fecha_entrega: data.fecha_entrega,
    modelo_equipo: data.modelo_equipo,
    color_equipo: data.color_equipo,
    almacenamiento_equipo: data.almacenamiento_equipo
  };

  const setClauses = [];
  const values = [];

  for (const [field, value] of Object.entries(updatableFields)) {
    if (value !== undefined) {
      setClauses.push(`${field} = ?`);
      values.push(value);
    }
  }

  if (!setClauses.length) {
    return { affectedRows: 0 };
  }

  values.push(id_reserva);
  const result = await query(
    `UPDATE reservas SET ${setClauses.join(', ')} WHERE id_reserva = ?`,
    values
  );
  return result;
}

export async function deleteReserva(id_reserva) {
  const result = await query('DELETE FROM reservas WHERE id_reserva = ?', [id_reserva]);
  return result.affectedRows;
}


