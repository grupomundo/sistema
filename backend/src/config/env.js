import dotenv from 'dotenv';

dotenv.config();

const {
  NODE_ENV = 'development',
  HOST = '0.0.0.0',
  PORT = '3000',
  DB_HOST = '127.0.0.1',
  DB_PORT = '3306',
  DB_USER = 'root',
  DB_PASS = '',
  DB_NAME = 'sistema',
  DB_CONNECTION_LIMIT = '10',
  DB_QUEUE_LIMIT = '0',
  JWT_SECRET = 'DEV_SECRET_CHANGE_ME',
  JWT_EXPIRES_IN = '7d',
  BCRYPT_SALT_ROUNDS = '10',
  CORS_ALLOWED_ORIGINS = '',
  CORS_ALLOW_LAN = 'true',
  USD_BLUE_MARGIN = '20',
  USD_BLUE_DEFAULT_SELL = '1460',
  USD_BLUE_CACHE_TTL = String(5 * 60 * 1000),
  MERCADOPAGO_ACCESS_TOKEN = 'APP_USR-8273693177832099-120117-aa885683e3fa22cad8d8f78d376d6c0c-2266426088',
  MERCADOPAGO_PUBLIC_KEY = 'APP_USR-c45a6c61-cd6f-4ec8-8258-86ab345fbd13',
  MERCADOPAGO_CLIENT_ID = '8273693177832099',
  MERCADOPAGO_CLIENT_SECRET = '5BWC0m0Dr9DxA8Hv0bqPBn6tNYVQgQdK',
  NAVE_CLIENT_ID = '',
  NAVE_CLIENT_SECRET = '',
  NAVE_AUDIENCE = 'https://api.navenegocios.ar',
  NAVE_STORE_ID = ''
} = process.env;

const parseList = value =>
  String(value)
    .split(',')
    .map(item => item.trim())
    .filter(Boolean);

const env = {
  nodeEnv: NODE_ENV,
  isProduction: NODE_ENV === 'production',
  server: {
    host: HOST,
    port: Number(PORT) || 3000
  },
  db: {
    host: DB_HOST,
    port: Number(DB_PORT) || 3306,
    user: DB_USER,
    password: DB_PASS,
    database: DB_NAME,
    waitForConnections: true,
    connectionLimit: Number(DB_CONNECTION_LIMIT) || 10,
    queueLimit: Number(DB_QUEUE_LIMIT) || 0
  },
  auth: {
    jwtSecret: JWT_SECRET,
    jwtExpiresIn: JWT_EXPIRES_IN,
    bcryptSaltRounds: Number(BCRYPT_SALT_ROUNDS) || 10
  },
  cors: {
    allowedOrigins: CORS_ALLOWED_ORIGINS ? parseList(CORS_ALLOWED_ORIGINS) : [
      'https://sistema.grupomundo.cloud',
      'http://sistema.grupomundo.cloud',
      'https://api.sistema.grupomundo.cloud',
      'http://api.sistemagrupomundo.cloud',
      'http://localhost:5173'
    ],
    allowLocalNetwork: CORS_ALLOW_LAN !== 'false'
  },
  currency: {
    usdBlueMargin: Number(USD_BLUE_MARGIN) || 20,
    usdBlueDefaultSell: Number(USD_BLUE_DEFAULT_SELL) || 1460,
    usdBlueCacheTtl: Number(USD_BLUE_CACHE_TTL) || 5 * 60 * 1000
  },
  mercadoPago: {
    accessToken: MERCADOPAGO_ACCESS_TOKEN,
    publicKey: MERCADOPAGO_PUBLIC_KEY,
    clientId: MERCADOPAGO_CLIENT_ID,
    clientSecret: MERCADOPAGO_CLIENT_SECRET
  },
  nave: {
    clientId: NAVE_CLIENT_ID,
    clientSecret: NAVE_CLIENT_SECRET,
    audience: NAVE_AUDIENCE,
    storeId: NAVE_STORE_ID
  },
  pagination: {
    defaultLimit: 50,
    maxLimit: 200
  }
};

export default env;
export const serverConfig = env.server;
export const dbConfig = env.db;
export const authConfig = env.auth;
export const corsConfig = env.cors;
export const paginationConfig = env.pagination;
export const currencyConfig = env.currency;
export const mercadoPagoConfig = env.mercadoPago;
export const naveConfig = env.nave;

