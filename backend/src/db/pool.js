import mysql from 'mysql2/promise';
import { dbConfig } from '../config/env.js';

let pool;

function createPool() {
  const mysqlPool = mysql.createPool({
    ...dbConfig,
    charset: 'utf8mb4',
    enableKeepAlive: true,
    keepAliveInitialDelay: 0
  });

  mysqlPool.on('connection', connection => {
    connection.on('error', error => {
      if (error?.code === 'PROTOCOL_CONNECTION_LOST') {
        console.warn('⚠️ Conexión MySQL perdida, se solicitará un nuevo socket');
      } else if (error?.code === 'ETIMEDOUT') {
        console.error('⏱️ Timeout en conexión MySQL:', error.message);
      } else if (error?.code === 'ECONNRESET') {
        console.error('🔄 Conexión MySQL reseteada:', error.message);
      } else {
        console.error('❌ Error en conexión MySQL:', error.code, error.message);
      }
    });
  });

  mysqlPool.on('error', error => {
    console.error('❌ Error en el pool de MySQL:', error.code, error.message);
  });

  return mysqlPool;
}

export function getPool() {
  if (!pool) {
    pool = createPool();
  }
  return pool;
}

export async function getConnection() {
  return getPool().getConnection();
}

export async function query(sql, params = [], connection = null) {
  if (!sql) {
    throw new Error('query() requiere una sentencia SQL');
  }
  const executor = connection ?? getPool();
  try {
    const [rows] = await executor.execute(sql, params);
    return rows;
  } catch (error) {
    // Manejar errores de conexión MySQL
    if (error.code === 'ETIMEDOUT' || error.code === 'ECONNRESET' || error.code === 'PROTOCOL_CONNECTION_LOST') {
      console.error('Error de conexión MySQL:', error.code, error.message);
      throw new Error(`Error de conexión con la base de datos: ${error.message}`);
    }
    // Re-lanzar otros errores
    throw error;
  }
}

export async function execute(sql, params = [], connection = null) {
  return query(sql, params, connection);
}

export async function transaction(handler) {
  const connection = await getConnection();
  try {
    await connection.beginTransaction();
    const result = await handler(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function testConnection() {
  await query('SELECT 1');
  console.log('Pool MySQL conectado');
}

