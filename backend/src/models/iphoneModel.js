import { getPool, query, execute } from '../db/index.js';
import { ensureItem } from './itemModel.js';

const BASE_SELECT = `
  SELECT
    e.id_equipo,
    e.modelo,
    e.color,
    e.almacenamiento,
    e.bateria,
    e.imei,
    e.estado,
    e.usado_sellado,
    e.detalles,
    e.fecha_ingreso,
    e.ubicacion,
    e.proveedor,
    (
      SELECT id_item
      FROM items
      WHERE tipo = 'iPhone' AND id_equipo = e.id_equipo
      LIMIT 1
    ) AS id_item,
    COALESCE(
      p_actual.id_sucursal,
      (SELECT id_sucursal FROM equipos_iphone_precios 
       WHERE id_equipo = e.id_equipo 
         AND id_sucursal != ? 
         AND precio_usd IS NOT NULL 
       ORDER BY id_sucursal LIMIT 1)
    ) as id_sucursal,
    COALESCE(
      p_actual.precio_usd,
      (SELECT precio_usd FROM equipos_iphone_precios 
       WHERE id_equipo = e.id_equipo 
         AND id_sucursal != ? 
         AND precio_usd IS NOT NULL 
       ORDER BY id_sucursal LIMIT 1)
    ) as precio_usd,
    COALESCE(
      p_actual.fecha_actualizacion,
      (SELECT fecha_actualizacion FROM equipos_iphone_precios 
       WHERE id_equipo = e.id_equipo 
         AND id_sucursal != ? 
         AND precio_usd IS NOT NULL 
       ORDER BY id_sucursal LIMIT 1)
    ) as fecha_actualizacion
  FROM equipos_iphone e
  LEFT JOIN equipos_iphone_precios p_actual
    ON p_actual.id_equipo = e.id_equipo
    AND p_actual.id_sucursal = ?
`;

const mapEstadoFromDB = (estado) => {
  if (!estado) return estado;
  if (estado === 'Servicio Tcnico') return 'Servicio Técnico';
  return estado;
};

const mapEquipo = row => ({
  id_equipo: row.id_equipo,
  id_item: row.id_item ?? null,
  modelo: row.modelo,
  color: row.color,
  almacenamiento: row.almacenamiento,
  bateria: row.bateria,
  imei: row.imei,
  estado: mapEstadoFromDB(row.estado),
  usado_sellado: row.usado_sellado,
  detalles: row.detalles,
  fecha_ingreso: row.fecha_ingreso,
  ubicacion: row.ubicacion,
  proveedor: row.proveedor ?? null,
  precio: row.id_sucursal
    ? {
        id_sucursal: row.id_sucursal,
        precio_usd: row.precio_usd !== null ? Number(row.precio_usd) : null,
        fecha_actualizacion: row.fecha_actualizacion
      }
    : null
});

const mapEstadoToDB = (estado) => {
  if (!estado) return estado;
  const trimmed = estado.trim();
  if (trimmed === 'Servicio Técnico' || trimmed === 'Servicio Tecnico') {
    return 'Servicio Tcnico';
  }
  return trimmed;
};

export async function listIphonesBySucursal(id_sucursal, { estado = null } = {}) {
  const filters = [];
  const params = [id_sucursal, id_sucursal, id_sucursal, id_sucursal];

  if (estado) {
    filters.push('e.estado = ?');
    params.push(mapEstadoToDB(estado));
  }

  const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
  const rows = await query(
    `
      ${BASE_SELECT}
      ${whereClause}
      ORDER BY e.id_equipo DESC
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
        SELECT id_equipo, id_sucursal, precio_usd, fecha_actualizacion
        FROM equipos_iphone_precios
        WHERE id_equipo IN (${placeholders})
        ORDER BY id_equipo, id_sucursal
      `,
      idsEquipos
    );
    
    // Agrupar precios por equipo
    const preciosPorEquipo = {};
    todosLosPrecios.forEach(precio => {
      if (!preciosPorEquipo[precio.id_equipo]) {
        preciosPorEquipo[precio.id_equipo] = [];
      }
      preciosPorEquipo[precio.id_equipo].push({
        id_sucursal: precio.id_sucursal,
        precio_usd: precio.precio_usd !== null ? Number(precio.precio_usd) : null,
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

export async function findIphoneById(id_equipo) {
  const rows = await query(
    `
      SELECT
        e.id_equipo,
        (
          SELECT id_item FROM items WHERE tipo = 'iPhone' AND id_equipo = e.id_equipo LIMIT 1
        ) AS id_item,
        e.modelo,
        e.color,
        e.almacenamiento,
        e.bateria,
        e.imei,
        e.estado,
        e.usado_sellado,
        e.detalles,
        e.fecha_ingreso,
        e.ubicacion,
        e.proveedor
      FROM equipos_iphone e
      WHERE e.id_equipo = ?
      LIMIT 1
    `,
    [id_equipo]
  );
  if (!rows[0]) return null;
  const row = rows[0];
  return {
    ...row,
    estado: mapEstadoFromDB(row.estado),
    proveedor: row.proveedor ?? null
  };
}

export async function findIphoneWithPrecios(id_equipo) {
  const equipo = await findIphoneById(id_equipo);
  if (!equipo) return null;
  const precios = await query(
    `
      SELECT id_sucursal, precio_usd, fecha_actualizacion
      FROM equipos_iphone_precios
      WHERE id_equipo = ?
      ORDER BY id_sucursal
    `,
    [id_equipo]
  );
  equipo.precios = precios.map(row => ({
    id_sucursal: row.id_sucursal,
    precio_usd: row.precio_usd !== null ? Number(row.precio_usd) : null,
    fecha_actualizacion: row.fecha_actualizacion
  }));
  return equipo;
}

export async function createIphone(data, connection = null, id_sucursal = null) {
  const executor = connection ?? getPool();
  const [result] = await executor.execute(
    `
      INSERT INTO equipos_iphone
        (modelo, color, almacenamiento, bateria, imei, estado, usado_sellado, detalles, fecha_ingreso, ubicacion, proveedor)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      data.modelo,
      data.color,
      data.almacenamiento,
      data.bateria ?? null,
      data.imei ?? null,
      data.estado ?? 'Disponible',
      data.usado_sellado ?? 'Usado',
      data.detalles ?? null,
      data.fecha_ingreso ?? null,
      data.ubicacion ?? null,
      data.proveedor ?? null
    ]
  );
  const id_equipo = result.insertId;
  // Pasar id_sucursal a ensureItem - es requerido porque la tabla items tiene id_sucursal NOT NULL
  if (id_sucursal) {
    await ensureItem('iPhone', id_equipo, id_sucursal, executor);
  } else {
    await ensureItem('iPhone', id_equipo, executor);
  }
  return id_equipo;
}

export async function updateIphone(id_equipo, data, connection = null) {
  const set = [];
  const values = [];
  const allowed = [
    'modelo',
    'color',
    'almacenamiento',
    'bateria',
    'imei',
    'estado',
    'usado_sellado',
    'detalles',
    'fecha_ingreso',
    'ubicacion',
    'proveedor'
  ];

  for (const field of allowed) {
    if (Object.prototype.hasOwnProperty.call(data, field)) {
      set.push(`${field} = ?`);
      values.push(data[field]);
    }
  }

  if (!set.length) return findIphoneById(id_equipo);

  values.push(id_equipo);
  const executor = connection ?? getPool();
  await executor.execute(`UPDATE equipos_iphone SET ${set.join(', ')} WHERE id_equipo = ?`, values);
  return findIphoneById(id_equipo);
}

export async function updateIphoneEstado(id_equipo, estado, connection = null) {
  const executor = connection ?? getPool();
  await executor.execute('UPDATE equipos_iphone SET estado = ? WHERE id_equipo = ?', [estado, id_equipo]);
  return findIphoneById(id_equipo);
}

export async function removeIphone(id_equipo, connection = null) {
  const executor = connection ?? getPool();
  await executor.execute('DELETE FROM equipos_iphone_precios WHERE id_equipo = ?', [id_equipo]);
  const [result] = await executor.execute('DELETE FROM equipos_iphone WHERE id_equipo = ?', [id_equipo]);
  return result.affectedRows;
}

export async function upsertIphonePrecio(
  id_equipo,
  id_sucursal,
  { precio_usd = null },
  connection = null
) {
  const executor = connection ?? getPool();
  await executor.execute(
    `
      INSERT INTO equipos_iphone_precios (id_equipo, id_sucursal, precio_usd, fecha_actualizacion)
      VALUES (?, ?, ?, NOW())
      ON DUPLICATE KEY UPDATE
        precio_usd = VALUES(precio_usd),
        fecha_actualizacion = NOW()
    `,
    [id_equipo, id_sucursal, precio_usd]
  );
  const rows = await query(
    `
      SELECT id_equipo, id_sucursal, precio_usd, fecha_actualizacion
      FROM equipos_iphone_precios
      WHERE id_equipo = ? AND id_sucursal = ?
    `,
    [id_equipo, id_sucursal]
  );
  return rows[0] ?? null;
}

export async function migrarUbicacionesEquipos() {
  const sucursales = await query('SELECT id_sucursal, nombre, direccion FROM sucursales ORDER BY id_sucursal');
  if (!sucursales.length) return { migrados: 0 };

  let totalMigrados = 0;
  const direccionPrimera = sucursales[0]?.direccion;

  for (const suc of sucursales) {
    if (!suc.direccion) continue;
    const prefijo = suc.direccion.split(' ')[0];
    const result = await execute(
      `UPDATE equipos_iphone SET ubicacion = ? WHERE ubicacion != ? AND ubicacion LIKE ? AND ubicacion NOT IN ('Servicio Técnico')`,
      [suc.direccion, suc.direccion, `${prefijo}%`]
    );
    totalMigrados += result.affectedRows ?? 0;
  }

  if (direccionPrimera) {
    const result = await execute(
      `UPDATE equipos_iphone SET ubicacion = ? WHERE ubicacion = 'Depósito'`,
      [direccionPrimera]
    );
    totalMigrados += result.affectedRows ?? 0;
  }

  return { migrados: totalMigrados };
}

export async function getValorStockPorSucursal() {
  const rows = await query(
    `
      SELECT
        s.id_sucursal,
        s.nombre AS sucursal_nombre,
        COALESCE(SUM(p.precio_usd), 0) AS total_usd,
        COUNT(e.id_equipo) AS cantidad
      FROM sucursales s
      LEFT JOIN items i ON i.id_sucursal = s.id_sucursal AND i.tipo = 'iPhone'
      LEFT JOIN equipos_iphone e ON e.id_equipo = i.id_equipo AND e.estado = 'Disponible'
      LEFT JOIN equipos_iphone_precios p ON p.id_equipo = e.id_equipo AND p.id_sucursal = s.id_sucursal
      GROUP BY s.id_sucursal, s.nombre
      ORDER BY s.id_sucursal
    `
  );

  const stRows = await query(
    `
      SELECT
        COALESCE(SUM(p.precio_usd), 0) AS total_usd,
        COUNT(e.id_equipo) AS cantidad
      FROM equipos_iphone e
      LEFT JOIN items i ON i.id_equipo = e.id_equipo AND i.tipo = 'iPhone'
      LEFT JOIN equipos_iphone_precios p ON p.id_equipo = e.id_equipo AND p.id_sucursal = i.id_sucursal
      WHERE e.ubicacion = 'Servicio Técnico'
    `
  );

  const resultado = rows.map(r => ({
    id_sucursal: r.id_sucursal,
    nombre: r.sucursal_nombre,
    total_usd: Number(r.total_usd) || 0,
    cantidad: Number(r.cantidad) || 0,
  }));

  const st = stRows[0];
  resultado.push({
    id_sucursal: 'st',
    nombre: 'Servicio Técnico',
    total_usd: Number(st?.total_usd) || 0,
    cantidad: Number(st?.cantidad) || 0,
  });

  return resultado;
}

