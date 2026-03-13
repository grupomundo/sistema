import { getPool, query } from '../db/index.js';

export const REFERENCIA_TIPOS = {
  IPHONE_SELLADO: 'iphone_sellado',
  IPHONE_USADO: 'iphone_usado',
  MULTIMARCA: 'multimarca'
};

const numberOrNull = value => (value === null || value === undefined ? null : Number(value));

const withSucursal = value => (value === null || value === undefined ? null : Number(value));

const mapSelladoRow = row => ({
  id: row.id,
  id_sucursal: withSucursal(row.id_sucursal),
  modelo: row.modelo ?? '',
  almacenamiento: row.almacenamiento ?? '',
  precioUSD: numberOrNull(row.precio_usd),
  oferta_tarjeta: numberOrNull(row.oferta_tarjeta)
});

const mapUsadoRow = row => ({
  id: row.id,
  id_sucursal: withSucursal(row.id_sucursal),
  modelo: row.modelo ?? '',
  almacenamiento: row.almacenamiento ?? '',
  bateria: row.bateria ?? '',
  precioUSD: numberOrNull(row.precio_usd),
  oferta_tarjeta: numberOrNull(row.oferta_tarjeta)
});

const mapMultimarcaRow = row => ({
  id: row.id,
  id_sucursal: withSucursal(row.id_sucursal),
  marca: row.marca ?? '',
  modelo: row.modelo ?? '',
  almacenamiento: row.almacenamiento ?? '',
  ram: row.ram ?? '',
  precioARS: numberOrNull(row.precio_ars),
  oferta_tarjeta: numberOrNull(row.oferta_tarjeta)
});

const SELLADOS_SELECT = `
  SELECT id, id_sucursal, modelo, almacenamiento, precioUSD AS precio_usd, oferta_tarjeta
  FROM presupuestos_iphone_sellados
  WHERE id_sucursal = ?
  ORDER BY modelo ASC, almacenamiento ASC
`;

const USADOS_SELECT = `
  SELECT id, id_sucursal, modelo, almacenamiento, bateria, precioUSD AS precio_usd, oferta_tarjeta
  FROM presupuestos_iphone_usados
  WHERE id_sucursal = ?
  ORDER BY modelo ASC, almacenamiento ASC
`;

const MULTIMARCA_SELECT = `
  SELECT id, id_sucursal, marca, modelo, almacenamiento, ram, precioARS AS precio_ars, oferta_tarjeta
  FROM presupuestos_multimarca
  WHERE id_sucursal = ?
  ORDER BY marca ASC, modelo ASC
`;

export async function listIphoneSellados(sucursalId) {
  const rows = await query(SELLADOS_SELECT, [sucursalId]);
  return rows.map(mapSelladoRow);
}

export async function listIphoneUsados(sucursalId) {
  const rows = await query(USADOS_SELECT, [sucursalId]);
  return rows.map(mapUsadoRow);
}

export async function listPresupuestosMultimarca(sucursalId) {
  const rows = await query(MULTIMARCA_SELECT, [sucursalId]);
  return rows.map(mapMultimarcaRow);
}

export async function listPresupuestos(sucursalId) {
  const [iphone_sellados, iphone_usados, multimarca] = await Promise.all([
    listIphoneSellados(sucursalId),
    listIphoneUsados(sucursalId),
    listPresupuestosMultimarca(sucursalId)
  ]);
  return { iphone_sellados, iphone_usados, multimarca };
}

async function getSelladoById(id) {
  const rows = await query(
    `
      SELECT id, id_sucursal, modelo, almacenamiento, precioUSD AS precio_usd, oferta_tarjeta
      FROM presupuestos_iphone_sellados
      WHERE id = ?
      LIMIT 1
    `,
    [id]
  );
  return rows[0] ? mapSelladoRow(rows[0]) : null;
}

async function getUsadoById(id) {
  const rows = await query(
    `
      SELECT id, id_sucursal, modelo, almacenamiento, bateria, precioUSD AS precio_usd, oferta_tarjeta
      FROM presupuestos_iphone_usados
      WHERE id = ?
      LIMIT 1
    `,
    [id]
  );
  return rows[0] ? mapUsadoRow(rows[0]) : null;
}

async function getMultimarcaById(id) {
  const rows = await query(
    `
      SELECT id, id_sucursal, marca, modelo, almacenamiento, ram, precioARS AS precio_ars, oferta_tarjeta
      FROM presupuestos_multimarca
      WHERE id = ?
      LIMIT 1
    `,
    [id]
  );
  return rows[0] ? mapMultimarcaRow(rows[0]) : null;
}

export async function createPrecioIphoneSellado({ modelo, almacenamiento, precioUSD, oferta_tarjeta, id_sucursal }) {
  const executor = getPool();
  const [result] = await executor.execute(
    `
      INSERT INTO presupuestos_iphone_sellados (modelo, almacenamiento, precioUSD, oferta_tarjeta, id_sucursal)
      VALUES (?, ?, ?, ?, ?)
    `,
    [modelo, almacenamiento, precioUSD ?? null, oferta_tarjeta ?? null, id_sucursal]
  );
  return getSelladoById(result.insertId);
}

export async function createPrecioIphoneUsado({
  modelo,
  almacenamiento,
  bateria,
  precioUSD,
  oferta_tarjeta,
  id_sucursal
}) {
  const executor = getPool();
  const [result] = await executor.execute(
    `
      INSERT INTO presupuestos_iphone_usados (modelo, almacenamiento, bateria, precioUSD, oferta_tarjeta, id_sucursal)
      VALUES (?, ?, ?, ?, ?, ?)
    `,
    [modelo, almacenamiento, bateria ?? null, precioUSD ?? null, oferta_tarjeta ?? null, id_sucursal]
  );
  return getUsadoById(result.insertId);
}

export async function createPrecioMultimarca({
  marca,
  modelo,
  almacenamiento,
  ram,
  precioARS,
  oferta_tarjeta,
  id_sucursal
}) {
  const executor = getPool();
  const [result] = await executor.execute(
    `
      INSERT INTO presupuestos_multimarca (marca, modelo, almacenamiento, ram, precioARS, oferta_tarjeta, id_sucursal)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `,
    [marca, modelo, almacenamiento ?? null, ram ?? null, precioARS ?? null, oferta_tarjeta ?? null, id_sucursal]
  );
  return getMultimarcaById(result.insertId);
}

export async function updatePrecioIphoneSellado(id, { modelo, almacenamiento, precioUSD, oferta_tarjeta }, id_sucursal) {
  const executor = getPool();
  const [result] = await executor.execute(
    `
      UPDATE presupuestos_iphone_sellados
      SET modelo = ?, almacenamiento = ?, precioUSD = ?, oferta_tarjeta = ?
      WHERE id = ? AND id_sucursal = ?
    `,
    [modelo, almacenamiento, precioUSD ?? null, oferta_tarjeta ?? null, id, id_sucursal]
  );
  if (!result.affectedRows) return null;
  return getSelladoById(id);
}

export async function updatePrecioIphoneUsado(
  id,
  { modelo, almacenamiento, bateria, precioUSD, oferta_tarjeta }
  ,
  id_sucursal
) {
  const executor = getPool();
  const [result] = await executor.execute(
    `
      UPDATE presupuestos_iphone_usados
      SET modelo = ?, almacenamiento = ?, bateria = ?, precioUSD = ?, oferta_tarjeta = ?
      WHERE id = ? AND id_sucursal = ?
    `,
    [modelo, almacenamiento, bateria ?? null, precioUSD ?? null, oferta_tarjeta ?? null, id, id_sucursal]
  );
  if (!result.affectedRows) return null;
  return getUsadoById(id);
}

export async function updatePrecioMultimarca(
  id,
  { marca, modelo, almacenamiento, ram, precioARS, oferta_tarjeta },
  id_sucursal
) {
  const executor = getPool();
  const [result] = await executor.execute(
    `
      UPDATE presupuestos_multimarca
      SET marca = ?, modelo = ?, almacenamiento = ?, ram = ?, precioARS = ?, oferta_tarjeta = ?
      WHERE id = ? AND id_sucursal = ?
    `,
    [marca, modelo, almacenamiento ?? null, ram ?? null, precioARS ?? null, oferta_tarjeta ?? null, id, id_sucursal]
  );
  if (!result.affectedRows) return null;
  return getMultimarcaById(id);
}

export async function deletePrecioIphoneSellado(id, id_sucursal) {
  const executor = getPool();
  const [result] = await executor.execute(
    'DELETE FROM presupuestos_iphone_sellados WHERE id = ? AND id_sucursal = ?',
    [id, id_sucursal]
  );
  return result.affectedRows;
}

export async function deletePrecioIphoneUsado(id, id_sucursal) {
  const executor = getPool();
  const [result] = await executor.execute(
    'DELETE FROM presupuestos_iphone_usados WHERE id = ? AND id_sucursal = ?',
    [id, id_sucursal]
  );
  return result.affectedRows;
}

export async function deletePrecioMultimarca(id, id_sucursal) {
  const executor = getPool();
  const [result] = await executor.execute(
    'DELETE FROM presupuestos_multimarca WHERE id = ? AND id_sucursal = ?',
    [id, id_sucursal]
  );
  return result.affectedRows;
}
