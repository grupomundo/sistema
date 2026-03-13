import { getPool, query } from '../db/index.js';

/** Solo se consideran movimientos desde esta fecha para el saldo (sistema caja desde 05/03/2026). */
const FECHA_INICIO_SISTEMA_CAJA = '2026-03-05 00:00:00';

const BASE_SELECT = `
  SELECT
    cs.id_caja,
    cs.id_sucursal,
    cs.nombre,
    cs.tipo,
    cs.moneda,
    cs.descripcion,
    cs.estado,
    cs.saldo_inicial,
    cs.saldo_actual,
    cs.fecha_apertura,
    cs.fecha_cierre,
    cs.usuario_apertura,
    cs.usuario_cierre,
    COALESCE(ing.total, 0) - COALESCE(egr.total, 0) AS saldo
  FROM cajas_sucursal cs
  LEFT JOIN (
    SELECT id_caja_destino AS id_caja, SUM(monto) AS total
    FROM caja_movimientos
    WHERE tipo IN ('Ingreso', 'Transferencia') AND fecha >= '${FECHA_INICIO_SISTEMA_CAJA}'
    GROUP BY id_caja_destino
  ) ing ON ing.id_caja = cs.id_caja
  LEFT JOIN (
    SELECT id_caja_origen AS id_caja, SUM(monto) AS total
    FROM caja_movimientos
    WHERE tipo IN ('Egreso', 'Transferencia') AND fecha >= '${FECHA_INICIO_SISTEMA_CAJA}'
    GROUP BY id_caja_origen
  ) egr ON egr.id_caja = cs.id_caja
`;

const mapCaja = row => ({
  id_caja: row.id_caja,
  id_sucursal: row.id_sucursal,
  nombre: row.nombre,
  tipo: row.tipo,
  moneda: row.moneda,
  descripcion: row.descripcion ?? null,
  estado: row.estado ?? null,
  saldo_inicial: row.saldo_inicial !== null ? Number(row.saldo_inicial) : 0,
  saldo_actual: row.saldo_actual !== null ? Number(row.saldo_actual) : 0,
  fecha_apertura: row.fecha_apertura ?? null,
  fecha_cierre: row.fecha_cierre ?? null,
  usuario_apertura: row.usuario_apertura ?? null,
  usuario_cierre: row.usuario_cierre ?? null,
  saldo: row.saldo !== null ? Number(row.saldo) : 0
});

export async function listCajas({ id_sucursal, estado } = {}) {
  const filters = [];
  const params = [];
  if (id_sucursal) {
    filters.push('cs.id_sucursal = ?');
    params.push(id_sucursal);
  }
  if (estado) {
    filters.push('cs.estado = ?');
    params.push(estado);
  }
  const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
  const rows = await query(
    `
      ${BASE_SELECT}
      ${whereClause}
      ORDER BY cs.id_caja DESC
    `,
    params
  );
  return rows.map(mapCaja);
}

export async function getCajaById(id_caja) {
  const rows = await query(
    `
      ${BASE_SELECT}
      WHERE cs.id_caja = ?
      LIMIT 1
    `,
    [id_caja]
  );
  return rows.map(mapCaja)[0] ?? null;
}

export async function createCaja(data) {
  const executor = getPool();
  const [result] = await executor.execute(
    `
      INSERT INTO cajas_sucursal
        (id_sucursal, nombre, tipo, moneda, descripcion, estado, saldo_inicial, saldo_actual, fecha_apertura, fecha_cierre, usuario_apertura, usuario_cierre)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      data.id_sucursal,
      data.nombre,
      data.tipo ?? 'General',
      data.moneda ?? 'ARS',
      data.descripcion ?? null,
      data.estado ?? 'abierta',
      data.saldo_inicial ?? 0,
      data.saldo_actual ?? data.saldo_inicial ?? 0,
      data.fecha_apertura ?? null,
      data.fecha_cierre ?? null,
      data.usuario_apertura ?? null,
      data.usuario_cierre ?? null
    ]
  );
  return getCajaById(result.insertId);
}

export async function updateCaja(id_caja, data) {
  const set = [];
  const values = [];
  const allowed = [
    'nombre',
    'tipo',
    'moneda',
    'descripcion',
    'estado',
    'saldo_inicial',
    'saldo_actual',
    'fecha_apertura',
    'fecha_cierre',
    'usuario_apertura',
    'usuario_cierre'
  ];
  for (const field of allowed) {
    if (Object.prototype.hasOwnProperty.call(data, field)) {
      set.push(`${field} = ?`);
      values.push(data[field]);
    }
  }
  if (!set.length) return getCajaById(id_caja);
  values.push(id_caja);
  const executor = getPool();
  await executor.execute(`UPDATE cajas_sucursal SET ${set.join(', ')} WHERE id_caja = ?`, values);
  return getCajaById(id_caja);
}

export async function deleteCaja(id_caja) {
  const executor = getPool();
  const [result] = await executor.execute('DELETE FROM cajas_sucursal WHERE id_caja = ?', [id_caja]);
  return result.affectedRows;
}
