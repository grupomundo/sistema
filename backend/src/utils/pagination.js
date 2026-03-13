import { paginationConfig } from '../config/env.js';

export function normalizePagination(query = {}) {
  const limit =
    Number(query.limit) > 0
      ? Math.min(Number(query.limit), paginationConfig.maxLimit)
      : paginationConfig.defaultLimit;
  const offset = Number(query.offset) >= 0 ? Number(query.offset) : 0;
  return { limit, offset };
}

