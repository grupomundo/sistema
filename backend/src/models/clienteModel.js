import { getPool, query } from '../db/index.js';

const CLIENTE_FIELDS = `
  id_cliente,
  nombre,
  apellido,
  telefono,
  dni,
  email,
  direccion,
  notas,
  fecha_alta
`;

export async function getAllClientes(search) {
  let sql = `SELECT ${CLIENTE_FIELDS} FROM clientes`;
  const params = [];
  const term = search?.trim();

  if (term) {
    const like = `%${term}%`;
    const searchableColumns = [
      'nombre',
      'apellido',
      'dni',
      'telefono',
      'email',
      'direccion',
      'notas'
    ];
    const conditions = searchableColumns.map((column) => `${column} LIKE ?`);
    sql += ` WHERE (${conditions.join(' OR ')})`;
    params.push(...searchableColumns.map(() => like));
  }

  sql += ' ORDER BY nombre ASC, apellido ASC';
  const rows = await query(sql, params);
  return rows;
}

export async function searchClientes({ nombre, telefono, dni } = {}) {
  const conditions = [];
  const params = [];

  if (nombre) {
    conditions.push('(nombre LIKE ? OR apellido LIKE ?)');
    const like = `%${nombre}%`;
    params.push(like, like);
  }
  if (telefono) {
    conditions.push('telefono LIKE ?');
    params.push(`%${telefono}%`);
  }
  if (dni) {
    conditions.push('dni LIKE ?');
    params.push(`%${dni}%`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = await query(
    `
      SELECT ${CLIENTE_FIELDS}
      FROM clientes
      ${whereClause}
      ORDER BY fecha_alta DESC
      LIMIT 100
    `,
    params
  );
  return rows;
}

export async function getClienteById(id_cliente) {
  const rows = await query(
    `SELECT ${CLIENTE_FIELDS} FROM clientes WHERE id_cliente = ?`,
    [id_cliente]
  );
  return rows[0] || null;
}

export async function createCliente(data) {
  const {
    nombre,
    apellido = null,
    telefono = null,
    dni = null,
    email = null,
    direccion = null,
    notas = null,
    fecha_alta = null
  } = data;

  const executor = getPool();
  const [result] = await executor.execute(
    `
      INSERT INTO clientes
        (nombre, apellido, telefono, dni, email, direccion, notas, fecha_alta)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [nombre, apellido, telefono, dni, email, direccion, notas, fecha_alta]
  );

  return result.insertId;
}

export async function updateCliente(id_cliente, data) {
  const allowedFields = ['nombre', 'apellido', 'telefono', 'dni', 'email', 'direccion', 'notas', 'fecha_alta'];
  const setClauses = [];
  const values = [];

  for (const field of allowedFields) {
    if (data[field] !== undefined) {
      setClauses.push(`${field} = ?`);
      values.push(data[field]);
    }
  }

  if (!setClauses.length) {
    return { affectedRows: 0 };
  }

  values.push(id_cliente);
  const executor = getPool();
  await executor.execute(`UPDATE clientes SET ${setClauses.join(', ')} WHERE id_cliente = ?`, values);
  return getClienteById(id_cliente);
}

export async function deleteCliente(id_cliente) {
  const executor = getPool();
  const [result] = await executor.execute('DELETE FROM clientes WHERE id_cliente = ?', [id_cliente]);
  return result.affectedRows;
}

