import { getPool, query } from '../db/index.js';

const BASE_SELECT = `
  SELECT
    v.id_vendedor,
    v.id_sucursal,
    v.nombre,
    v.apellido,
    s.nombre AS sucursal_nombre
  FROM vendedores v
  LEFT JOIN sucursales s ON s.id_sucursal = v.id_sucursal
`;

const mapVendedor = row => ({
  id_vendedor: row.id_vendedor,
  id_sucursal: row.id_sucursal,
  nombre: row.nombre ?? '',
  apellido: row.apellido ?? '',
  sucursal_nombre: row.sucursal_nombre ?? null
});

export async function listVendedores(filters = {}) {
  const conditions = [];
  const params = [];

  if (filters.id_sucursal) {
    conditions.push('v.id_sucursal = ?');
    params.push(filters.id_sucursal);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const rows = await query(
    `
      ${BASE_SELECT}
      ${whereClause}
      ORDER BY
        v.apellido IS NULL,
        v.apellido ASC,
        v.nombre ASC,
        v.id_vendedor ASC
    `,
    params
  );

  return rows.map(mapVendedor);
}

export async function findVendedorById(id_vendedor) {
  const rows = await query(`${BASE_SELECT} WHERE v.id_vendedor = ? LIMIT 1`, [id_vendedor]);
  return rows[0] ? mapVendedor(rows[0]) : null;
}

export async function createVendedor(data, connection = null) {
  const executor = connection ?? getPool();
  const [result] = await executor.execute(
    `
      INSERT INTO vendedores (id_sucursal, nombre, apellido)
      VALUES (?, ?, ?)
    `,
    [data.id_sucursal, data.nombre ?? null, data.apellido ?? null]
  );
  return findVendedorById(result.insertId);
}

export async function updateVendedor(id_vendedor, data, connection = null) {
  const executor = connection ?? getPool();
  await executor.execute(
    `
      UPDATE vendedores
      SET
        id_sucursal = ?,
        nombre = ?,
        apellido = ?
      WHERE id_vendedor = ?
      LIMIT 1
    `,
    [data.id_sucursal, data.nombre ?? null, data.apellido ?? null, id_vendedor]
  );
  return findVendedorById(id_vendedor);
}

export async function deleteVendedor(id_vendedor, connection = null) {
  const executor = connection ?? getPool();
  const [result] = await executor.execute(
    `
      DELETE FROM vendedores
      WHERE id_vendedor = ?
      LIMIT 1
    `,
    [id_vendedor]
  );
  return result?.affectedRows ?? 0;
}


