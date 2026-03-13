import { query } from '../db/index.js';

const TABLE = 'modelosiPhone';

const parseOpciones = value => {
  if (value === null || value === undefined) return [];
  const normalized = String(value).trim();
  if (!normalized) return [];
  if ((normalized.startsWith('[') && normalized.endsWith(']')) || normalized.startsWith('{')) {
    try {
      const parsed = JSON.parse(normalized);
      if (Array.isArray(parsed)) {
        return parsed.map(item => String(item).trim()).filter(Boolean);
      }
    } catch {
      // ignoramos errores de parse y seguimos con split clásico
    }
  }
  return normalized
    .split(',')
    .map(item => item.trim())
    .filter(Boolean);
};

const mapModelo = row => ({
  modelo: row.modelo,
  almacenamiento: parseOpciones(row.almacenamiento),
  colores: parseOpciones(row.colores)
});

export async function listModelosIphone() {
  const rows = await query(`SELECT modelo, almacenamiento, colores FROM ${TABLE} ORDER BY modelo ASC`);
  return rows.map(mapModelo);
}

export async function findModeloIphone(modelo) {
  const rows = await query(
    `SELECT modelo, almacenamiento, colores FROM ${TABLE} WHERE modelo = ? LIMIT 1`,
    [modelo]
  );
  return rows.length ? mapModelo(rows[0]) : null;
}

