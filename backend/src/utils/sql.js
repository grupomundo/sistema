export function buildSetClause(data = {}, allowedFields = []) {
  const set = [];
  const values = [];

  for (const field of allowedFields) {
    if (Object.prototype.hasOwnProperty.call(data, field)) {
      set.push(`${field} = ?`);
      values.push(data[field]);
    }
  }

  return { set, values };
}

export function applyPagination(query, { limit, offset } = {}) {
  if (limit === undefined || limit === null) {
    return { sql: query, params: [] };
  }
  // MySQL no permite placeholders para LIMIT y OFFSET
  // Validamos que sean números enteros para evitar inyección SQL
  const safeLimit = Number.isInteger(Number(limit)) ? Math.max(1, Number(limit)) : 100;
  const safeOffset = Number.isInteger(Number(offset ?? 0)) ? Math.max(0, Number(offset ?? 0)) : 0;
  return { sql: `${query} LIMIT ${safeLimit} OFFSET ${safeOffset}`, params: [] };
}

export const toInt = value => {
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : null;
};

export const toNumber = value => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export const toBool = value => {
  if (typeof value === 'boolean') return value;
  if (value === 1 || value === '1' || value === 'true') return true;
  if (value === 0 || value === '0' || value === 'false') return false;
  return null;
};

