import { query } from '../db/index.js';

const BASE_SELECT = `
  SELECT
    c.id_cheque,
    c.id_sucursal,
    c.emisor,
    c.numero_cuenta_emisora,
    c.entidad_emisora,
    c.fecha_emision,
    c.diferido,
    c.fecha_cobro,
    c.cobrador,
    c.moneda,
    c.monto,
    c.archivo,
    s.nombre AS sucursal_nombre
  FROM cheques c
  LEFT JOIN sucursales s ON s.id_sucursal = c.id_sucursal
`;

const numberOrNull = value => (value === null || value === undefined ? null : Number(value));
const intOrNull = value => (value === null || value === undefined ? null : Number(value));
const boolOrNull = value =>
  value === null || value === undefined ? null : Boolean(Number(value));

const formatCheque = row => ({
  id_cheque: row.id_cheque,
  id_sucursal: intOrNull(row.id_sucursal),
  emisor: row.emisor,
  numero_cuenta_emisora: row.numero_cuenta_emisora,
  entidad_emisora: row.entidad_emisora,
  fecha_emision: row.fecha_emision,
  diferido: boolOrNull(row.diferido),
  fecha_cobro: row.fecha_cobro,
  cobrador: row.cobrador,
  moneda: row.moneda ?? 'ARS',
  monto: numberOrNull(row.monto),
  archivo: row.archivo,
  sucursal: row.sucursal_nombre
    ? { id_sucursal: intOrNull(row.id_sucursal), nombre: row.sucursal_nombre }
    : null
});

export async function listCheques({ id_sucursal = null } = {}) {
  const filters = [];
  const params = [];

  if (id_sucursal) {
    filters.push('c.id_sucursal = ?');
    params.push(id_sucursal);
  }

  const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';

  const rows = await query(
    `
      ${BASE_SELECT}
      ${whereClause}
      ORDER BY c.fecha_emision DESC, c.id_cheque DESC
    `,
    params
  );

  return rows.map(formatCheque);
}

export async function getChequeById(id_cheque) {
  const rows = await query(
    `
      ${BASE_SELECT}
      WHERE c.id_cheque = ?
      LIMIT 1
    `,
    [id_cheque]
  );
  return rows.map(formatCheque)[0] ?? null;
}

export async function createCheque(data) {
  const result = await query(
    `
      INSERT INTO cheques
        (
          id_sucursal,
          emisor,
          numero_cuenta_emisora,
          entidad_emisora,
          fecha_emision,
          diferido,
          fecha_cobro,
          cobrador,
          moneda,
          monto,
          archivo
        )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      data.id_sucursal,
      data.emisor,
      data.numero_cuenta_emisora,
      data.entidad_emisora,
      data.fecha_emision,
      data.diferido ? 1 : 0,
      data.fecha_cobro ?? null,
      data.cobrador ?? null,
      data.moneda ?? 'ARS',
      data.monto,
      data.archivo ?? null
    ]
  );
  return result.insertId;
}

export async function updateCheque(id_cheque, data) {
  const updatableFields = {
    id_sucursal: data.id_sucursal,
    emisor: data.emisor,
    numero_cuenta_emisora: data.numero_cuenta_emisora,
    entidad_emisora: data.entidad_emisora,
    fecha_emision: data.fecha_emision,
    diferido: data.diferido,
    fecha_cobro: data.fecha_cobro,
    cobrador: data.cobrador,
    moneda: data.moneda,
    monto: data.monto,
    archivo: data.archivo
  };

  const setClauses = [];
  const values = [];

  for (const [field, value] of Object.entries(updatableFields)) {
    if (value !== undefined) {
      setClauses.push(`${field} = ?`);
      values.push(field === 'diferido' ? (value ? 1 : 0) : value);
    }
  }

  if (!setClauses.length) {
    return { affectedRows: 0 };
  }

  values.push(id_cheque);
  const result = await query(
    `UPDATE cheques SET ${setClauses.join(', ')} WHERE id_cheque = ?`,
    values
  );
  return result;
}

export async function deleteCheque(id_cheque) {
  const result = await query('DELETE FROM cheques WHERE id_cheque = ?', [id_cheque]);
  return result.affectedRows;
}
