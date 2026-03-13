import { getConnection, getPool, query } from '../db/index.js';

const BASE_SELECT = `
  SELECT
    id_costos,
    cobro_debito,
    cobro_credito,
    \`3_cuotas\` AS cuotas_3,
    \`6_cuotas\` AS cuotas_6,
    \`9_cuotas\` AS cuotas_9,
    \`12_cuotas\` AS cuotas_12
  FROM costos
`;

const COLUMN_MAP = {
  cobro_debito: 'cobro_debito',
  cobro_credito: 'cobro_credito',
  cuotas_3: '`3_cuotas`',
  cuotas_6: '`6_cuotas`',
  cuotas_9: '`9_cuotas`',
  cuotas_12: '`12_cuotas`'
};

const toNumber = value => (value === null || value === undefined ? null : Number(value));

const formatCosto = row => ({
  id_costos: row.id_costos,
  cobro_debito: toNumber(row.cobro_debito),
  cobro_credito: toNumber(row.cobro_credito),
  cuotas_3: toNumber(row.cuotas_3),
  cuotas_6: toNumber(row.cuotas_6),
  cuotas_9: toNumber(row.cuotas_9),
  cuotas_12: toNumber(row.cuotas_12)
});

export async function getCostos() {
  const rows = await query(`${BASE_SELECT} ORDER BY id_costos ASC`);
  return rows.map(formatCosto);
}

export async function getCostoById(id_costos) {
  const rows = await query(
    `
      ${BASE_SELECT}
      WHERE id_costos = ?
      LIMIT 1
    `,
    [id_costos]
  );
  return rows.length ? formatCosto(rows[0]) : null;
}

export async function upsertCostos(costos = []) {
  if (!Array.isArray(costos) || !costos.length) {
    return getCostos();
  }

  const connection = await getConnection();
  try {
    await connection.beginTransaction();

    for (const costo of costos) {
      const entries = Object.entries(COLUMN_MAP).map(([key, column]) => ({
        column,
        value: costo[key] ?? null
      }));

      if (costo.id_costos) {
        const setClauses = [];
        const values = [];
        for (const { column, value } of entries) {
          if (value !== undefined) {
            setClauses.push(`${column} = ?`);
            values.push(value);
          }
        }

        if (setClauses.length) {
          values.push(costo.id_costos);
          await connection.execute(
            `UPDATE costos SET ${setClauses.join(', ')} WHERE id_costos = ?`,
            values
          );
        }
      } else {
        const columns = [];
        const placeholders = [];
        const values = [];

        for (const { column, value } of entries) {
          columns.push(column);
          placeholders.push('?');
          values.push(value);
        }

        await connection.execute(
          `
            INSERT INTO costos (${columns.join(', ')})
            VALUES (${placeholders.join(', ')})
          `,
          values
        );
      }
    }

    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }

  return getCostos();
}

export async function deleteCosto(id_costos) {
  const executor = getPool();
  const [result] = await executor.execute('DELETE FROM costos WHERE id_costos = ?', [id_costos]);
  return result.affectedRows;
}

// ── Costos Nave (Cuota Simple) ──

const BASE_SELECT_NAVE = `
  SELECT
    id_costos_nave,
    \`3_cuotas\` AS cuotas_3,
    \`6_cuotas\` AS cuotas_6
  FROM costos_nave
`;

const formatCostoNave = row => ({
  id_costos_nave: row.id_costos_nave,
  cuotas_3: toNumber(row.cuotas_3),
  cuotas_6: toNumber(row.cuotas_6)
});

export async function getCostosNave() {
  const rows = await query(`${BASE_SELECT_NAVE} ORDER BY id_costos_nave ASC`);
  return rows.map(formatCostoNave);
}

export async function upsertCostosNave(costos = []) {
  if (!Array.isArray(costos) || !costos.length) {
    return getCostosNave();
  }

  const connection = await getConnection();
  try {
    await connection.beginTransaction();

    for (const costo of costos) {
      if (costo.id_costos_nave) {
        const setClauses = [];
        const values = [];

        if (costo.cuotas_3 !== undefined) {
          setClauses.push('`3_cuotas` = ?');
          values.push(costo.cuotas_3);
        }
        if (costo.cuotas_6 !== undefined) {
          setClauses.push('`6_cuotas` = ?');
          values.push(costo.cuotas_6);
        }

        if (setClauses.length) {
          values.push(costo.id_costos_nave);
          await connection.execute(
            `UPDATE costos_nave SET ${setClauses.join(', ')} WHERE id_costos_nave = ?`,
            values
          );
        }
      } else {
        await connection.execute(
          'INSERT INTO costos_nave (`3_cuotas`, `6_cuotas`) VALUES (?, ?)',
          [costo.cuotas_3 ?? null, costo.cuotas_6 ?? null]
        );
      }
    }

    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }

  return getCostosNave();
}


