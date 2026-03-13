import { getPool, query } from '../db/index.js';

const BASE_SELECT = `
  SELECT
    id_sucursal,
    nombre,
    direccion,
    telefono,
    logo
  FROM sucursales
`;

export async function listSucursales() {
  const rows = await query(`${BASE_SELECT} ORDER BY id_sucursal ASC`);
  return rows;
}

export async function findSucursalById(id_sucursal) {
  const rows = await query(`${BASE_SELECT} WHERE id_sucursal = ? LIMIT 1`, [id_sucursal]);
  return rows[0] ?? null;
}

export async function createSucursal(data, connection = null) {
  const executor = connection ?? getPool();
  const [result] = await executor.execute(
    'INSERT INTO sucursales (nombre, direccion, telefono, logo) VALUES (?, ?, ?, ?)',
    [data.nombre, data.direccion ?? null, data.telefono ?? null, data.logo ?? null]
  );
  return findSucursalById(result.insertId);
}

export async function updateSucursal(id_sucursal, data, connection = null) {
  const set = [];
  const values = [];
  if (Object.prototype.hasOwnProperty.call(data, 'nombre')) {
    set.push('nombre = ?');
    values.push(data.nombre);
  }
  if (Object.prototype.hasOwnProperty.call(data, 'direccion')) {
    set.push('direccion = ?');
    values.push(data.direccion);
  }
  if (Object.prototype.hasOwnProperty.call(data, 'telefono')) {
    set.push('telefono = ?');
    values.push(data.telefono ?? null);
  }
  if (Object.prototype.hasOwnProperty.call(data, 'logo')) {
    set.push('logo = ?');
    values.push(data.logo ?? null);
  }

  if (!set.length) {
    return findSucursalById(id_sucursal);
  }

  values.push(id_sucursal);
  const executor = connection ?? getPool();
  await executor.execute(`UPDATE sucursales SET ${set.join(', ')} WHERE id_sucursal = ?`, values);
  return findSucursalById(id_sucursal);
}

export async function deleteSucursal(id_sucursal, connection = null) {
  const executor = connection ?? getPool();
  const [result] = await executor.execute('DELETE FROM sucursales WHERE id_sucursal = ?', [id_sucursal]);
  return result.affectedRows;
}
