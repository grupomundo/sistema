import { getPool, query } from '../db/index.js';

const BASE_SELECT = `
  SELECT
    u.id_usuario,
    u.id_sucursal,
    u.nombre,
    u.username,
    u.email,
    u.password,
    u.rol,
    u.activo,
    u.fecha_creacion,
    s.nombre AS sucursal_nombre,
    s.direccion AS sucursal_direccion,
    s.logo AS sucursal_logo
  FROM usuarios u
  LEFT JOIN sucursales s
    ON s.id_sucursal = u.id_sucursal
`;

const mapUsuario = row => {
  if (!row) return null;
  return {
    id_usuario: row.id_usuario,
    id_sucursal: row.id_sucursal,
    nombre: row.nombre,
    username: row.username,
    email: row.email,
    password: row.password,
    rol: row.rol,
    activo: row.activo === 1,
    fecha_creacion: row.fecha_creacion,
    sucursal: row.sucursal_nombre
      ? {
          id_sucursal: row.id_sucursal,
          nombre: row.sucursal_nombre,
          direccion: row.sucursal_direccion,
          logo: row.sucursal_logo ?? null
        }
      : null
  };
};

export async function findUsuarioById(id_usuario) {
  const rows = await query(
    `
      ${BASE_SELECT}
      WHERE u.id_usuario = ?
      LIMIT 1
    `,
    [id_usuario]
  );
  return mapUsuario(rows[0]);
}

export async function findUsuarioByEmail(email) {
  if (!email) return null;
  const rows = await query(
    `
      ${BASE_SELECT}
      WHERE u.email = ?
      LIMIT 1
    `,
    [email.toLowerCase()]
  );
  return mapUsuario(rows[0]);
}

export async function findUsuarioByUsername(username) {
  if (!username) return null;
  const rows = await query(
    `
      ${BASE_SELECT}
      WHERE u.username = ?
      LIMIT 1
    `,
    [username]
  );
  return mapUsuario(rows[0]);
}

export async function listUsuarios({ includeInactivos = false, id_sucursal = null } = {}) {
  const filters = [];
  const params = [];

  if (!includeInactivos) {
    filters.push('u.activo = 1');
  }
  if (id_sucursal) {
    filters.push('u.id_sucursal = ?');
    params.push(id_sucursal);
  }
  const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';

  const rows = await query(
    `
      ${BASE_SELECT}
      ${whereClause}
      ORDER BY u.nombre ASC
    `,
    params
  );
  return rows.map(mapUsuario);
}

export async function createUsuario(data, connection = null) {
  const executor = connection ?? getPool();
  const payload = {
    id_sucursal: data.id_sucursal,
    nombre: data.nombre ?? null,
    username: data.username,
    email: data.email?.toLowerCase() ?? null,
    password: data.password,
    rol: data.rol ?? 'vendedor',
    activo: data.activo === false ? 0 : 1
  };

  const [result] = await executor.execute(
    `
      INSERT INTO usuarios
        (id_sucursal, nombre, username, email, password, rol, activo)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `,
    [
      payload.id_sucursal,
      payload.nombre,
      payload.username,
      payload.email,
      payload.password,
      payload.rol,
      payload.activo
    ]
  );

  const idInsertado = result.insertId;
  return findUsuarioById(idInsertado);
}

export async function updateUsuario(id_usuario, data, connection = null) {
  const fields = [];
  const values = [];

  const allowed = ['id_sucursal', 'nombre', 'username', 'email', 'password', 'rol', 'activo'];
  for (const field of allowed) {
    if (Object.prototype.hasOwnProperty.call(data, field)) {
      fields.push(`${field} = ?`);
      if (field === 'email' && data[field]) {
        values.push(data[field].toLowerCase());
      } else if (field === 'activo') {
        values.push(data[field] ? 1 : 0);
      } else {
        values.push(data[field]);
      }
    }
  }

  if (!fields.length) {
    return findUsuarioById(id_usuario);
  }

  values.push(id_usuario);

  const executor = connection ?? getPool();
  await executor.execute(`UPDATE usuarios SET ${fields.join(', ')} WHERE id_usuario = ?`, values);

  return findUsuarioById(id_usuario);
}

export async function setUsuarioActivo(id_usuario, activo = true, connection = null) {
  const value = activo ? 1 : 0;
  const executor = connection ?? getPool();
  await executor.execute('UPDATE usuarios SET activo = ? WHERE id_usuario = ?', [value, id_usuario]);
  return findUsuarioById(id_usuario);
}
