import { getPool, query } from '../db/index.js';

const BASE_SELECT = `
  SELECT
    p.id_producto,
    p.nombre,
    p.categoria,
    p.marca,
    p.stock,
    p.detalles,
    p.imagen,
    COALESCE(
      pp_actual.id_sucursal,
      (SELECT id_sucursal FROM productos_precios 
       WHERE id_producto = p.id_producto 
         AND id_sucursal != ? 
         AND precio_venta IS NOT NULL 
       ORDER BY id_sucursal LIMIT 1)
    ) as id_sucursal,
    COALESCE(
      pp_actual.precio_venta,
      (SELECT precio_venta FROM productos_precios 
       WHERE id_producto = p.id_producto 
         AND id_sucursal != ? 
         AND precio_venta IS NOT NULL 
       ORDER BY id_sucursal LIMIT 1)
    ) as precio_venta,
    COALESCE(
      pp_actual.moneda,
      (SELECT moneda FROM productos_precios 
       WHERE id_producto = p.id_producto 
         AND id_sucursal != ? 
         AND precio_venta IS NOT NULL 
       ORDER BY id_sucursal LIMIT 1),
      'ARS'
    ) as moneda,
    COALESCE(
      pp_actual.fecha_actualizacion,
      (SELECT fecha_actualizacion FROM productos_precios 
       WHERE id_producto = p.id_producto 
         AND id_sucursal != ? 
         AND precio_venta IS NOT NULL 
       ORDER BY id_sucursal LIMIT 1)
    ) as fecha_actualizacion
  FROM productos p
  LEFT JOIN productos_precios pp_actual
    ON pp_actual.id_producto = p.id_producto
    AND pp_actual.id_sucursal = ?
`;

const mapProducto = row => ({
  id_producto: row.id_producto,
  nombre: row.nombre,
  categoria: row.categoria,
  marca: row.marca,
  stock: Number(row.stock),
  detalles: row.detalles,
  imagen: row.imagen,
  precio: row.id_sucursal
    ? {
        id_sucursal: row.id_sucursal,
        precio_venta: row.precio_venta !== null ? Number(row.precio_venta) : null,
        moneda: row.moneda ?? 'ARS',
        fecha_actualizacion: row.fecha_actualizacion
      }
    : null
});

export async function listProductosBySucursal(id_sucursal) {
  const rows = await query(`${BASE_SELECT} ORDER BY p.nombre ASC`, [
    id_sucursal, id_sucursal, id_sucursal, id_sucursal, id_sucursal
  ]);
  
  const productos = rows.map(mapProducto);
  
  // Obtener todos los precios para cada producto
  if (productos.length > 0) {
    const idsProductos = productos.map(p => p.id_producto);
    const placeholders = idsProductos.map(() => '?').join(',');
    const todosLosPrecios = await query(
      `
        SELECT id_producto, id_sucursal, precio_venta, moneda, fecha_actualizacion
        FROM productos_precios
        WHERE id_producto IN (${placeholders})
        ORDER BY id_producto, id_sucursal
      `,
      idsProductos
    );
    
    // Agrupar precios por producto
    const preciosPorProducto = {};
    todosLosPrecios.forEach(precio => {
      if (!preciosPorProducto[precio.id_producto]) {
        preciosPorProducto[precio.id_producto] = [];
      }
      preciosPorProducto[precio.id_producto].push({
        id_sucursal: precio.id_sucursal,
        precio_venta: precio.precio_venta !== null ? Number(precio.precio_venta) : null,
        moneda: precio.moneda ?? 'ARS',
        fecha_actualizacion: precio.fecha_actualizacion
      });
    });
    
    // Agregar precios a cada producto
    productos.forEach(producto => {
      producto.precios = preciosPorProducto[producto.id_producto] || [];
    });
  }
  
  return productos;
}

export async function findProductoById(id_producto) {
  const rows = await query(
    `
      SELECT id_producto, nombre, categoria, marca, stock, detalles, imagen
      FROM productos
      WHERE id_producto = ?
      LIMIT 1
    `,
    [id_producto]
  );
  return rows[0] ?? null;
}

export async function findProductoWithPrecios(id_producto) {
  const producto = await findProductoById(id_producto);
  if (!producto) return null;
  const precios = await query(
    `
      SELECT id_sucursal, precio_venta, moneda, fecha_actualizacion
      FROM productos_precios
      WHERE id_producto = ?
      ORDER BY id_sucursal
    `,
    [id_producto]
  );
  producto.precios = precios.map(row => ({
    id_sucursal: row.id_sucursal,
    precio_venta: row.precio_venta !== null ? Number(row.precio_venta) : null,
    moneda: row.moneda ?? 'ARS',
    fecha_actualizacion: row.fecha_actualizacion
  }));
  return producto;
}

export async function createProducto(data, connection = null) {
  const executor = connection ?? getPool();
  const [result] = await executor.execute(
    `
      INSERT INTO productos (nombre, categoria, marca, stock, detalles, imagen)
      VALUES (?, ?, ?, ?, ?, ?)
    `,
    [
      data.nombre,
      data.categoria ?? null,
      data.marca ?? null,
      data.stock ?? 0,
      data.detalles ?? null,
      data.imagen ?? null
    ]
  );
  return result.insertId;
}

export async function updateProducto(id_producto, data, connection = null) {
  const set = [];
  const values = [];
  const allowed = ['nombre', 'categoria', 'marca', 'stock', 'detalles', 'imagen'];

  for (const field of allowed) {
    if (Object.prototype.hasOwnProperty.call(data, field) && data[field] !== undefined) {
      set.push(`${field} = ?`);
      values.push(data[field]);
    }
  }

  if (!set.length) return findProductoById(id_producto);

  values.push(id_producto);
  const executor = connection ?? getPool();
  await executor.execute(`UPDATE productos SET ${set.join(', ')} WHERE id_producto = ?`, values);
  return findProductoById(id_producto);
}

export async function removeProducto(id_producto, connection = null) {
  const executor = connection ?? getPool();
  await executor.execute('DELETE FROM productos_precios WHERE id_producto = ?', [id_producto]);
  const [result] = await executor.execute('DELETE FROM productos WHERE id_producto = ?', [id_producto]);
  return result.affectedRows;
}

export async function upsertProductoPrecio(
  id_producto,
  id_sucursal,
  { precio_venta = null, moneda = 'ARS' },
  connection = null
) {
  const executor = connection ?? getPool();
  await executor.execute(
    `
      INSERT INTO productos_precios (id_producto, id_sucursal, precio_venta, moneda, fecha_actualizacion)
      VALUES (?, ?, ?, ?, NOW())
      ON DUPLICATE KEY UPDATE
        precio_venta = VALUES(precio_venta),
        moneda = VALUES(moneda),
        fecha_actualizacion = NOW()
    `,
    [id_producto, id_sucursal, precio_venta, moneda]
  );
  const rows = await query(
    `
      SELECT id_producto, id_sucursal, precio_venta, moneda, fecha_actualizacion
      FROM productos_precios
      WHERE id_producto = ? AND id_sucursal = ?
    `,
    [id_producto, id_sucursal]
  );
  return rows[0] ?? null;
}

