import compression from 'compression';
import cors from 'cors';
import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import env, { corsConfig, serverConfig } from './config/env.js';
import { testConnection } from './db/pool.js';
import authRoutes from './routes/authRoutes.js';
import cajaSucursalRoutes from './routes/cajaSucursalRoutes.js';
import clienteRoutes from './routes/clienteRoutes.js';
import iphoneRoutes from './routes/iphoneRoutes.js';
import modelosiPhoneRoutes from './routes/modelosiPhoneRoutes.js';
import multimarcaRoutes from './routes/multimarcaRoutes.js';
import productoRoutes from './routes/productoRoutes.js';
import reservaRoutes from './routes/reservaRoutes.js';
import sucursalRoutes from './routes/sucursalRoutes.js';
import usuarioRoutes from './routes/usuarioRoutes.js';
import ventaRoutes from './routes/ventaRoutes.js';
import vendedorRoutes from './routes/vendedorRoutes.js';
import presupuestoRoutes from './routes/presupuestoRoutes.js';
import garantiaRoutes from './routes/garantiaRoutes.js';
import costoRoutes from './routes/costoRoutes.js';
import cotizacionRoutes from './routes/cotizacionRoutes.js';
import mercadoPagoRoutes from './routes/mercadoPagoRoutes.js';
import servicioTecnicoRoutes from './routes/servicioTecnicoRoutes.js';
import chequeRoutes from './routes/chequeRoutes.js';
import naveRoutes from './routes/naveRoutes.js';
import { authenticate } from './middlewares/authMiddleware.js';
import { errorHandler, notFoundHandler } from './middlewares/errorMiddleware.js';
import { CHEQUES_DIR, LOGOS_DIR, PRODUCTOS_DIR } from './utils/storage.js';

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

const allowedOrigins = new Set(corsConfig.allowedOrigins);

// Log de configuración CORS al iniciar
console.log('🔧 Configuración CORS:', {
  allowedOrigins: Array.from(allowedOrigins),
  allowLocalNetwork: corsConfig.allowLocalNetwork,
  nodeEnv: env.nodeEnv,
  CORS_ALLOWED_ORIGINS_env: process.env.CORS_ALLOWED_ORIGINS
});

// Verificar que haya orígenes configurados
if (allowedOrigins.size === 0) {
  console.warn('⚠️ ADVERTENCIA: No hay orígenes permitidos configurados en CORS_ALLOWED_ORIGINS');
}

const localNetworkPatterns = [
  /^http:\/\/192\.168\.\d{1,3}\.\d{1,3}(:\d+)?$/,
  /^http:\/\/10\.\d{1,3}\.\d{1,3}\.\d{1,3}(:\d+)?$/,
  /^http:\/\/172\.(1[6-9]|2[0-9]|3[0-1])\.\d{1,3}\.\d{1,3}(:\d+)?$/
];

const corsOptions = {
  origin(origin, callback) {
    if (!origin) {
      console.log('⚠️ CORS: Request sin origin header');
      return callback(null, true);
    }
    
    console.log('🔍 CORS: Verificando origen:', origin);
    console.log('🔍 CORS: Orígenes permitidos:', Array.from(allowedOrigins));
    
    if (allowedOrigins.has(origin)) {
      console.log('✅ CORS: Origen permitido');
      return callback(null, true);
    }
    
    if (
      corsConfig.allowLocalNetwork &&
      localNetworkPatterns.some(pattern => pattern.test(origin))
    ) {
      console.log('✅ CORS: Origen de red local permitido');
      return callback(null, true);
    }
    
    console.log('❌ CORS: Origen NO permitido:', origin);
    return callback(new Error('Origen no permitido por CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin'],
  exposedHeaders: ['Content-Range', 'X-Content-Range'],
  maxAge: 86400, // 24 horas
  preflightContinue: false,
  optionsSuccessStatus: 204
};

// Middleware para capturar TODAS las peticiones OPTIONS (incluso antes de rutas)
app.use((req, res, next) => {
  if (req.method === 'OPTIONS') {
    const origin = req.headers.origin;
    
    console.log('🔵 [MIDDLEWARE GLOBAL] Preflight OPTIONS request:', {
      origin: origin,
      method: req.method,
      path: req.path,
      url: req.url,
      'access-control-request-method': req.headers['access-control-request-method'],
      'access-control-request-headers': req.headers['access-control-request-headers']
    });
    
    if (!origin) {
      console.log('⚠️ OPTIONS sin origin, respondiendo 204');
      res.sendStatus(204);
      return;
    }
    
    // Verificar si el origen está permitido
    const isAllowed = allowedOrigins.has(origin) || 
      (corsConfig.allowLocalNetwork && 
       localNetworkPatterns.some(pattern => pattern.test(origin)));
    
    if (isAllowed) {
      console.log('✅ OPTIONS: Origen permitido, enviando headers CORS');
      res.header('Access-Control-Allow-Origin', origin);
      res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');
      res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, Accept, Origin');
      res.header('Access-Control-Allow-Credentials', 'true');
      res.header('Access-Control-Max-Age', '86400');
      res.sendStatus(204);
      return;
    }
    
    console.log('❌ OPTIONS: Origen NO permitido:', origin);
    res.header('Access-Control-Allow-Origin', origin);
    res.status(403).json({ error: 'Origen no permitido por CORS' });
    return;
  }
  next();
});

// MANEJAR OPTIONS PRIMERO - ANTES DE CUALQUIER OTRA COSA (backup)
app.options('*', (req, res) => {
  const origin = req.headers.origin;
  
  console.log('🔵 Preflight OPTIONS request:', {
    origin: origin,
    method: req.method,
    path: req.path,
    'access-control-request-method': req.headers['access-control-request-method'],
    'access-control-request-headers': req.headers['access-control-request-headers'],
    allowedOrigins: Array.from(allowedOrigins)
  });
  
  if (!origin) {
    console.log('⚠️ OPTIONS sin origin, respondiendo 204');
    return res.sendStatus(204);
  }
  
  // Verificar si el origen está permitido
  const isAllowed = allowedOrigins.has(origin) || 
    (corsConfig.allowLocalNetwork && 
     localNetworkPatterns.some(pattern => pattern.test(origin)));
  
  if (isAllowed) {
    console.log('✅ OPTIONS: Origen permitido, enviando headers CORS');
    res.header('Access-Control-Allow-Origin', origin);
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, Accept, Origin');
    res.header('Access-Control-Allow-Credentials', 'true');
    res.header('Access-Control-Max-Age', '86400');
    return res.sendStatus(204);
  }
  
  console.log('❌ OPTIONS: Origen NO permitido:', origin);
  // Aún así, enviar headers CORS para que el navegador muestre el error correctamente
  res.header('Access-Control-Allow-Origin', origin);
  return res.status(403).json({ error: 'Origen no permitido por CORS' });
});

// Aplicar CORS antes de cualquier otra cosa
app.use(cors(corsOptions));

app.use(compression());
app.use(express.json());
app.use('/logos', express.static(LOGOS_DIR));
app.use('/productos-img', express.static(PRODUCTOS_DIR));
app.use('/cheques-archivos', express.static(CHEQUES_DIR));

// Middleware de logging global para todas las peticiones POST a /api/reservas
app.use((req, res, next) => {
  if (req.path === '/api/reservas' && req.method === 'POST') {
    console.log('🔵 Petición POST a /api/reservas recibida (middleware global)');
    console.log('Body:', JSON.stringify(req.body, null, 2));
    console.log('Headers authorization:', req.headers.authorization ? 'Presente' : 'Ausente');
  }
  next();
});

app.use('/api/auth', authRoutes);
app.use('/api/modelos-iphone', modelosiPhoneRoutes);
app.use('/api/clientes', clienteRoutes);
app.use('/api/usuarios', usuarioRoutes);
app.use('/api/sucursales', sucursalRoutes);
app.use('/api/iphone', iphoneRoutes);
app.use('/api/multimarca', multimarcaRoutes);
app.use('/api/productos', productoRoutes);
app.use('/api/costos', costoRoutes);
app.use('/api/cajas', cajaSucursalRoutes);
app.use('/api/reservas', reservaRoutes);
app.use('/api/ventas', ventaRoutes);
app.use('/api/presupuestos', presupuestoRoutes);
app.use('/api/vendedores', vendedorRoutes);
app.use('/api/cotizaciones', cotizacionRoutes);
app.use('/api/mercadopago', mercadoPagoRoutes);
app.use('/api/garantias', garantiaRoutes);
app.use('/api/servicio-tecnico', servicioTecnicoRoutes);
app.use('/api/cheques', chequeRoutes);
app.use('/api/nave', naveRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

io.on('connection', socket => {
  console.log('Cliente conectado', socket.id);
});

const start = async () => {
  try {
    await testConnection();
    
    // Manejar errores del servidor (como puerto en uso)
    server.on('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        console.error(`❌ Error: El puerto ${serverConfig.port} ya está en uso.`);
        console.error(`   Por favor, detén el proceso que está usando el puerto ${serverConfig.port} o cambia el puerto en la configuración.`);
        console.error(`   Para encontrar el proceso: lsof -ti:${serverConfig.port}`);
        console.error(`   Para matarlo: kill -9 $(lsof -ti:${serverConfig.port})`);
        process.exit(1);
      } else {
        console.error('❌ Error al iniciar el servidor:', error);
        process.exit(1);
      }
    });
    
    server.listen(serverConfig.port, '0.0.0.0', () => {
      console.log(`✅ Backend corriendo en puerto ${serverConfig.port}`);
    });
  } catch (error) {
    console.error('❌ No se pudo conectar a la base de datos:', error);
    process.exit(1);
  }
};

start();
