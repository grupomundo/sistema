import { getPool, query } from '../db/index.js';
import { ensureItem } from './itemModel.js';

const BASE_SELECT = `
  SELECT
    m.id_equipo,
    m.marca,
    m.modelo,
    m.almacenamiento,
    m.estado,
    m.imei,
    m.detalles,
    m.fecha_ingreso,
    (
      SELECT id_item
      FROM items
      WHERE tipo = 'Multimarca' AND id_equipo = m.id_equipo
      LIMIT 1
    ) AS id_item,
    COALESCE(p_actual.id_sucursal, p_fallback.id_sucursal) AS id_sucursal,
    COALESCE(p_actual.precio, p_fallback.precio) AS precio,
    COALESCE(p_actual.fecha_actualizacion, p_fallback.fecha_actualizacion) AS fecha_actualizacion
  FROM equipos_multimarca m
  LEFT JOIN equipos_multimarca_precios p_actual
    ON p_actual.id_multimarca = m.id_equipo
    AND p_actual.id_sucursal = ?
  LEFT JOIN (
    SELECT
      p.id_multimarca,
      MIN(p.id_sucursal) AS id_sucursal,
      SUBSTRING_INDEX(GROUP_CONCAT(p.precio ORDER BY p.id_sucursal), ',', 1) AS precio,
      SUBSTRING_INDEX(GROUP_CONCAT(p.fecha_actualizacion ORDER BY p.id_sucursal), ',', 1) AS fecha_actualizacion
    FROM equipos_multimarca_precios p
    WHERE p.id_sucursal != ? AND p.precio IS NOT NULL
    GROUP BY p.id_multimarca
  ) p_fallback ON p_fallback.id_multimarca = m.id_equipo
`;

const mapEquipo = row => ({
  id_equipo: row.id_equipo,
  id_multimarca: row.id_equipo, // compatibilidad hacia atrás
  id_item: row.id_item ?? null,
  marca: row.marca,
  modelo: row.modelo,
  almacenamiento: row.almacenamiento,
  estado: row.estado,
  imei: row.imei,
  detalles: row.detalles,
  fecha_ingreso: row.fecha_ingreso,
  precio: row.id_sucursal
    ? {
        id_sucursal: row.id_sucursal,
        precio: row.precio !== null ? Number(row.precio) : null,
        fecha_actualizacion: row.fecha_actualizacion
      }
    : null
});

export async function listMultimarcaBySucursal(id_sucursal, { estado = null } = {}) {
  const filters = [];
  const params = [id_sucursal, id_sucursal];
  if (estado) {
    filters.push('m.estado = ?');
    params.push(estado);
  }
  const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
  const rows = await query(
    `
      ${BASE_SELECT}
      ${whereClause}
      ORDER BY m.id_equipo DESC
    `,
    params
  );
  
  const equipos = rows.map(mapEquipo);
  
  // Obtener todos los precios para cada equipo
  if (equipos.length > 0) {
    const idsEquipos = equipos.map(e => e.id_equipo);
    const placeholders = idsEquipos.map(() => '?').join(',');
    const todosLosPrecios = await query(
      `
        SELECT id_multimarca, id_sucursal, precio, fecha_actualizacion
        FROM equipos_multimarca_precios
        WHERE id_multimarca IN (${placeholders})
        ORDER BY id_multimarca, id_sucursal
      `,
      idsEquipos
    );
    
    // Agrupar precios por equipo
    const preciosPorEquipo = {};
    todosLosPrecios.forEach(precio => {
      if (!preciosPorEquipo[precio.id_multimarca]) {
        preciosPorEquipo[precio.id_multimarca] = [];
      }
      preciosPorEquipo[precio.id_multimarca].push({
        id_sucursal: precio.id_sucursal,
        precio: precio.precio !== null ? Number(precio.precio) : null,
        fecha_actualizacion: precio.fecha_actualizacion
      });
    });
    
    // Agregar precios a cada equipo
    equipos.forEach(equipo => {
      equipo.precios = preciosPorEquipo[equipo.id_equipo] || [];
    });
  }
  
  return equipos;
}

export async function findMultimarcaById(id_equipo) {
  const rows = await query(
    `
      SELECT
        m.id_equipo,
        (
          SELECT id_item
          FROM items
          WHERE tipo = 'Multimarca' AND id_equipo = m.id_equipo
          LIMIT 1
        ) AS id_item,
        m.marca,
        m.modelo,
        m.almacenamiento,
        m.estado,
        m.imei,
        m.detalles,
        m.fecha_ingreso
      FROM equipos_multimarca m
      WHERE m.id_equipo = ?
      LIMIT 1
    `,
    [id_equipo]
  );
  return rows[0] ?? null;
}

export async function findMultimarcaWithPrecios(id_equipo) {
  const equipo = await findMultimarcaById(id_equipo);
  if (!equipo) return null;
  const precios = await query(
    `
      SELECT id_sucursal, precio, fecha_actualizacion
      FROM equipos_multimarca_precios
      WHERE id_multimarca = ?
      ORDER BY id_sucursal
    `,
    [id_equipo]
  );
  equipo.precios = precios.map(row => ({
    id_sucursal: row.id_sucursal,
    precio: row.precio !== null ? Number(row.precio) : null,
    fecha_actualizacion: row.fecha_actualizacion
  }));
  return equipo;
}

export async function createMultimarca(data, connection = null, id_sucursal = null) {
  const executor = connection ?? getPool();
  const [result] = await executor.execute(
    `
      INSERT INTO equipos_multimarca
        (marca, modelo, almacenamiento, estado, imei, detalles, fecha_ingreso)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `,
    [
      data.marca,
      data.modelo,
      data.almacenamiento ?? null,
      data.estado ?? 'Disponible',
      data.imei ?? null,
      data.detalles ?? null,
      data.fecha_ingreso ?? null
    ]
  );
  const id_equipo = result.insertId;
  // Pasar id_sucursal a ensureItem - es requerido porque la tabla items tiene id_sucursal NOT NULL
  if (id_sucursal) {
    await ensureItem('Multimarca', id_equipo, id_sucursal, executor);
  } else {
    await ensureItem('Multimarca', id_equipo, executor);
  }
  return id_equipo;
}

export async function updateMultimarca(id_equipo, data, connection = null) {
  const set = [];
  const values = [];
  const allowed = ['marca', 'modelo', 'almacenamiento', 'estado', 'imei', 'detalles', 'fecha_ingreso'];

  for (const field of allowed) {
    if (Object.prototype.hasOwnProperty.call(data, field)) {
      set.push(`${field} = ?`);
      values.push(data[field]);
    }
  }

  if (!set.length) return findMultimarcaById(id_equipo);

  values.push(id_equipo);
  const executor = connection ?? getPool();
  await executor.execute(`UPDATE equipos_multimarca SET ${set.join(', ')} WHERE id_equipo = ?`, values);
  return findMultimarcaById(id_equipo);
}

export async function updateMultimarcaEstado(id_equipo, estado, connection = null) {
  const executor = connection ?? getPool();
  await executor.execute('UPDATE equipos_multimarca SET estado = ? WHERE id_equipo = ?', [
    estado,
    id_equipo
  ]);
  return findMultimarcaById(id_equipo);
}

export async function removeMultimarca(id_equipo, connection = null) {
  const executor = connection ?? getPool();
  await executor.execute('DELETE FROM equipos_multimarca_precios WHERE id_multimarca = ?', [id_equipo]);
  const [result] = await executor.execute('DELETE FROM equipos_multimarca WHERE id_equipo = ?', [
    id_equipo
  ]);
  return result.affectedRows;
}

export async function upsertMultimarcaPrecio(id_equipo, id_sucursal, { precio = null }, connection = null) {
  const executor = connection ?? getPool();
  await executor.execute(
    `
      INSERT INTO equipos_multimarca_precios (id_multimarca, id_sucursal, precio, fecha_actualizacion)
      VALUES (?, ?, ?, NOW())
      ON DUPLICATE KEY UPDATE
        precio = VALUES(precio),
        fecha_actualizacion = NOW()
    `,
    [id_equipo, id_sucursal, precio]
  );
  const rows = await query(
    `
      SELECT id_multimarca, id_sucursal, precio, fecha_actualizacion
      FROM equipos_multimarca_precios
      WHERE id_multimarca = ? AND id_sucursal = ?
    `,
    [id_equipo, id_sucursal]
  );
  return rows[0] ?? null;
}

