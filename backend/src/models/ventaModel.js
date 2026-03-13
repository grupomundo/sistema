import { getPool, query, transaction } from '../db/index.js';
import { ensureItem, findItemById } from './itemModel.js';

const BASE_SELECT = `
  SELECT
    v.id_venta,
    v.id_sucursal,
    v.id_cliente,
    v.plan_canje,
    v.estado_venta,
    v.total,
    v.cotizacion,
    v.fecha,
    v.tipo,
    c.nombre AS cliente_nombre,
    c.apellido AS cliente_apellido,
    c.telefono AS cliente_telefono,
    c.email AS cliente_email,
    c.dni AS cliente_dni,
    s.nombre AS sucursal_nombre
  FROM ventas v
  LEFT JOIN clientes c ON c.id_cliente = v.id_cliente
  LEFT JOIN sucursales s ON s.id_sucursal = v.id_sucursal
`;

/** Convierte undefined a null para parámetros SQL (MySQL no acepta undefined en bind) */
const toBind = value => (value === undefined ? null : value);

const parseJSON = value => {
  if (!value) return null;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
};

const serializeJSON = value => {
  if (!value) return null;
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value);
  } catch {
    return null;
  }
};

const formatDateForMySQL = dateValue => {
  if (!dateValue) return new Date();
  
  // Si ya es un objeto Date, usarlo directamente
  const date = dateValue instanceof Date ? dateValue : new Date(dateValue);
  
  // Verificar que sea una fecha válida
  if (isNaN(date.getTime())) {
    return new Date();
  }
  
  // Convertir a formato MySQL: 'YYYY-MM-DD HH:MM:SS'
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
};

const mapVenta = row => {
  if (!row) return null;
  return {
    id_venta: row.id_venta ?? null,
    id_sucursal: row.id_sucursal ?? null,
    id_cliente: row.id_cliente ?? null,
    estado_venta: row.estado_venta ?? 'pendiente',
    total: row.total !== null && row.total !== undefined ? Number(row.total) : null,
    cotizacion: row.cotizacion !== null && row.cotizacion !== undefined ? Number(row.cotizacion) : null,
    fecha: row.fecha ?? null,
    tipo: row.tipo ?? null,
    plan_canje: parseJSON(row.plan_canje),
    sucursal: row.sucursal_nombre
      ? { id_sucursal: row.id_sucursal ?? null, nombre: row.sucursal_nombre }
      : null,
    cliente: row.id_cliente
      ? {
          id_cliente: row.id_cliente,
          nombre: row.cliente_nombre ?? null,
          apellido: row.cliente_apellido ?? null,
          telefono: row.cliente_telefono ?? null,
          email: row.cliente_email ?? null,
          dni: row.cliente_dni ?? null
        }
      : null,
    items: [],
    pagos: []
  };
};

const normalizeMetodoPago = (metodo, esMP = false) => {
  const metodoNorm = (metodo || '').toLowerCase();
  if (esMP || metodoNorm === 'mercadopago' || metodoNorm === 'mp') return 'MercadoPago';
  if (metodoNorm === 'nave') return 'Nave';
  if (['tarjeta', 'debito', 'crédito', 'credito'].includes(metodoNorm)) return 'Tarjeta';
  if (['transferencia', 'transfer'].includes(metodoNorm)) return 'Transferencia';
  if (metodoNorm === 'efectivo') return 'Efectivo';
  if (metodoNorm === 'seña' || metodoNorm === 'sena') return 'Seña';
  return metodo ? metodo.toString().trim() : 'Otro';
};

// Resolver caja por reglas configurables en BD; si no hay, usa fallback fijo.
const resolveCajaIdPorRegla = async (connection, id_sucursal, metodo, moneda = 'ARS', esMP = false) => {
  const suc = Number(id_sucursal);
  const metodoNormalizado = normalizeMetodoPago(metodo, esMP);
  const monedaNorm = (moneda || 'ARS').toUpperCase();

  try {
    const [rows] = await connection.execute(
      `
        SELECT id_caja
        FROM caja_reglas
        WHERE id_sucursal = ?
          AND activo = 1
          AND metodo_pago = ?
          AND (moneda = ? OR moneda IS NULL)
        ORDER BY prioridad DESC, id_regla DESC
        LIMIT 1
      `,
      [suc, metodoNormalizado, monedaNorm]
    );
    if (rows?.length) {
      return rows[0].id_caja;
    }
  } catch (error) {
    // Si la tabla no existe o hay un error, usamos fallback fijo.
    console.warn('No se pudo resolver caja por reglas. Se usa fallback.', error.message);
  }

  const mapping = {
    1: { sas: 1, transf: 2, ars: 3, usd: 4 },
    2: { sas: 8, transf: 7, ars: 5, usd: 6 }
  };

  const regla = mapping[suc];
  if (!regla) return null;

  if (metodoNormalizado === 'Nave') {
    return await resolveNaveCajaId(connection, suc);
  }
  if (esMP || metodoNormalizado === 'Tarjeta' || metodoNormalizado === 'MercadoPago') {
    return regla.sas;
  }
  if (metodoNormalizado === 'Transferencia') {
    return regla.transf;
  }
  if (metodoNormalizado === 'Efectivo') {
    return monedaNorm === 'USD' ? regla.usd : regla.ars;
  }
  return regla.ars;
};

// Busca la Caja Nave de la sucursal.
const resolveNaveCajaId = async (connection, id_sucursal) => {
  const [rows] = await connection.execute(
    `SELECT id_caja FROM cajas_sucursal WHERE id_sucursal = ? AND LOWER(nombre) = 'caja nave' LIMIT 1`,
    [id_sucursal]
  );
  return rows?.[0]?.id_caja ?? null;
};

// Genera fecha +1 día para movimientos Nave (el dinero impacta al día siguiente).
const addOneDay = (dateValue) => {
  const date = dateValue instanceof Date ? new Date(dateValue) : new Date(dateValue || Date.now());
  date.setDate(date.getDate() + 1);
  return date;
};

// Busca la caja SAS/Tarjeta de la sucursal (prioriza ARS).
const findCajaSAS = async (connection, id_sucursal) => {
  const [rows] = await connection.execute(
    `
      SELECT id_caja, id_sucursal, tipo, moneda
      FROM cajas_sucursal
      WHERE id_sucursal = ?
        AND LOWER(tipo) IN ('tarjeta', 'sas')
      ORDER BY (moneda = 'ARS') DESC, id_caja ASC
      LIMIT 1
    `,
    [id_sucursal]
  );
  return rows?.[0] ?? null;
};

async function hydrateVentas(rows) {
  try {
    if (!rows || !Array.isArray(rows) || !rows.length) return [];
    
    const ventaIds = rows
      .map(row => row?.id_venta)
      .filter(id => id != null && id !== undefined);
    
    if (!ventaIds.length) {
      return rows.map(row => {
        const venta = mapVenta(row);
        venta.items = [];
        venta.pagos = [];
        return venta;
      });
    }
    
    const placeholders = ventaIds.map(() => '?').join(', ');

    let detalles = [];
    let pagos = [];
    
    try {
      detalles = await query(
        `
          SELECT id_detalle, id_venta, tipo, id_item, precio, cantidad, moneda
          FROM ventas_detalle
          WHERE id_venta IN (${placeholders})
          ORDER BY id_detalle
        `,
        ventaIds
      );
    } catch (error) {
      console.error('Error al obtener detalles de ventas:', error);
      detalles = [];
    }

    try {
      pagos = await query(
        `
          SELECT id_pago, id_venta, id_caja, metodo, moneda, monto, tarjeta, cantidad_cuotas, precio_sin_impuestos, mp_operacion, fecha
          FROM ventas_pago
          WHERE id_venta IN (${placeholders})
          ORDER BY id_pago
        `,
        ventaIds
      );
    } catch (error) {
      console.error('Error al obtener pagos de ventas:', error);
      pagos = [];
    }

    const detalleMap = new Map();
    if (Array.isArray(detalles)) {
      detalles.forEach(row => {
        if (row && row.id_venta != null) {
          const lista = detalleMap.get(row.id_venta) ?? [];
          lista.push({
            id_detalle: row.id_detalle,
            tipo: row.tipo,
            id_item: row.id_item,
            precio: row.precio !== null ? Number(row.precio) : null,
            cantidad: row.cantidad !== null ? Number(row.cantidad) : null,
            moneda: row.moneda
          });
          detalleMap.set(row.id_venta, lista);
        }
      });
    }

    const pagoMap = new Map();
    if (Array.isArray(pagos)) {
      pagos.forEach(row => {
        if (row && row.id_venta != null) {
          const lista = pagoMap.get(row.id_venta) ?? [];
          lista.push({
            id_pago: row.id_pago,
            metodo: row.metodo,
            monto: row.monto !== null ? Number(row.monto) : null,
            moneda: row.moneda,
            id_caja: row.id_caja,
            tarjeta: row.tarjeta,
            cantidad_cuotas: row.cantidad_cuotas,
            precio_sin_impuestos: row.precio_sin_impuestos,
            mp_operacion: row.mp_operacion,
            fecha: row.fecha
          });
          pagoMap.set(row.id_venta, lista);
        }
      });
    }

    return rows
      .map(row => {
        if (!row) return null;
        const venta = mapVenta(row);
        if (!venta) return null;
        venta.items = detalleMap.get(row.id_venta) ?? [];
        venta.pagos = pagoMap.get(row.id_venta) ?? [];
        return venta;
      })
      .filter(venta => venta !== null);
  } catch (error) {
    console.error('Error en hydrateVentas:', error);
    // Si hay un error, devolver las ventas sin items ni pagos
    return rows.map(row => {
      const venta = mapVenta(row);
      venta.items = [];
      venta.pagos = [];
      return venta;
    });
  }
}

export async function listVentas({ id_sucursal, estado, desde, hasta, limit, offset } = {}) {
  try {
    const filters = [];
    const params = [];
    
    if (id_sucursal !== undefined && id_sucursal !== null) {
      const idSucursalNum = Number(id_sucursal);
      if (!isNaN(idSucursalNum) && idSucursalNum > 0) {
        filters.push('v.id_sucursal = ?');
        params.push(idSucursalNum);
      }
    }
    
    if (estado) {
      filters.push('v.estado_venta = ?');
      params.push(String(estado));
    }
    
    if (desde) {
      filters.push('v.fecha >= ?');
      params.push(desde);
    }
    
    if (hasta) {
      filters.push('v.fecha <= ?');
      params.push(hasta);
    }

    let sql = BASE_SELECT.trim();
    if (filters.length > 0) {
      sql += ' WHERE ' + filters.join(' AND ');
    }
    sql += ' ORDER BY v.fecha DESC, v.id_venta DESC';

    const parsedLimit = limit != null ? parseInt(String(limit), 10) : NaN;
    if (!isNaN(parsedLimit) && parsedLimit > 0) {
      sql += ` LIMIT ${parsedLimit}`;
      const parsedOffset = offset != null ? parseInt(String(offset), 10) : 0;
      if (parsedOffset > 0) {
        sql += ` OFFSET ${parsedOffset}`;
      }
    }

    console.log('Ejecutando SQL:', sql);
    console.log('Con parámetros:', params);
    
    let rows;
    try {
      rows = await query(sql, params);
    } catch (queryError) {
      console.error('Error en la consulta SQL:', queryError);
      console.error('SQL:', sql);
      console.error('Parámetros:', params);
      // Si hay un error en la consulta, devolver array vacío
      return [];
    }
    
    if (!rows) {
      console.log('Query devolvió null/undefined, retornando array vacío');
      return [];
    }
    
    if (!Array.isArray(rows)) {
      console.error('Error: query no devolvió un array:', typeof rows, rows);
      return [];
    }
    
    console.log(`Query devolvió ${rows.length} filas`);
    
    let result;
    try {
      result = await hydrateVentas(rows);
    } catch (hydrateError) {
      console.error('Error en hydrateVentas:', hydrateError);
      // Si hay error en hydrateVentas, devolver las ventas sin items ni pagos
      return rows.map(row => {
        const venta = mapVenta(row);
        if (venta) {
          venta.items = [];
          venta.pagos = [];
        }
        return venta;
      }).filter(v => v !== null);
    }
    
    console.log(`hydrateVentas devolvió ${Array.isArray(result) ? result.length : 0} ventas`);
    
    return Array.isArray(result) ? result : [];
  } catch (error) {
    console.error('Error inesperado en listVentas:', error);
    console.error('Error message:', error.message);
    console.error('Error stack:', error.stack);
    // En lugar de lanzar el error, devolver un array vacío para evitar 500
    return [];
  }
}

export async function getVentasBySucursal(id_sucursal, options = {}) {
  return listVentas({ ...options, id_sucursal });
}

export async function getVentaById(id_venta) {
  const rows = await query(
    `
      ${BASE_SELECT}
      WHERE v.id_venta = ?
      LIMIT 1
    `,
    [id_venta]
  );
  const ventas = await hydrateVentas(rows);
  return ventas[0] ?? null;
}

export async function createVenta(data) {
  const items = Array.isArray(data?.items) ? data.items : [];
  const pagos = Array.isArray(data?.pagos) ? data.pagos : [];

  if (!data?.id_sucursal) {
    throw new Error('id_sucursal es requerido para registrar la venta');
  }

  if (data.total === undefined || data.total === null || Number.isNaN(Number(data.total))) {
    throw new Error('El total de la venta es obligatorio y lo define el frontend');
  }

  if (!items.length) {
    throw new Error('Debe incluir al menos un item en la venta');
  }

  if (!pagos.length) {
    throw new Error('Debe incluir al menos un pago de la venta');
  }

  const monedaVenta = (data.moneda || 'ARS').toUpperCase();
  const cotizacionVenta = data.cotizacion != null ? Number(data.cotizacion) : null;
  if (!Number.isFinite(cotizacionVenta) || cotizacionVenta <= 0) {
    throw new Error('La cotización de la venta es obligatoria y la define el frontend');
  }

  const fechaVenta = data.fecha ? new Date(data.fecha) : new Date();
  const fechaFinGarantia = new Date(fechaVenta);
  fechaFinGarantia.setFullYear(fechaFinGarantia.getFullYear() + 1);

  const idVenta = await transaction(async connection => {
    // Caja SAS/Tarjeta prioritaria para la sucursal (se usa para Tarjeta y MP).
    const sasCaja = await findCajaSAS(connection, data.id_sucursal);

    const [ventaResult] = await connection.execute(
      `
        INSERT INTO ventas (id_sucursal, id_cliente, plan_canje, estado_venta, total, cotizacion, fecha, tipo)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        data.id_sucursal,
        data.id_cliente ?? null,
        serializeJSON(data.plan_canje),
        'pendiente',
        Number(data.total),
        cotizacionVenta,
        formatDateForMySQL(fechaVenta),
        data.tipo ?? null
      ]
    );

    const id_venta = ventaResult.insertId;

    for (const item of items) {
      const tipoRaw = item.tipo_item ?? item.tipo;
      const tipo = String(tipoRaw ?? '').trim();
      if (!tipo) {
        throw new Error('Cada item debe indicar su tipo');
      }

      const cantidad = item.cantidad != null ? Number(item.cantidad) : 1;
      if (!Number.isFinite(cantidad) || cantidad <= 0) {
        throw new Error(`Cantidad inválida para el item ${tipo}`);
      }

      const precio = Number(item.precio_unitario ?? item.precio_total ?? item.precio ?? 0);
      const moneda = item.moneda ?? 'ARS';
      const tipoLower = tipo.toLowerCase();

      const esIphone = tipoLower === 'iphone';
      const esMultimarca = tipoLower === 'multimarca';
      const esProducto = tipoLower === 'producto';

      if (!esIphone && !esMultimarca && !esProducto) {
        throw new Error(`Tipo de item no soportado: ${tipo}`);
      }

      if (esIphone || esMultimarca) {
        const tablaEquipos = esIphone ? 'equipos_iphone' : 'equipos_multimarca';
        const tablaPrecios = esIphone ? 'equipos_iphone_precios' : 'equipos_multimarca_precios';
        const columnaPrecio = esIphone ? 'precio_usd' : 'precio';
        const columnaEquipo = esIphone ? 'id_equipo' : 'id_multimarca';
        const tipoCanonical = esIphone ? 'iPhone' : 'Multimarca';

        const idEquipoEntrada = item.id_equipo ?? item.referencia ?? item.id_item;
        let idEquipo = Number(idEquipoEntrada);
        if (!idEquipo || Number.isNaN(idEquipo) || idEquipo <= 0) {
          throw new Error(`ID de equipo inválido para ${tipoCanonical}`);
        }

        let [equipoRows] = await connection.execute(
          `
            SELECT *
            FROM ${tablaEquipos}
            WHERE id_equipo = ?
            FOR UPDATE
          `,
          [idEquipo]
        );

        // Si no se encontró, tal vez se envió un id_item de la tabla items en vez del id_equipo real
        if (!equipoRows?.length) {
          const itemRow = await findItemById(idEquipo, connection);
          if (itemRow && itemRow.tipo === tipoCanonical && itemRow.id_equipo) {
            idEquipo = Number(itemRow.id_equipo);
            [equipoRows] = await connection.execute(
              `SELECT * FROM ${tablaEquipos} WHERE id_equipo = ? FOR UPDATE`,
              [idEquipo]
            );
          }
        }

        if (!equipoRows?.length) {
          throw new Error(`El equipo ${idEquipo} no existe en ${tablaEquipos}`);
        }

        const estadoEquipo = (equipoRows[0].estado || '').toLowerCase();
        if (estadoEquipo !== 'disponible') {
          throw new Error(`El equipo ${idEquipo} no está disponible (estado: ${equipoRows[0].estado})`);
        }

        // Verificar precio: primero en la sucursal de la venta, luego en cualquier sucursal
        let [precioRows] = await connection.execute(
          `
            SELECT id_sucursal, ${columnaPrecio} as precio
            FROM ${tablaPrecios}
            WHERE ${columnaEquipo} = ? AND id_sucursal = ?
            LIMIT 1
          `,
          [idEquipo, data.id_sucursal]
        );

        if (!precioRows?.length) {
          [precioRows] = await connection.execute(
            `
              SELECT id_sucursal, ${columnaPrecio} as precio
              FROM ${tablaPrecios}
              WHERE ${columnaEquipo} = ? AND ${columnaPrecio} IS NOT NULL
              ORDER BY fecha_actualizacion DESC
              LIMIT 1
            `,
            [idEquipo]
          );
        }

        if (!precioRows?.length) {
          throw new Error(
            `El equipo ${idEquipo} (${tipoCanonical}) no tiene ningún precio registrado.`
          );
        }

        let idItemVenta = item.id_item;

        // Asegurar existencia en items y usar su id_item
        // Pasar id_sucursal para garantizar que el item pertenezca a la sucursal correcta
        if (!idItemVenta) {
          idItemVenta = await ensureItem(tipoCanonical, idEquipo, data.id_sucursal, connection);
        } else {
          // Si el item ya existe, actualizar su sucursal si es necesario
          await connection.execute(
            'UPDATE items SET id_sucursal = ? WHERE id_item = ?',
            [data.id_sucursal, idItemVenta]
          );
        }

        await connection.execute(
          `
            INSERT INTO ventas_detalle (id_venta, tipo, id_item, precio, cantidad, moneda)
            VALUES (?, ?, ?, ?, ?, ?)
          `,
          [id_venta, tipoCanonical, idItemVenta, precio, cantidad, moneda]
        );

        await connection.execute(
          `UPDATE ${tablaEquipos} SET estado = 'Vendido' WHERE id_equipo = ?`,
          [idEquipo]
        );

        const equipoInfo = equipoRows[0] ?? {};
        const modeloStr = equipoInfo.modelo || String(idEquipo);
        const descripcionBase = esIphone
          ? (modeloStr.toLowerCase().startsWith('iphone') ? modeloStr : `iPhone ${modeloStr}`)
          : `${equipoInfo.marca || 'Equipo'} ${modeloStr}`;

        const detallesGarantia = JSON.stringify({
          id_item: idItemVenta,
          id_equipo: idEquipo,
          tipo: tipoCanonical,
          modelo: equipoInfo.modelo ?? null,
          marca: equipoInfo.marca ?? null,
          color: equipoInfo.color ?? null,
          almacenamiento: equipoInfo.almacenamiento ?? null,
          imei: equipoInfo.imei ?? null,
          descripcion: `${descripcionBase} ${equipoInfo.almacenamiento || ''} ${equipoInfo.color || ''}`.trim()
        });

        // Insertar garantía con id_sucursal
        await connection.execute(
          `
            INSERT INTO garantias (id_venta, id_sucursal, fecha_inicio, fecha_fin, estado, detalles)
            VALUES (?, ?, ?, ?, ?, ?)
          `,
          [
            id_venta,
            data.id_sucursal,
            formatDateForMySQL(fechaVenta),
            formatDateForMySQL(fechaFinGarantia),
            'Activa',
            detallesGarantia
          ]
        );
      } else if (esProducto) {
        const idProducto = Number(item.id_producto ?? item.id_item ?? item.referencia);
        if (!idProducto || Number.isNaN(idProducto) || idProducto <= 0) {
          throw new Error('id_producto es obligatorio para productos');
        }

        // Verificar precio: primero en la sucursal de la venta, luego en cualquier sucursal
        let [precioRows] = await connection.execute(
          `
            SELECT id_sucursal, precio_venta, moneda
            FROM productos_precios
            WHERE id_producto = ? AND id_sucursal = ?
            LIMIT 1
          `,
          [idProducto, data.id_sucursal]
        );

        if (!precioRows?.length) {
          [precioRows] = await connection.execute(
            `
              SELECT id_sucursal, precio_venta, moneda
              FROM productos_precios
              WHERE id_producto = ? AND precio_venta IS NOT NULL
              ORDER BY id_sucursal ASC
              LIMIT 1
            `,
            [idProducto]
          );
        }

        if (!precioRows?.length) {
          throw new Error(
            `El producto ${idProducto} no tiene ningún precio registrado.`
          );
        }

        const [stockRows] = await connection.execute(
          `
            SELECT stock
            FROM productos
            WHERE id_producto = ?
            FOR UPDATE
          `,
          [idProducto]
        );

        if (!stockRows?.length) {
          throw new Error(`El producto ${idProducto} no existe`);
        }

        const stockDisponible = Number(stockRows[0].stock ?? 0);
        if (stockDisponible < cantidad) {
          throw new Error(`Stock insuficiente para el producto ${idProducto}`);
        }

        // VALIDACIÓN: Verificar que el precio enviado coincida con el precio de la sucursal (opcional pero recomendado)
        const precioSucursal = Number(precioRows[0].precio_venta);
        const precioEnviado = Number(precio);
        // Permitir pequeñas diferencias por redondeo (0.01)
        if (Math.abs(precioSucursal - precioEnviado) > 0.01) {
          console.warn(
            `Advertencia: El precio enviado (${precioEnviado}) no coincide con el precio de la sucursal (${precioSucursal}) para el producto ${idProducto}`
          );
        }

        await connection.execute(
          'UPDATE productos SET stock = stock - ? WHERE id_producto = ?',
          [cantidad, idProducto]
        );

        await connection.execute(
          `
            INSERT INTO ventas_detalle (id_venta, tipo, id_item, precio, cantidad, moneda)
            VALUES (?, ?, ?, ?, ?, ?)
          `,
          [id_venta, 'Producto', idProducto, precio, cantidad, moneda]
        );

        const [productoRows] = await connection.execute(
          'SELECT nombre, categoria, marca FROM productos WHERE id_producto = ?',
          [idProducto]
        );
        const productoInfo = productoRows[0] ?? {};

        const detallesGarantiaProducto = JSON.stringify({
          id_producto: idProducto,
          tipo: 'Producto',
          modelo: productoInfo.nombre ?? null,
          marca: productoInfo.marca ?? null,
          color: null,
          almacenamiento: null,
          imei: null,
          descripcion: productoInfo.nombre ?? `Producto #${idProducto}`
        });

        await connection.execute(
          `
            INSERT INTO garantias (id_venta, id_sucursal, fecha_inicio, fecha_fin, estado, detalles)
            VALUES (?, ?, ?, ?, ?, ?)
          `,
          [
            id_venta,
            data.id_sucursal,
            formatDateForMySQL(fechaVenta),
            formatDateForMySQL(fechaFinGarantia),
            'Activa',
            detallesGarantiaProducto
          ]
        );
      }
    }

    for (const pago of pagos) {
      const metodoRaw = pago.metodo ?? pago.metodo_pago ?? '';
      const metodoLower = String(metodoRaw).toLowerCase();
      const esNave = metodoLower === 'nave';
      const metodo = esNave
        ? 'Nave'
        : metodoLower === 'efectivo'
          ? 'Efectivo'
          : metodoLower === 'transferencia'
          ? 'Transferencia'
          : metodoLower === 'tarjeta' || metodoLower === 'debito' || metodoLower === 'credito'
          ? 'Tarjeta'
          : metodoLower === 'seña' || metodoLower === 'sena'
          ? 'Seña'
          : metodoRaw || 'Efectivo';

      if (!metodo || metodo.trim() === '') {
        throw new Error('El método de pago es requerido');
      }

      const monto = Number(pago.monto);
      if (!Number.isFinite(monto) || monto <= 0) {
        throw new Error('El monto del pago debe ser mayor a 0');
      }

      const mpOperacion =
        (pago.mp_operacion ?? pago.numero_operacion_mp ?? pago.mp_operacion_mp ?? '').trim() || null;
      if (mpOperacion) {
        const [dupRows] = await connection.execute(
          'SELECT id_pago FROM ventas_pago WHERE mp_operacion = ? LIMIT 1 FOR UPDATE',
          [mpOperacion]
        );
        if (dupRows?.length) {
          throw new Error(`La operación ${mpOperacion} ya fue registrada en otra venta`);
        }
      }

      // Determinar la caja correcta según reglas fijas (hardcode) y forzarla.
      const idCajaRegla = await resolveCajaIdPorRegla(
        connection,
        data.id_sucursal,
        metodo,
        pago.moneda ?? data.moneda,
        Boolean(mpOperacion)
      );
      let idCaja = idCajaRegla ?? Number(pago.id_caja);

      if (Boolean(mpOperacion) && !idCajaRegla) {
        throw new Error('No se encontró caja SAS/Tarjeta en la sucursal para registrar el pago MP');
      }

      // Si hay caja SAS detectada en BD, priorizarla para MP/Tarjeta (no Nave).
      if (sasCaja && !esNave && (mpOperacion || metodo === 'Tarjeta')) {
        idCaja = Number(sasCaja.id_caja);
      }

      if (!idCaja || Number.isNaN(idCaja)) {
        throw new Error('id_caja es obligatorio para registrar el pago');
      }

      const [cajaRows] = await connection.execute(
        `
          SELECT id_caja, id_sucursal
          FROM cajas_sucursal
          WHERE id_caja = ?
          FOR UPDATE
        `,
        [idCaja]
      );

      if (!cajaRows?.length) {
        throw new Error(`La caja ${idCaja} no existe`);
      }

      if (Number(cajaRows[0].id_sucursal) !== Number(data.id_sucursal)) {
        throw new Error(`La caja ${idCaja} no pertenece a la sucursal de la venta`);
      }

      // Si es Mercado Pago, obligamos a Tarjeta / ARS y usamos la operación para describir.
      const monedaPago = esNave
        ? 'ARS'
        : mpOperacion && metodo !== 'Tarjeta'
          ? 'ARS'
          : (pago.moneda ?? data.moneda ?? 'ARS').toUpperCase();
      const metodoNormalizado = esNave ? 'Nave' : mpOperacion ? 'Tarjeta' : metodo;

      if (mpOperacion && metodoNormalizado !== 'Tarjeta') {
        throw new Error('Los pagos de Mercado Pago se registran como Tarjeta');
      }
      if (mpOperacion && monedaPago !== 'ARS') {
        throw new Error('Mercado Pago liquida en ARS, verifica la moneda del pago');
      }
      // Para Tarjeta sin MP (y no Nave), si tenemos caja SAS y la moneda es ARS, priorizamos esa caja.
      if (!mpOperacion && !esNave && metodoNormalizado === 'Tarjeta' && sasCaja && sasCaja.id_caja !== idCaja) {
        idCaja = Number(sasCaja.id_caja);
      }

      if (
        pago.precio_sin_impuestos != null &&
        Number.isFinite(Number(pago.precio_sin_impuestos)) &&
        Number(pago.precio_sin_impuestos) + 0.01 < monto
      ) {
        throw new Error('El monto neto no puede superar el total pagado (precio_sin_impuestos)');
      }

      const cuotasLabel = pago.cantidad_cuotas ? `${pago.cantidad_cuotas} cuotas` : '';
      const descripcionMovimiento = esNave
        ? `Tarjeta – POS Nave${cuotasLabel ? ` – ${cuotasLabel}` : ''}`
        : mpOperacion
          ? `Tarjeta – Mercado Pago – Operación ${mpOperacion}`
          : `${metodoNormalizado} ${monedaPago}`.trim();
      const metodoRegistro = esNave ? 'Nave' : mpOperacion ? 'MercadoPago' : metodoNormalizado;

      // Nave impacta al día siguiente
      const fechaMovimiento = esNave ? addOneDay(fechaVenta) : fechaVenta;

      const [pagoResult] = await connection.execute(
        `
          INSERT INTO ventas_pago (id_venta, id_caja, metodo, moneda, monto, tarjeta, cantidad_cuotas, precio_sin_impuestos, mp_operacion)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [
          id_venta,
          idCaja,
          metodoRegistro,
          monedaPago,
          monto,
          pago.tarjeta ?? null,
          pago.cantidad_cuotas != null ? Number(pago.cantidad_cuotas) : null,
          pago.precio_sin_impuestos != null ? Number(pago.precio_sin_impuestos) : null,
          mpOperacion
        ]
      );
      const idPago = pagoResult.insertId;

      await connection.execute(
        `
          INSERT INTO caja_movimientos
            (id_sucursal, id_caja_origen, id_caja_destino, id_venta, id_pago, tipo, categoria, metodo_pago, moneda, monto, descripcion, referencia, fecha)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [
          data.id_sucursal,
          null,
          idCaja,
          id_venta,
          idPago,
          'Ingreso',
          'Venta',
          metodoRegistro,
          monedaPago,
          monto,
          descripcionMovimiento,
          mpOperacion,
          formatDateForMySQL(fechaMovimiento)
        ]
      );

      await connection.execute(
        `
          INSERT INTO caja (id_caja_origen, id_caja_destino, id_sucursal, id_venta, tipo, descripcion, monto, fecha)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [
          idCaja,
          null,
          data.id_sucursal,
          id_venta,
          'Ingreso',
          descripcionMovimiento,
          monto,
          formatDateForMySQL(fechaMovimiento)
        ]
      );
    }

    if (Array.isArray(data.plan_canje) && data.plan_canje.length > 0) {
      const [sucursalRows] = await connection.execute(
        'SELECT direccion FROM sucursales WHERE id_sucursal = ?',
        [data.id_sucursal]
      );
      const ubicacionSucursal = sucursalRows[0]?.direccion || null;

      for (const equipoCanje of data.plan_canje) {
        const [equipoResult] = await connection.execute(
          `
            INSERT INTO equipos_iphone
              (modelo, color, almacenamiento, bateria, imei, estado, usado_sellado, detalles, fecha_ingreso, ubicacion, proveedor)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
          [
            equipoCanje.modelo,
            equipoCanje.color,
            equipoCanje.almacenamiento,
            equipoCanje.bateria ?? null,
            equipoCanje.imei || null,
            'Disponible',
            equipoCanje.usado_sellado || 'Usado',
            equipoCanje.detalles || null,
            new Date(),
            ubicacionSucursal,
            'Plan Canje'
          ]
        );

        const id_iphone_recibido = equipoResult.insertId;
        // Crear el item con la sucursal de la venta (requerido porque items.id_sucursal es NOT NULL)
        await ensureItem('iPhone', id_iphone_recibido, data.id_sucursal, connection);

        await connection.execute(
          `
            INSERT INTO plan_canje (id_venta, id_iphone_recibido, valor_tasado)
            VALUES (?, ?, ?)
          `,
          [id_venta, id_iphone_recibido, equipoCanje.valor_tasado ?? 0]
        );
      }
    }

    if (Array.isArray(data.descuentos) && data.descuentos.length > 0) {
      for (const desc of data.descuentos) {
        const montoDesc = Number(desc.monto);
        if (!Number.isFinite(montoDesc) || montoDesc <= 0) continue;
        await connection.execute(
          'INSERT INTO ventas_descuentos (id_venta, moneda, monto, comentario) VALUES (?, ?, ?, ?)',
          [id_venta, desc.moneda || 'ARS', montoDesc, desc.comentario || null]
        );
      }
    } else if (data.descuento != null && Number(data.descuento) > 0) {
      await connection.execute(
        'INSERT INTO ventas_descuentos (id_venta, moneda, monto, comentario) VALUES (?, ?, ?, ?)',
        [id_venta, 'ARS', Number(data.descuento), 'Descuento aplicado']
      );
    }

    await connection.execute(
      'UPDATE ventas SET estado_venta = ? WHERE id_venta = ?',
      ['confirmada', id_venta]
    );

    return id_venta;
  });

  return getVentaById(idVenta);
}

export async function updateVenta(id_venta, data) {
  const existente = await getVentaById(id_venta);
  if (!existente) {
    throw new Error('Venta no encontrada');
  }

  await transaction(async connection => {
    const set = [];
    const values = [];
    const allowed = ['id_sucursal', 'id_cliente', 'estado_venta', 'total', 'fecha', 'tipo', 'cotizacion'];

    for (const field of allowed) {
      if (!Object.prototype.hasOwnProperty.call(data, field)) continue;
      const raw = data[field];
      // id_sucursal es NOT NULL: no actualizar si viene null/undefined (mantener valor existente)
      if (field === 'id_sucursal' && (raw === undefined || raw === null)) continue;
      set.push(`${field} = ?`);
      values.push(toBind(raw));
    }

    if (Object.prototype.hasOwnProperty.call(data, 'plan_canje')) {
      set.push('plan_canje = ?');
      values.push(toBind(serializeJSON(data.plan_canje)));
    }

    if (set.length) {
      values.push(id_venta);
      await connection.execute(`UPDATE ventas SET ${set.join(', ')} WHERE id_venta = ?`, values);
    }

    if (Array.isArray(data.items)) {
      await connection.execute('DELETE FROM ventas_detalle WHERE id_venta = ?', [id_venta]);
      for (const item of data.items) {
        const idItem = item.id_item ?? item.id_producto ?? item.referencia ?? null;
        const idItemNum = idItem != null ? Number(idItem) : null;
        if (idItemNum == null || !Number.isInteger(idItemNum) || idItemNum < 1) {
          throw new Error('Cada ítem debe tener id_item válido (número entero mayor a 0). Revisá los ítems de la venta.');
        }
        const tipo = (item.tipo_item ?? item.tipo ?? 'Producto').toString().trim() || 'Producto';
        const precio = Number(item.precio_unitario ?? item.precio ?? 0) || 0;
        const bindVals = [
          id_venta,
          tipo,
          idItemNum,
          precio,
          Math.max(1, Number(item.cantidad) || 1),
          (item.moneda ?? 'ARS').toString().toUpperCase() || 'ARS'
        ];
        await connection.execute(
          `
            INSERT INTO ventas_detalle (id_venta, tipo, id_item, precio, cantidad, moneda)
            VALUES (?, ?, ?, ?, ?, ?)
          `,
          bindVals
        );
      }
    }

    if (Array.isArray(data.pagos)) {
      const idSucursalPagos = Number(data.id_sucursal ?? existente.id_sucursal);
      if (!Number.isFinite(idSucursalPagos) || idSucursalPagos < 1) {
        throw new Error('No se pudo determinar la sucursal para actualizar los pagos. La venta debe tener id_sucursal válido.');
      }
      const sasCaja = await findCajaSAS(connection, idSucursalPagos);
      // Orden respetando FKs: caja_movimientos referencia ventas_pago.id_pago → borrar hijos primero
      await connection.execute('DELETE FROM caja_movimientos WHERE id_venta = ?', [id_venta]);
      await connection.execute('DELETE FROM caja WHERE id_venta = ?', [id_venta]);
      await connection.execute('DELETE FROM ventas_pago WHERE id_venta = ?', [id_venta]);
      for (const pago of data.pagos) {
        const mpOperacion =
          (pago.mp_operacion ?? pago.numero_operacion_mp ?? pago.mp_operacion_mp ?? '').trim() || null;
        if (mpOperacion) {
          const [dupRows] = await connection.execute(
            'SELECT id_pago FROM ventas_pago WHERE mp_operacion = ? LIMIT 1 FOR UPDATE',
            [mpOperacion]
          );
          if (dupRows?.length) {
            throw new Error(`La operación de Mercado Pago ${mpOperacion} ya fue registrada`);
          }
        }

        const metodoPago = pago.metodo ?? pago.metodo_pago ?? '';
        // Resolver caja según reglas fijas (hardcode) y forzarla.
        const idCajaRegla = await resolveCajaIdPorRegla(
          connection,
          idSucursalPagos,
          metodoPago,
          pago.moneda ?? existente.moneda ?? 'ARS',
          Boolean(mpOperacion)
        );
        let idCaja = idCajaRegla ?? pago.id_caja ?? null;
        if (Boolean(mpOperacion) && !idCajaRegla) {
          throw new Error('No se encontró caja SAS/Tarjeta en la sucursal para registrar el pago MP');
        }
        // Priorizar la caja SAS real si existe.
        const requiereSAS =
          Boolean(mpOperacion) || String(metodoPago).toLowerCase() === 'tarjeta';
        if (requiereSAS && sasCaja) {
          idCaja = sasCaja.id_caja;
        }

        const metodoNormalizado = normalizeMetodoPago(pago.metodo, Boolean(mpOperacion));
        const monedaPago = (pago.moneda ?? existente.moneda ?? 'ARS').toUpperCase();
        const descripcionMovimiento = mpOperacion
          ? `Tarjeta – Mercado Pago – Operación ${mpOperacion}`
          : `${metodoNormalizado} ${monedaPago}`.trim();

        const [pagoResult] = await connection.execute(
          `
            INSERT INTO ventas_pago (id_venta, id_caja, metodo, moneda, monto, tarjeta, cantidad_cuotas, precio_sin_impuestos, mp_operacion)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
          [
            id_venta,
            toBind(idCaja),
            metodoNormalizado,
            monedaPago,
            Number(pago.monto) || 0,
            toBind(pago.tarjeta),
            toBind(pago.cantidad_cuotas),
            toBind(pago.precio_sin_impuestos),
            toBind(pago.mp_operacion)
          ]
        );

        const idPago = pagoResult.insertId;
        await connection.execute(
          `
            INSERT INTO caja_movimientos
              (id_sucursal, id_caja_origen, id_caja_destino, id_venta, id_pago, tipo, categoria, metodo_pago, moneda, monto, descripcion, referencia, fecha)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
          [
            idSucursalPagos,
            null,
            toBind(idCaja),
            id_venta,
            idPago,
            'Ingreso',
            'Venta',
            metodoNormalizado,
            monedaPago,
            Number(pago.monto) || 0,
            descripcionMovimiento,
            toBind(mpOperacion),
            new Date()
          ]
        );

        await connection.execute(
          `
            INSERT INTO caja (id_caja_origen, id_caja_destino, id_sucursal, id_venta, tipo, descripcion, monto, fecha)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `,
          [
            toBind(idCaja),
            null,
            idSucursalPagos,
            id_venta,
            'Ingreso',
            descripcionMovimiento,
            Number(pago.monto) || 0,
            new Date()
          ]
        );
      }
    }
  });

  return getVentaById(id_venta);
}

export async function updateVentaEstado(id_venta, estado, connection = null) {
  const executor = connection ?? getPool();
  await executor.execute('UPDATE ventas SET estado_venta = ? WHERE id_venta = ?', [estado, id_venta]);
  return getVentaById(id_venta);
}

export async function updateVentaPlanCanje(id_venta, plan_canje) {
  const executor = getPool();
  await executor.execute('UPDATE ventas SET plan_canje = ? WHERE id_venta = ?', [
    serializeJSON(plan_canje),
    id_venta
  ]);
  return getVentaById(id_venta);
}

export async function addVentaPago(id_venta, pago, connection = null) {
  const executor = connection ?? getPool();
  const [ventaRows] = await executor.execute(
    'SELECT id_sucursal, fecha FROM ventas WHERE id_venta = ? LIMIT 1',
    [id_venta]
  );
  if (!ventaRows?.length) {
    throw new Error('Venta no encontrada para registrar pago');
  }
  const idSucursal = ventaRows[0].id_sucursal;
  const fechaVenta = ventaRows[0].fecha ?? new Date();
  const metodoNormalizado = normalizeMetodoPago(pago.metodo, Boolean(pago.mp_operacion));
  const esNave = metodoNormalizado === 'Nave';
  const monedaPago = esNave ? 'ARS' : (pago.moneda ?? 'ARS').toUpperCase();
  const cuotasLabel = pago.cantidad_cuotas ? `${pago.cantidad_cuotas} cuotas` : '';
  const descripcionMovimiento = esNave
    ? `Tarjeta – POS Nave${cuotasLabel ? ` – ${cuotasLabel}` : ''}`
    : pago.mp_operacion
      ? `Tarjeta – Mercado Pago – Operación ${pago.mp_operacion}`
      : `${metodoNormalizado} ${monedaPago}`.trim();

  const fechaMovimiento = esNave ? addOneDay(fechaVenta) : fechaVenta;

  const [pagoResult] = await executor.execute(
    `
      INSERT INTO ventas_pago (id_venta, id_caja, metodo, moneda, monto, tarjeta, cantidad_cuotas, precio_sin_impuestos, mp_operacion)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      id_venta,
      pago.id_caja ?? null,
      metodoNormalizado,
      monedaPago,
      pago.monto ?? 0,
      pago.tarjeta ?? null,
      pago.cantidad_cuotas ?? null,
      pago.precio_sin_impuestos ?? null,
      pago.mp_operacion ?? null
    ]
  );
  const idPago = pagoResult.insertId;

  await executor.execute(
    `
      INSERT INTO caja_movimientos
        (id_sucursal, id_caja_origen, id_caja_destino, id_venta, id_pago, tipo, categoria, metodo_pago, moneda, monto, descripcion, referencia, fecha)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      idSucursal,
      null,
      pago.id_caja ?? null,
      id_venta,
      idPago,
      'Ingreso',
      'Venta',
      metodoNormalizado,
      monedaPago,
      pago.monto ?? 0,
      descripcionMovimiento,
      pago.mp_operacion ?? null,
      formatDateForMySQL(fechaMovimiento)
    ]
  );

  await executor.execute(
    `
      INSERT INTO caja (id_caja_origen, id_caja_destino, id_sucursal, id_venta, tipo, descripcion, monto, fecha)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      pago.id_caja ?? null,
      null,
      idSucursal,
      id_venta,
      'Ingreso',
      descripcionMovimiento,
      pago.monto ?? 0,
      formatDateForMySQL(fechaMovimiento)
    ]
  );
  return getVentaById(id_venta);
}

export async function addVentaDetalle(id_venta, detalle, connection = null) {
  const executor = connection ?? getPool();
  await executor.execute(
    `
      INSERT INTO ventas_detalle (id_venta, tipo, id_item, precio, cantidad, moneda)
      VALUES (?, ?, ?, ?, ?, ?)
    `,
    [
      id_venta,
      detalle.tipo,
      detalle.id_item,
      detalle.precio ?? 0,
      detalle.cantidad ?? 1,
      detalle.moneda ?? 'USD'
    ]
  );
  return getVentaById(id_venta);
}

export async function getEstadisticasEquipos({ id_sucursal, desde, hasta, tipos } = {}) {
  const tiposEquipo = Array.isArray(tipos) && tipos.length > 0
    ? tipos
    : ['iPhone', 'Multimarca'];

  const filters = ["v.estado_venta = 'confirmada'"];
  const params = [];

  const placeholders = tiposEquipo.map(() => '?').join(', ');
  filters.push(`vd.tipo IN (${placeholders})`);
  params.push(...tiposEquipo);

  if (id_sucursal) {
    filters.push('v.id_sucursal = ?');
    params.push(Number(id_sucursal));
  }
  if (desde) {
    filters.push('v.fecha >= ?');
    params.push(desde);
  }
  if (hasta) {
    filters.push('v.fecha <= ?');
    params.push(hasta);
  }

  const where = 'WHERE ' + filters.join(' AND ');

  const sql = `
    SELECT
      DATE(v.fecha) AS fecha_dia,
      SUM(COALESCE(vd.cantidad, 1)) AS cantidad,
      COALESCE(SUM(
        CASE WHEN vd.moneda = 'USD' THEN vd.precio * COALESCE(vd.cantidad, 1) * v.cotizacion
             ELSE vd.precio * COALESCE(vd.cantidad, 1)
        END
      ), 0) AS monto_ars,
      COALESCE(SUM(
        CASE WHEN vd.moneda = 'USD' THEN vd.precio * COALESCE(vd.cantidad, 1)
             ELSE CASE WHEN v.cotizacion > 0 THEN vd.precio * COALESCE(vd.cantidad, 1) / v.cotizacion ELSE 0 END
        END
      ), 0) AS monto_usd
    FROM ventas v
    INNER JOIN ventas_detalle vd ON vd.id_venta = v.id_venta
    ${where}
    GROUP BY DATE(v.fecha)
    ORDER BY fecha_dia ASC
  `;

  const rows = await query(sql, params);
  return Array.isArray(rows) ? rows : [];
}

export const getEstadisticasIphones = (opts = {}) =>
  getEstadisticasEquipos({ ...opts, tipos: ['iPhone'] });

export async function deleteVenta(id_venta) {
  return await transaction(async connection => {
    // Primero obtener los detalles de la venta para reincorporar el stock
    const [detalles] = await connection.execute(
      'SELECT tipo, id_item, cantidad FROM ventas_detalle WHERE id_venta = ?',
      [id_venta]
    );

    // Reincorporar el stock de cada item
    for (const detalle of detalles) {
      const tipo = detalle.tipo;
      const id_item = detalle.id_item;
      const cantidad = detalle.cantidad || 1;

      try {
        if (tipo === 'iPhone' || tipo === 'Multimarca') {
          const itemInfo = await findItemById(id_item, connection);
          const id_equipo = itemInfo?.id_equipo;
          if (!id_equipo) {
            console.warn(`No se encontró item ${id_item} para revertir estado de ${tipo}`);
            continue;
          }
          const tabla = tipo === 'iPhone' ? 'equipos_iphone' : 'equipos_multimarca';
          // Cambiar estado de "Vendido" a "Disponible"
          await connection.execute(
            `UPDATE ${tabla} SET estado = ? WHERE id_equipo = ? AND estado = ?`,
            ['Disponible', id_equipo, 'Vendido']
          );
          console.log(`Estado del ${tipo} ${id_equipo} actualizado a "Disponible"`);
        } else if (tipo === 'Producto') {
          // Incrementar el stock del producto
          await connection.execute(
            'UPDATE productos SET stock = stock + ? WHERE id_producto = ?',
            [cantidad, id_item]
          );
          console.log(`Stock del producto ${id_item} incrementado en ${cantidad}`);
        }
      } catch (error) {
        console.error(`Error al reincorporar stock para ${tipo} ${id_item}:`, error);
        // Continuar con los demás items aunque falle uno
      }
    }

    // Eliminar registros relacionados (caja_movimientos antes que ventas_pago por FK id_pago)
    await connection.execute('DELETE FROM ventas_detalle WHERE id_venta = ?', [id_venta]);
    await connection.execute('DELETE FROM caja_movimientos WHERE id_venta = ?', [id_venta]);
    await connection.execute('DELETE FROM caja WHERE id_venta = ?', [id_venta]);
    await connection.execute('DELETE FROM ventas_pago WHERE id_venta = ?', [id_venta]);
    
    // Eliminar garantías asociadas (si existen)
    await connection.execute('DELETE FROM garantias WHERE id_venta = ?', [id_venta]);
    
    // Eliminar registros de plan_canje (los equipos recibidos en canje ya están creados, no se eliminan)
    await connection.execute('DELETE FROM plan_canje WHERE id_venta = ?', [id_venta]);

    await connection.execute('DELETE FROM ventas_descuentos WHERE id_venta = ?', [id_venta]);
    
    // Finalmente eliminar la venta
    const [result] = await connection.execute('DELETE FROM ventas WHERE id_venta = ?', [id_venta]);
    return result.affectedRows;
  });
}


