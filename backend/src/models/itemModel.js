import { getPool } from '../db/index.js';

/**
 * Asegura que existe un item en la tabla items, creándolo si no existe.
 * Si el item ya existe, retorna su id_item.
 * @param {string} tipo - Tipo de item ('iPhone' o 'Multimarca')
 * @param {number} id_equipo - ID del equipo
 * @param {number|object} id_sucursal_or_connection - ID de la sucursal (requerido para ventas) o conexión
 * @param {object} connection - Conexión de base de datos (opcional)
 * @returns {Promise<number>} - ID del item
 */
export async function ensureItem(tipo, id_equipo, id_sucursal_or_connection = null, connection = null) {
  // Manejar diferentes formas de llamar la función (compatibilidad hacia atrás)
  let id_sucursal = null;
  let executor = connection ?? getPool();
  
  if (typeof id_sucursal_or_connection === 'number' || (id_sucursal_or_connection && typeof id_sucursal_or_connection === 'object' && id_sucursal_or_connection.execute)) {
    // Si el segundo parámetro es un número, es id_sucursal
    if (typeof id_sucursal_or_connection === 'number') {
      id_sucursal = id_sucursal_or_connection;
      executor = connection ?? getPool();
    } else {
      // Si es un objeto con execute, es una conexión (compatibilidad hacia atrás)
      executor = id_sucursal_or_connection;
    }
  }

  try {
    if (id_sucursal && Number.isInteger(Number(id_sucursal)) && Number(id_sucursal) > 0) {
      // Si se proporciona id_sucursal, usarlo
      const [result] = await executor.execute(
        `
          INSERT INTO items (tipo, id_equipo, id_sucursal)
          VALUES (?, ?, ?)
        `,
        [tipo, id_equipo, Number(id_sucursal)]
      );
      return result.insertId;
    } else {
      // Si no se proporciona id_sucursal (creación de equipo nuevo), permitir NULL temporalmente
      // Se actualizará cuando se asigne precio a una sucursal
      const [result] = await executor.execute(
        `
          INSERT INTO items (tipo, id_equipo, id_sucursal)
          VALUES (?, ?, NULL)
        `,
        [tipo, id_equipo]
      );
      return result.insertId;
    }
  } catch (error) {
    if (error?.code === 'ER_DUP_ENTRY') {
      const [rows] = await executor.execute(
        'SELECT id_item, id_sucursal FROM items WHERE tipo = ? AND id_equipo = ? LIMIT 1',
        [tipo, id_equipo]
      );
      if (rows?.[0]?.id_item) {
        const itemExistente = rows[0];
        // Si se proporciona id_sucursal y el item existe, actualizar su sucursal si es necesario
        if (id_sucursal && Number.isInteger(Number(id_sucursal)) && Number(id_sucursal) > 0) {
          if (!itemExistente.id_sucursal || Number(itemExistente.id_sucursal) !== Number(id_sucursal)) {
            await executor.execute(
              'UPDATE items SET id_sucursal = ? WHERE id_item = ?',
              [Number(id_sucursal), itemExistente.id_item]
            );
          }
        }
        return itemExistente.id_item;
      }
    }
    throw error;
  }
}

export async function findItemById(id_item, connection = null) {
  const executor = connection ?? getPool();
  const [rows] = await executor.execute(
    'SELECT id_item, tipo, id_equipo, id_sucursal FROM items WHERE id_item = ? LIMIT 1',
    [id_item]
  );
  return rows?.[0] ?? null;
}

export async function findItemsByIds(ids = [], connection = null) {
  if (!Array.isArray(ids) || !ids.length) return [];
  const executor = connection ?? getPool();
  const placeholders = ids.map(() => '?').join(', ');
  const [rows] = await executor.execute(
    `SELECT id_item, tipo, id_equipo, id_sucursal FROM items WHERE id_item IN (${placeholders})`,
    ids
  );
  return rows ?? [];
}

export async function findItemByEquipo(tipo, id_equipo, connection = null) {
  const executor = connection ?? getPool();
  const [rows] = await executor.execute(
    'SELECT id_item, tipo, id_equipo, id_sucursal FROM items WHERE tipo = ? AND id_equipo = ? LIMIT 1',
    [tipo, id_equipo]
  );
  return rows?.[0] ?? null;
}

