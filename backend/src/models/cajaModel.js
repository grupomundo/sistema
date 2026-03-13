import { getPool, query, transaction } from '../db/index.js';

/** Movimientos y saldos se consideran solo a partir de esta fecha (no se eliminan los anteriores, solo se ignoran). */
const FECHA_INICIO_SISTEMA_CAJA = '2026-03-05 00:00:00';

const mapMovimiento = row => ({
  id_movimiento: row.id_movimiento,
  id_caja_origen: row.id_caja_origen,
  id_caja_destino: row.id_caja_destino,
  id_sucursal: row.id_sucursal,
  id_venta: row.id_venta,
  id_pago: row.id_pago ?? null,
  id_usuario: row.id_usuario ?? null,
  tipo: row.tipo,
  categoria: row.categoria ?? null,
  metodo_pago: row.metodo_pago ?? null,
  moneda: row.moneda ?? null,
  descripcion: row.descripcion,
  referencia: row.referencia ?? null,
  monto: row.monto !== null ? Number(row.monto) : null,
  fecha: row.fecha,
  caja_origen_nombre: row.caja_origen_nombre ?? null,
  caja_destino_nombre: row.caja_destino_nombre ?? null,
  usuario_nombre: row.usuario_nombre ?? null
});

const normDesde = v => (typeof v === 'string' && v.length === 10 ? `${v} 00:00:00` : v);
const normHasta = v => (typeof v === 'string' && v.length === 10 ? `${v} 23:59:59` : v);

const buildFilters = (
  { id_sucursal, id_caja, tipo, metodo_pago, usuario, desde, hasta, texto } = {},
  { includeCajaNombres = false, soloDesdeSistemaCaja = true } = {}
) => {
  const filters = [];
  const params = [];
  if (soloDesdeSistemaCaja) {
    filters.push('cm.fecha >= ?');
    params.push(FECHA_INICIO_SISTEMA_CAJA);
  }
  if (id_sucursal) {
    filters.push('cm.id_sucursal = ?');
    params.push(id_sucursal);
  }
  if (id_caja) {
    filters.push('(cm.id_caja_origen = ? OR cm.id_caja_destino = ?)');
    params.push(id_caja, id_caja);
  }
  if (tipo) {
    filters.push('cm.tipo = ?');
    params.push(tipo);
  }
  if (metodo_pago) {
    filters.push('cm.metodo_pago = ?');
    params.push(metodo_pago);
  }
  if (usuario) {
    filters.push('cm.id_usuario = ?');
    params.push(usuario);
  }
  if (desde) {
    filters.push('cm.fecha >= ?');
    params.push(normDesde(desde));
  }
  if (hasta) {
    filters.push('cm.fecha <= ?');
    params.push(normHasta(hasta));
  }
  const textoNormalizado = typeof texto === 'string' ? texto.trim() : '';
  if (textoNormalizado) {
    const term = `%${textoNormalizado}%`;
    const numeric = Number(texto);
    const textFilters = [
      'cm.descripcion LIKE ?',
      'cm.referencia LIKE ?',
      'cm.metodo_pago LIKE ?',
      'cm.categoria LIKE ?'
    ];
    const textParams = [term, term, term, term];
    if (includeCajaNombres) {
      textFilters.push('co.nombre LIKE ?');
      textFilters.push('cd.nombre LIKE ?');
      textParams.push(term, term);
    }
    if (Number.isFinite(numeric)) {
      textFilters.push('cm.id_movimiento = ?');
      textFilters.push('cm.id_venta = ?');
      textFilters.push('cm.id_pago = ?');
      textParams.push(numeric, numeric, numeric);
    }
    filters.push(`(${textFilters.join(' OR ')})`);
    params.push(...textParams);
  }
  const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
  return { whereClause, params };
};

export async function registrarMovimiento(data, connection = null, options = {}) {
  const executor = connection ?? getPool();
  const [result] = await executor.execute(
    `
      INSERT INTO caja_movimientos
        (id_sucursal, id_caja_origen, id_caja_destino, id_venta, id_pago, id_usuario, tipo, categoria, metodo_pago, moneda, monto, descripcion, referencia, fecha)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      data.id_sucursal,
      data.id_caja_origen ?? null,
      data.id_caja_destino ?? null,
      data.id_venta ?? null,
      data.id_pago ?? null,
      data.id_usuario ?? null,
      data.tipo,
      data.categoria ?? null,
      data.metodo_pago ?? null,
      data.moneda ?? null,
      data.monto ?? 0,
      data.descripcion ?? null,
      data.referencia ?? null,
      data.fecha ?? new Date()
    ]
  );

  if (options.legacy !== false && ['Ingreso', 'Egreso'].includes(data.tipo)) {
    await executor.execute(
      `
        INSERT INTO caja (id_caja_origen, id_caja_destino, id_sucursal, id_venta, tipo, descripcion, monto, fecha)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        data.id_caja_origen ?? null,
        data.id_caja_destino ?? null,
        data.id_sucursal,
        data.id_venta ?? null,
        data.tipo === 'Transferencia' ? 'Ingreso' : data.tipo,
        data.descripcion ?? null,
        data.monto ?? 0,
        data.fecha ?? new Date()
      ]
    );
  }

  return result.insertId;
}

export async function listarMovimientos(
  { id_sucursal, id_caja, tipo, metodo_pago, usuario, desde, hasta, texto } = {},
  { limit = 50, offset = 0 } = {}
) {
  const { whereClause, params } = buildFilters(
    {
      id_sucursal,
      id_caja,
      tipo,
      metodo_pago,
      usuario,
      desde,
      hasta,
      texto
    },
    { includeCajaNombres: true }
  );

  const safeLimit = Math.max(0, Math.min(Number(limit) || 50, 500));
  const safeOffset = Math.max(0, Math.floor(Number(offset) || 0));

  const rows = await query(
    `
      SELECT
        cm.*,
        co.nombre AS caja_origen_nombre,
        cd.nombre AS caja_destino_nombre,
        u.nombre AS usuario_nombre
      FROM caja_movimientos cm
      LEFT JOIN cajas_sucursal co ON co.id_caja = cm.id_caja_origen
      LEFT JOIN cajas_sucursal cd ON cd.id_caja = cm.id_caja_destino
      LEFT JOIN usuarios u ON u.id_usuario = cm.id_usuario
      ${whereClause}
      ORDER BY cm.fecha DESC, cm.id_movimiento DESC
      LIMIT ${safeLimit} OFFSET ${safeOffset}
    `,
    params
  );

  const countRows = await query(
    `
      SELECT COUNT(*) AS total
      FROM caja_movimientos cm
      LEFT JOIN cajas_sucursal co ON co.id_caja = cm.id_caja_origen
      LEFT JOIN cajas_sucursal cd ON cd.id_caja = cm.id_caja_destino
      ${whereClause}
    `,
    params
  );

  return { rows: rows.map(mapMovimiento), total: countRows[0]?.total ?? 0 };
}

export async function calcularSaldoCaja(id_caja) {
  const rows = await query(
    `
      SELECT
        (SELECT COALESCE(SUM(monto),0)
          FROM caja_movimientos
          WHERE tipo IN ('Ingreso', 'Transferencia') AND id_caja_destino = ? AND fecha >= ?) -
        (SELECT COALESCE(SUM(monto),0)
          FROM caja_movimientos
          WHERE tipo IN ('Egreso', 'Transferencia') AND id_caja_origen = ? AND fecha >= ?) AS saldo
    `,
    [id_caja, FECHA_INICIO_SISTEMA_CAJA, id_caja, FECHA_INICIO_SISTEMA_CAJA]
  );
  return rows[0]?.saldo ?? 0;
}

export async function obtenerResumenMovimientos({ id_sucursal, id_caja, desde, hasta } = {}) {
  const { whereClause, params } = buildFilters({ id_sucursal, id_caja, desde, hasta });

  if (id_caja) {
    const rows = await query(
      `
        SELECT
          COALESCE(SUM(CASE
            WHEN cm.tipo = 'Ingreso' AND cm.id_caja_destino = ? THEN cm.monto
            WHEN cm.tipo = 'Transferencia' AND cm.id_caja_destino = ? THEN cm.monto
            ELSE 0 END), 0) AS ingresos,
          COALESCE(SUM(CASE
            WHEN cm.tipo = 'Egreso' AND cm.id_caja_origen = ? THEN cm.monto
            WHEN cm.tipo = 'Transferencia' AND cm.id_caja_origen = ? THEN cm.monto
            ELSE 0 END), 0) AS egresos,
          COALESCE(SUM(CASE
            WHEN cm.tipo = 'Transferencia' AND (cm.id_caja_origen = ? OR cm.id_caja_destino = ?)
            THEN cm.monto ELSE 0 END), 0) AS transferencias,
          COUNT(*) AS movimientos
        FROM caja_movimientos cm
        ${whereClause}
      `,
      [id_caja, id_caja, id_caja, id_caja, id_caja, id_caja, ...params]
    );
    return rows[0] ?? { ingresos: 0, egresos: 0, transferencias: 0, movimientos: 0 };
  }

  const rows = await query(
    `
      SELECT
        COALESCE(SUM(CASE
          WHEN cm.tipo = 'Ingreso' THEN cm.monto
          WHEN cm.tipo = 'Transferencia' AND cm.id_caja_destino IS NOT NULL THEN cm.monto
          ELSE 0 END), 0) AS ingresos,
        COALESCE(SUM(CASE
          WHEN cm.tipo = 'Egreso' THEN cm.monto
          WHEN cm.tipo = 'Transferencia' AND cm.id_caja_origen IS NOT NULL THEN cm.monto
          ELSE 0 END), 0) AS egresos,
        COALESCE(SUM(CASE WHEN cm.tipo = 'Transferencia' THEN cm.monto ELSE 0 END), 0) AS transferencias,
        COUNT(*) AS movimientos
      FROM caja_movimientos cm
      ${whereClause}
    `,
    params
  );
  return rows[0] ?? { ingresos: 0, egresos: 0, transferencias: 0, movimientos: 0 };
}

export async function obtenerSeriesDiarias({ id_sucursal, id_caja, desde, hasta } = {}) {
  const { whereClause, params } = buildFilters({ id_sucursal, id_caja, desde, hasta });

  if (id_caja) {
    return query(
      `
        SELECT
          DATE(cm.fecha) AS fecha,
          COALESCE(SUM(CASE
            WHEN cm.tipo = 'Ingreso' AND cm.id_caja_destino = ? THEN cm.monto
            WHEN cm.tipo = 'Transferencia' AND cm.id_caja_destino = ? THEN cm.monto
            ELSE 0 END), 0) AS ingresos,
          COALESCE(SUM(CASE
            WHEN cm.tipo = 'Egreso' AND cm.id_caja_origen = ? THEN cm.monto
            WHEN cm.tipo = 'Transferencia' AND cm.id_caja_origen = ? THEN cm.monto
            ELSE 0 END), 0) AS egresos
        FROM caja_movimientos cm
        ${whereClause}
        GROUP BY DATE(cm.fecha)
        ORDER BY DATE(cm.fecha)
      `,
      [id_caja, id_caja, id_caja, id_caja, ...params]
    );
  }

  return query(
    `
      SELECT
        DATE(cm.fecha) AS fecha,
        COALESCE(SUM(CASE
          WHEN cm.tipo = 'Ingreso' THEN cm.monto
          WHEN cm.tipo = 'Transferencia' AND cm.id_caja_destino IS NOT NULL THEN cm.monto
          ELSE 0 END), 0) AS ingresos,
        COALESCE(SUM(CASE
          WHEN cm.tipo = 'Egreso' THEN cm.monto
          WHEN cm.tipo = 'Transferencia' AND cm.id_caja_origen IS NOT NULL THEN cm.monto
          ELSE 0 END), 0) AS egresos
      FROM caja_movimientos cm
      ${whereClause}
      GROUP BY DATE(cm.fecha)
      ORDER BY DATE(cm.fecha)
    `,
    params
  );
}

export async function obtenerPorMetodo({ id_sucursal, id_caja, desde, hasta } = {}) {
  const { whereClause, params } = buildFilters({ id_sucursal, id_caja, desde, hasta });

  if (id_caja) {
    return query(
      `
        SELECT
          COALESCE(cm.metodo_pago, 'Sin método') AS metodo_pago,
          COALESCE(SUM(CASE
            WHEN cm.tipo = 'Ingreso' AND cm.id_caja_destino = ? THEN cm.monto
            WHEN cm.tipo = 'Transferencia' AND cm.id_caja_destino = ? THEN cm.monto
            ELSE 0 END), 0) AS ingresos,
          COALESCE(SUM(CASE
            WHEN cm.tipo = 'Egreso' AND cm.id_caja_origen = ? THEN cm.monto
            WHEN cm.tipo = 'Transferencia' AND cm.id_caja_origen = ? THEN cm.monto
            ELSE 0 END), 0) AS egresos,
          COUNT(*) AS cantidad
        FROM caja_movimientos cm
        ${whereClause}
        GROUP BY cm.metodo_pago
        ORDER BY ingresos + egresos DESC
      `,
      [id_caja, id_caja, id_caja, id_caja, ...params]
    );
  }

  return query(
    `
      SELECT
        COALESCE(cm.metodo_pago, 'Sin método') AS metodo_pago,
        COALESCE(SUM(CASE
          WHEN cm.tipo = 'Ingreso' THEN cm.monto
          WHEN cm.tipo = 'Transferencia' AND cm.id_caja_destino IS NOT NULL THEN cm.monto
          ELSE 0 END), 0) AS ingresos,
        COALESCE(SUM(CASE
          WHEN cm.tipo = 'Egreso' THEN cm.monto
          WHEN cm.tipo = 'Transferencia' AND cm.id_caja_origen IS NOT NULL THEN cm.monto
          ELSE 0 END), 0) AS egresos,
        COUNT(*) AS cantidad
      FROM caja_movimientos cm
      ${whereClause}
      GROUP BY cm.metodo_pago
      ORDER BY ingresos + egresos DESC
    `,
    params
  );
}

export async function obtenerPorCaja({ id_sucursal, desde, hasta } = {}) {
  const filters = ['cm.fecha >= ?'];
  const params = [FECHA_INICIO_SISTEMA_CAJA];
  if (desde) {
    filters.push('cm.fecha >= ?');
    params.push(normDesde(desde));
  }
  if (hasta) {
    filters.push('cm.fecha <= ?');
    params.push(normHasta(hasta));
  }
  const movFilters = `AND ${filters.join(' AND ')}`;

  return query(
    `
      SELECT
        cs.id_caja,
        cs.nombre,
        cs.moneda,
        COALESCE(SUM(CASE
          WHEN cm.tipo IN ('Ingreso', 'Transferencia') AND cm.id_caja_destino = cs.id_caja THEN cm.monto
          ELSE 0 END), 0) AS ingresos,
        COALESCE(SUM(CASE
          WHEN cm.tipo IN ('Egreso', 'Transferencia') AND cm.id_caja_origen = cs.id_caja THEN cm.monto
          ELSE 0 END), 0) AS egresos
      FROM cajas_sucursal cs
      LEFT JOIN caja_movimientos cm
        ON cm.id_sucursal = cs.id_sucursal
        AND (cm.id_caja_origen = cs.id_caja OR cm.id_caja_destino = cs.id_caja)
        ${movFilters}
      WHERE cs.id_sucursal = ?
      GROUP BY cs.id_caja, cs.nombre, cs.moneda
      ORDER BY cs.id_caja
    `,
    [...params, id_sucursal]
  );
}

export async function abrirCaja({
  id_caja,
  id_sucursal,
  id_usuario,
  saldo_inicial = null,
  fecha_apertura = new Date(),
  observaciones = null,
  moneda = null
} = {}) {
  return transaction(async connection => {
    const [cajaRows] = await connection.execute(
      'SELECT estado, id_sucursal, moneda FROM cajas_sucursal WHERE id_caja = ? FOR UPDATE',
      [id_caja]
    );
    if (!cajaRows?.length) {
      throw new Error('Caja no encontrada');
    }
    if (cajaRows[0].estado === 'abierta') {
      throw new Error('La caja ya está abierta');
    }
    if (Number(cajaRows[0].id_sucursal) !== Number(id_sucursal)) {
      throw new Error('La caja no pertenece a la sucursal');
    }

    const saldoCalculado = await calcularSaldoCaja(id_caja);
    const saldoInicialNum = saldo_inicial != null && saldo_inicial !== '' ? Number(saldo_inicial) : Number(saldoCalculado);
    const monedaCaja = moneda ?? cajaRows[0].moneda ?? 'ARS';

    await connection.execute(
      `
        UPDATE cajas_sucursal
        SET estado = 'abierta',
            saldo_inicial = ?,
            fecha_apertura = ?,
            fecha_cierre = NULL,
            usuario_apertura = ?,
            usuario_cierre = NULL
        WHERE id_caja = ?
      `,
      [saldoInicialNum, fecha_apertura, id_usuario ?? null, id_caja]
    );

    const [cierreResult] = await connection.execute(
      `
        INSERT INTO caja_cierres
          (id_caja, id_sucursal, fecha_apertura, saldo_inicial, estado, observaciones, usuario_apertura)
        VALUES (?, ?, ?, ?, 'abierta', ?, ?)
      `,
      [id_caja, id_sucursal, fecha_apertura, saldoInicialNum, observaciones, id_usuario ?? null]
    );

    const diferencia = saldoInicialNum - Number(saldoCalculado);
    if (Math.abs(diferencia) > 0.009) {
      await registrarMovimiento(
        {
          id_sucursal,
          id_caja_destino: diferencia > 0 ? id_caja : null,
          id_caja_origen: diferencia < 0 ? id_caja : null,
          tipo: diferencia > 0 ? 'Ingreso' : 'Egreso',
          categoria: 'Ajuste de caja',
          metodo_pago: 'Ajuste de caja',
          moneda: monedaCaja,
          monto: Math.abs(diferencia),
          descripcion: `Ajuste de caja por apertura (diferencia: ${diferencia > 0 ? '+' : ''}${diferencia.toFixed(2)})`,
          fecha: fecha_apertura,
          id_usuario
        },
        connection,
        { legacy: false }
      );
    }

    return { id_cierre: cierreResult.insertId, saldo_calculado: Number(saldoCalculado), saldo_inicial: saldoInicialNum, diferencia };
  });
}

export async function cerrarCaja({
  id_caja,
  id_sucursal,
  id_usuario,
  saldo_final = null,
  fecha_cierre = new Date(),
  observaciones = null,
  moneda = 'ARS'
} = {}) {
  return transaction(async connection => {
    const [cajaRows] = await connection.execute(
      'SELECT estado, id_sucursal FROM cajas_sucursal WHERE id_caja = ? FOR UPDATE',
      [id_caja]
    );
    if (!cajaRows?.length) {
      throw new Error('Caja no encontrada');
    }
    if (cajaRows[0].estado !== 'abierta') {
      throw new Error('La caja no está abierta');
    }
    if (Number(cajaRows[0].id_sucursal) !== Number(id_sucursal)) {
      throw new Error('La caja no pertenece a la sucursal');
    }

    const saldoEsperado = await calcularSaldoCaja(id_caja);
    const saldoFinalNum = saldo_final != null && saldo_final !== '' ? Number(saldo_final) : Number(saldoEsperado);
    const diferencia = saldoFinalNum - Number(saldoEsperado);

    await connection.execute(
      `
        UPDATE cajas_sucursal
        SET estado = 'cerrada',
            fecha_cierre = ?,
            usuario_cierre = ?
        WHERE id_caja = ?
      `,
      [fecha_cierre, id_usuario ?? null, id_caja]
    );

    await connection.execute(
      `
        UPDATE caja_cierres
        SET fecha_cierre = ?, saldo_esperado = ?, saldo_final = ?, diferencia = ?, estado = 'cerrada', observaciones = ?, usuario_cierre = ?
        WHERE id_caja = ? AND estado = 'abierta'
        ORDER BY id_cierre DESC
        LIMIT 1
      `,
      [fecha_cierre, saldoEsperado, saldoFinalNum, diferencia, observaciones, id_usuario ?? null, id_caja]
    );

    if (Math.abs(diferencia) > 0.009) {
      await registrarMovimiento(
        {
          id_sucursal,
          id_caja_destino: diferencia > 0 ? id_caja : null,
          id_caja_origen: diferencia < 0 ? id_caja : null,
          tipo: diferencia > 0 ? 'Ingreso' : 'Egreso',
          categoria: 'Ajuste de caja',
          metodo_pago: 'Ajuste de caja',
          moneda,
          monto: Math.abs(diferencia),
          descripcion: `Ajuste de caja por cierre (diferencia: ${diferencia > 0 ? '+' : ''}${diferencia.toFixed(2)})`,
          fecha: fecha_cierre,
          id_usuario
        },
        connection,
        { legacy: false }
      );
    }

    return { saldo_esperado: saldoEsperado, saldo_final: saldoFinalNum, diferencia };
  });
}

export async function registrarTransferencia({
  id_sucursal,
  id_caja_origen,
  id_caja_destino,
  monto,
  moneda = 'ARS',
  descripcion = null,
  fecha = new Date(),
  id_usuario = null
} = {}) {
  return transaction(async connection => {
    const [cajas] = await connection.execute(
      `
        SELECT id_caja, id_sucursal
        FROM cajas_sucursal
        WHERE id_caja IN (?, ?)
        FOR UPDATE
      `,
      [id_caja_origen, id_caja_destino]
    );
    if (cajas.length !== 2) {
      throw new Error('Cajas inválidas para la transferencia');
    }
    if (cajas.some((caja) => Number(caja.id_sucursal) !== Number(id_sucursal))) {
      throw new Error('Las cajas no pertenecen a la sucursal');
    }

    const [transferResult] = await connection.execute(
      `
        INSERT INTO caja_transferencias
          (id_sucursal, id_caja_origen, id_caja_destino, monto, moneda, descripcion, fecha, id_usuario)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [id_sucursal, id_caja_origen, id_caja_destino, monto, moneda, descripcion, fecha, id_usuario]
    );

    await registrarMovimiento(
      {
        id_sucursal,
        id_caja_origen,
        id_caja_destino,
        tipo: 'Transferencia',
        categoria: 'Transferencia',
        metodo_pago: 'Transferencia',
        moneda,
        monto,
        descripcion: descripcion ?? 'Transferencia entre cajas',
        fecha,
        id_usuario
      },
      connection,
      { legacy: false }
    );

    return transferResult.insertId;
  });
}

export async function listarCierres({ id_sucursal, id_caja, desde, hasta, limit = 20, offset = 0 } = {}) {
  const filters = ['cc.fecha_apertura >= ?'];
  const params = [FECHA_INICIO_SISTEMA_CAJA];
  if (id_sucursal) { filters.push('cc.id_sucursal = ?'); params.push(id_sucursal); }
  if (id_caja) { filters.push('cc.id_caja = ?'); params.push(id_caja); }
  if (desde) { filters.push('cc.fecha_apertura >= ?'); params.push(normDesde(desde)); }
  if (hasta) { filters.push('(cc.fecha_cierre <= ? OR cc.fecha_apertura <= ?)'); params.push(normHasta(hasta), normHasta(hasta)); }
  const whereClause = `WHERE ${filters.join(' AND ')}`;

  const safeLimit = Math.max(0, Math.min(Number(limit) || 20, 100));
  const safeOffset = Math.max(0, Math.floor(Number(offset) || 0));

  const rows = await query(
    `
      SELECT
        cc.id_cierre,
        cc.id_caja,
        cc.id_sucursal,
        cc.fecha_apertura,
        cc.fecha_cierre,
        cc.saldo_inicial,
        cc.saldo_esperado,
        cc.saldo_final,
        cc.diferencia,
        cc.estado,
        cc.observaciones,
        cc.usuario_apertura,
        cc.usuario_cierre,
        cs.nombre AS caja_nombre,
        cs.moneda AS caja_moneda,
        ua.nombre AS usuario_apertura_nombre,
        uc.nombre AS usuario_cierre_nombre
      FROM caja_cierres cc
      LEFT JOIN cajas_sucursal cs ON cs.id_caja = cc.id_caja
      LEFT JOIN usuarios ua ON ua.id_usuario = cc.usuario_apertura
      LEFT JOIN usuarios uc ON uc.id_usuario = cc.usuario_cierre
      ${whereClause}
      ORDER BY cc.fecha_apertura DESC, cc.id_cierre DESC
      LIMIT ${safeLimit} OFFSET ${safeOffset}
    `,
    params
  );

  const countRows = await query(
    `SELECT COUNT(*) AS total FROM caja_cierres cc ${whereClause}`,
    params
  );

  return {
    rows: rows.map(r => ({
      id_cierre: r.id_cierre,
      id_caja: r.id_caja,
      id_sucursal: r.id_sucursal,
      fecha_apertura: r.fecha_apertura,
      fecha_cierre: r.fecha_cierre,
      saldo_inicial: r.saldo_inicial !== null ? Number(r.saldo_inicial) : null,
      saldo_esperado: r.saldo_esperado !== null ? Number(r.saldo_esperado) : null,
      saldo_final: r.saldo_final !== null ? Number(r.saldo_final) : null,
      diferencia: r.diferencia !== null ? Number(r.diferencia) : null,
      estado: r.estado,
      observaciones: r.observaciones,
      caja_nombre: r.caja_nombre,
      caja_moneda: r.caja_moneda,
      usuario_apertura_nombre: r.usuario_apertura_nombre,
      usuario_cierre_nombre: r.usuario_cierre_nombre
    })),
    total: countRows[0]?.total ?? 0
  };
}

export async function registrarAjuste({
  id_sucursal,
  id_caja,
  tipo,
  monto,
  moneda = 'ARS',
  categoria = 'Ajuste',
  concepto = null,
  descripcion = null,
  fecha = new Date(),
  id_usuario = null
} = {}) {
  const isIngreso = tipo === 'Ingreso';
  const metodoPago = concepto || categoria;
  return registrarMovimiento(
    {
      id_sucursal,
      id_caja_destino: isIngreso ? id_caja : null,
      id_caja_origen: isIngreso ? null : id_caja,
      tipo,
      categoria,
      metodo_pago: metodoPago,
      moneda,
      monto,
      descripcion: descripcion ?? `${metodoPago} de caja`,
      fecha,
      id_usuario
    },
    null,
    { legacy: false }
  );
}

/** Obtiene un movimiento por ID (sin filtro de fecha sistema). */
export async function obtenerMovimientoPorId(id_movimiento) {
  const rows = await query(
    `
      SELECT cm.*, co.nombre AS caja_origen_nombre, cd.nombre AS caja_destino_nombre, u.nombre AS usuario_nombre
      FROM caja_movimientos cm
      LEFT JOIN cajas_sucursal co ON co.id_caja = cm.id_caja_origen
      LEFT JOIN cajas_sucursal cd ON cd.id_caja = cm.id_caja_destino
      LEFT JOIN usuarios u ON u.id_usuario = cm.id_usuario
      WHERE cm.id_movimiento = ?
    `,
    [id_movimiento]
  );
  return rows[0] ? mapMovimiento(rows[0]) : null;
}

/** Actualiza un movimiento. Para movimientos con id_venta solo se permiten descripcion, monto, fecha, categoria, metodo_pago. */
export async function actualizarMovimiento(id_movimiento, data, id_sucursal = null) {
  const mov = await obtenerMovimientoPorId(id_movimiento);
  if (!mov) return null;
  if (id_sucursal != null && Number(mov.id_sucursal) !== Number(id_sucursal)) {
    throw new Error('El movimiento no pertenece a la sucursal');
  }
  const allowed = ['descripcion', 'monto', 'fecha', 'categoria', 'metodo_pago'];
  if (mov.id_venta == null) {
    allowed.push('tipo', 'id_caja_origen', 'id_caja_destino', 'moneda');
  }
  const set = [];
  const params = [];
  for (const field of allowed) {
    if (Object.prototype.hasOwnProperty.call(data, field)) {
      set.push(`${field} = ?`);
      params.push(data[field]);
    }
  }
  if (!set.length) return mov;
  params.push(id_movimiento);
  await query(
    `UPDATE caja_movimientos SET ${set.join(', ')} WHERE id_movimiento = ?`,
    params
  );
  return obtenerMovimientoPorId(id_movimiento);
}

/** Elimina un movimiento. No se permite eliminar movimientos vinculados a una venta (id_venta). */
export async function eliminarMovimiento(id_movimiento, id_sucursal = null) {
  const mov = await obtenerMovimientoPorId(id_movimiento);
  if (!mov) return false;
  if (mov.id_venta != null) {
    throw new Error('No se puede eliminar un movimiento vinculado a una venta');
  }
  if (id_sucursal != null && Number(mov.id_sucursal) !== Number(id_sucursal)) {
    throw new Error('El movimiento no pertenece a la sucursal');
  }
  const [result] = await query('DELETE FROM caja_movimientos WHERE id_movimiento = ?', [id_movimiento]);
  return result.affectedRows > 0;
}

