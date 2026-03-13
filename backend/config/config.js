import dotenv from 'dotenv';

dotenv.config();

const {
  DB_HOST = '127.0.0.1',
  DB_PORT = '3306',
  DB_USER = 'root',
  DB_PASS = '',
  DB_NAME = 'sistema',
  PORT = '3000',
  NODE_ENV = 'development',
  JWT_SECRET = 'DEV_SECRET_CHANGE_ME',
  JWT_EXPIRES_IN_DAYS = '7',
  BCRYPT_SALT_ROUNDS = '10',
  CORS_ALLOWED_ORIGINS = ''
} = process.env;

const config = {
  db: {
    host: DB_HOST,
    port: Number(DB_PORT) || 3306,
    user: DB_USER,
    password: DB_PASS,
    database: DB_NAME
  },
  server: {
    port: Number(PORT) || 3000,
    env: NODE_ENV
  },
  auth: {
    jwtSecret: JWT_SECRET,
    jwtExpiresInDays: Number(JWT_EXPIRES_IN_DAYS) || 7,
    bcryptSaltRounds: Number(BCRYPT_SALT_ROUNDS) || 10
  },
  cors: {
    allowedOrigins: CORS_ALLOWED_ORIGINS
      ? CORS_ALLOWED_ORIGINS.split(',').map(origin => origin.trim()).filter(Boolean)
      : [
          'http://localhost:5173',
          'http://127.0.0.1:5173',
          'http://localhost:4173',
          'http://127.0.0.1:4173'
        ],
    allowLocalNetwork: true
  }
};

export const dbConfig = config.db;
export const serverConfig = config.server;
export const authConfig = config.auth;
export const corsConfig = config.cors;
export const {
  host: DB_HOSTNAME,
  port: DB_PORT_NUMBER,
  user: DB_USERNAME,
  password: DB_PASSWORD,
  database: DB_DATABASE
} = dbConfig;
export const { port: SERVER_PORT, env: NODE_ENVIRONMENT } = serverConfig;

export default config;

