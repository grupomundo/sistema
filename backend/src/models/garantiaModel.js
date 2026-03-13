import { query, transaction, getPool, execute } from '../db/index.js';
import { findItemByEquipo } from './itemModel.js';

/**
 * Lista todas las garantías con filtros opcionales
 * Consulta simple y directa sin JOINs complejos
 */
export async function listGarantias({ id_sucursal } = {}) {
  const filtros = [];
  const params = [];

  if (id_sucursal !== undefined && id_sucursal !== null) {
    const idSucursalNum = Number(id_sucursal);
    if (!Number.isNaN(idSucursalNum)) {
      filtros.push('g.id_sucursal = ?');
      params.push(idSucursalNum);
    }
  }

  const whereClause = filtros.length ? `WHERE ${filtros.join(' AND ')}` : '';

  const sql = `
    SELECT 
      g.id_garantia,
      g.id_venta,
      g.id_sucursal,
      g.fecha_inicio,
      g.fecha_fin,
      g.estado,
      g.detalles,
      v.id_cliente,
      c.nombre AS cliente_nombre,
      c.apellido AS cliente_apellido,
      c.telefono AS cliente_telefono,
      c.email AS cliente_email
    FROM garantias g
    LEFT JOIN ventas v ON v.id_venta = g.id_venta
    LEFT JOIN clientes c ON c.id_cliente = v.id_cliente
    ${whereClause}
    ORDER BY g.fecha_inicio DESC, g.id_garantia DESC
  `;

  const rows = await query(sql, params);
  return rows.map(row => ({
    ...row,
    cliente: row.id_cliente
      ? {
          id_cliente: row.id_cliente,
          nombre: row.cliente_nombre ?? null,
          apellido: row.cliente_apellido ?? null,
          telefono: row.cliente_telefono ?? null,
          email: row.cliente_email ?? null
        }
      : null
  }));
}

export async function listGarantiasByVentaId(id_venta) {
  const idVentaNum = Number(id_venta);
  if (!Number.isInteger(idVentaNum) || idVentaNum <= 0) {
    return [];
  }

  const sql = `
    SELECT 
      g.id_garantia,
      g.id_venta,
      g.id_sucursal,
      g.fecha_inicio,
      g.fecha_fin,
      g.estado,
      g.detalles,
      v.id_cliente,
      c.nombre AS cliente_nombre,
      c.apellido AS cliente_apellido,
      c.telefono AS cliente_telefono,
      c.email AS cliente_email
    FROM garantias g
    LEFT JOIN ventas v ON v.id_venta = g.id_venta
    LEFT JOIN clientes c ON c.id_cliente = v.id_cliente
    WHERE g.id_venta = ?
    ORDER BY g.id_garantia DESC
  `;

  const rows = await query(sql, [idVentaNum]);
  return rows.map(row => ({
    ...row,
    cliente: row.id_cliente
      ? {
          id_cliente: row.id_cliente,
          nombre: row.cliente_nombre ?? null,
          apellido: row.cliente_apellido ?? null,
          telefono: row.cliente_telefono ?? null,
          email: row.cliente_email ?? null
        }
      : null
  }));
}

/**
 * Obtiene una garantía por su ID
 */
export async function getGarantiaById(id_garantia) {
  if (!id_garantia || Number.isNaN(Number(id_garantia))) {
    return null;
  }

  const rows = await query(
    'SELECT * FROM garantias WHERE id_garantia = ? LIMIT 1',
    [Number(id_garantia)]
  );

  return rows.length > 0 ? rows[0] : null;
}

/**
 * Formato de fecha para MySQL
 */
function formatDateForMySQL(dateValue) {
  if (!dateValue) return null;
  const date = dateValue instanceof Date ? dateValue : new Date(dateValue);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

/**
 * Actualiza campos de una garantía (fecha_inicio, fecha_fin, detalles)
 */
export async function updateGarantia(id_garantia, data, connection = null) {
  const id = Number(id_garantia);
  if (!Number.isInteger(id) || id <= 0) return null;
  const sets = [];
  const params = [];
  if (data.fecha_inicio != null) {
    sets.push('fecha_inicio = ?');
    params.push(formatDateForMySQL(data.fecha_inicio));
  }
  if (data.fecha_fin != null) {
    sets.push('fecha_fin = ?');
    params.push(formatDateForMySQL(data.fecha_fin));
  }
  if (data.detalles != null) {
    sets.push('detalles = ?');
    params.push(typeof data.detalles === 'string' ? data.detalles : JSON.stringify(data.detalles));
  }
  if (data.estado != null) {
    sets.push('estado = ?');
    params.push(data.estado);
  }
  if (!sets.length) return getGarantiaById(id);
  params.push(id);
  const executor = connection ?? getPool();
  await executor.execute(
    `UPDATE garantias SET ${sets.join(', ')} WHERE id_garantia = ?`,
    params
  );
  return getGarantiaById(id);
}

/**
 * Cambio por garantía: reemplaza el equipo de la garantía por uno nuevo del stock.
 * - El equipo viejo vuelve a estado Disponible.
 * - El equipo nuevo pasa a Vendido.
 * - Se reinician fecha_inicio y fecha_fin al día del cambio (fin = inicio + 1 año).
 */
export async function cambioEquipoPorGarantia(id_garantia, { id_equipo_nuevo, tipo_nuevo }, id_sucursal) {
  const idGarantia = Number(id_garantia);
  const idEquipoNuevo = Number(id_equipo_nuevo);
  const tipoNuevo = (tipo_nuevo || '').trim();
  if (!Number.isInteger(idGarantia) || idGarantia <= 0) {
    throw new Error('ID de garantía inválido');
  }
  if (!Number.isInteger(idEquipoNuevo) || idEquipoNuevo <= 0) {
    throw new Error('ID de equipo nuevo inválido');
  }
  if (!['iPhone', 'Multimarca'].includes(tipoNuevo)) {
    throw new Error('tipo_nuevo debe ser iPhone o Multimarca');
  }

  return transaction(async (connection) => {
    const garantia = await getGarantiaById(idGarantia);
    if (!garantia) throw new Error('Garantía no encontrada');

    let detalles = garantia.detalles;
    if (typeof detalles === 'string') {
      try {
        detalles = JSON.parse(detalles);
      } catch {
        throw new Error('Detalles de la garantía no válidos');
      }
    }
    const idEquipoViejo = Number(detalles?.id_equipo);
    const tipoViejo = (detalles?.tipo || 'iPhone').trim();
    if (!idEquipoViejo || !['iPhone', 'Multimarca'].includes(tipoViejo)) {
      throw new Error('La garantía no tiene un equipo válido para reemplazar');
    }

    const tablaViejo = tipoViejo === 'iPhone' ? 'equipos_iphone' : 'equipos_multimarca';
    const tablaNuevo = tipoNuevo === 'iPhone' ? 'equipos_iphone' : 'equipos_multimarca';

    // Obtener datos del equipo nuevo para el JSON de detalles
    const [rowsNuevo] = await connection.execute(
      `SELECT * FROM ${tablaNuevo} WHERE id_equipo = ? LIMIT 1`,
      [idEquipoNuevo]
    );
    if (!rowsNuevo?.length) {
      throw new Error(`El equipo nuevo (${tipoNuevo} #${idEquipoNuevo}) no existe`);
    }
    const equipoNuevo = rowsNuevo[0];
    const estadoNuevo = (equipoNuevo.estado || '').toLowerCase();
    if (estadoNuevo !== 'disponible') {
      throw new Error(`El equipo nuevo no está disponible (estado: ${equipoNuevo.estado})`);
    }

    const itemNuevo = await findItemByEquipo(tipoNuevo, idEquipoNuevo, connection);
    const idItemNuevo = itemNuevo?.id_item ?? null;

    let descripcionBase;
    if (tipoNuevo === 'iPhone') {
      descripcionBase = `iPhone ${equipoNuevo.modelo || idEquipoNuevo}`;
    } else {
      descripcionBase = `${equipoNuevo.marca || 'Equipo'} ${equipoNuevo.modelo || idEquipoNuevo}`;
    }
    const nuevosDetalles = {
      id_item: idItemNuevo,
      id_equipo: idEquipoNuevo,
      tipo: tipoNuevo,
      modelo: equipoNuevo.modelo ?? null,
      marca: equipoNuevo.marca ?? null,
      color: equipoNuevo.color ?? null,
      almacenamiento: equipoNuevo.almacenamiento ?? null,
      imei: equipoNuevo.imei ?? null,
      descripcion: `${descripcionBase} ${equipoNuevo.almacenamiento || ''} ${equipoNuevo.color || ''}`.trim()
    };

    const hoy = new Date();
    const fechaFin = new Date(hoy);
    fechaFin.setFullYear(fechaFin.getFullYear() + 1);

    // Reincorporar equipo viejo al stock
    await connection.execute(
      `UPDATE ${tablaViejo} SET estado = 'Disponible' WHERE id_equipo = ?`,
      [idEquipoViejo]
    );

    // Sacar equipo nuevo del stock (Vendido)
    await connection.execute(
      `UPDATE ${tablaNuevo} SET estado = 'Vendido' WHERE id_equipo = ?`,
      [idEquipoNuevo]
    );

    // Actualizar garantía: nuevas fechas y nuevos detalles
    await connection.execute(
      `UPDATE garantias SET fecha_inicio = ?, fecha_fin = ?, detalles = ? WHERE id_garantia = ?`,
      [formatDateForMySQL(hoy), formatDateForMySQL(fechaFin), JSON.stringify(nuevosDetalles), idGarantia]
    );

    return getGarantiaById(idGarantia);
  });
}

export async function listNotasByGarantia(id_garantia, connection = null) {
  const rows = await query(
    `
      SELECT
        n.id_nota,
        n.id_garantia,
        n.id_usuario,
        n.nota,
        n.fecha,
        u.nombre AS usuario_nombre
      FROM garantias_notas n
      LEFT JOIN usuarios u ON u.id_usuario = n.id_usuario
      WHERE n.id_garantia = ?
      ORDER BY n.fecha DESC, n.id_nota DESC
    `,
    [Number(id_garantia)],
    connection
  );
  return rows.map(row => ({
    id_nota: row.id_nota,
    id_garantia: row.id_garantia,
    id_usuario: row.id_usuario ?? null,
    usuario_nombre: row.usuario_nombre ?? null,
    nota: row.nota,
    fecha: row.fecha
  }));
}

export async function createNotaGarantia(id_garantia, data, connection = null) {
  const executor = connection ?? getPool();
  const [result] = await executor.execute(
    `
      INSERT INTO garantias_notas (id_garantia, id_usuario, nota, fecha)
      VALUES (?, ?, ?, NOW())
    `,
    [
      Number(id_garantia),
      data.id_usuario ?? null,
      data.nota
    ]
  );
  return result.insertId;
}

export async function deleteNotaGarantia(id_nota, connection = null) {
  const executor = connection ?? getPool();
  const [result] = await executor.execute(
    'DELETE FROM garantias_notas WHERE id_nota = ?',
    [Number(id_nota)]
  );
  return result.affectedRows;
}
