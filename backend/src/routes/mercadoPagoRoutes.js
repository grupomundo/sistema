import { Router } from 'express';
import { authenticate } from '../middlewares/authMiddleware.js';
import {
  obtenerCuenta,
  obtenerMovimientos,
  obtenerMovimientoPorId,
  obtenerPOSList,
  obtenerPOSPorId,
  obtenerPOSMovimientos,
  obtenerTiendas,
  crearTienda,
  crearPOS,
  obtenerPointDevices,
  obtenerPointDevicePorId,
  obtenerPointDevicePagos,
  crearLinkPago
} from '../controllers/mercadoPagoController.js';

const router = Router();

// Todas las rutas requieren autenticación
router.use(authenticate);

// Obtener información de la cuenta
router.get('/account', obtenerCuenta);

// Obtener movimientos
router.get('/movements', obtenerMovimientos);

// Obtener un movimiento por ID
router.get('/movements/:id', obtenerMovimientoPorId);

// Obtener lista de POS
router.get('/pos', obtenerPOSList);

// Obtener un POS por ID
router.get('/pos/:id', obtenerPOSPorId);

// Obtener movimientos de POS
router.get('/pos/movements', obtenerPOSMovimientos);

// Obtener lista de tiendas
router.get('/stores', obtenerTiendas);

// Crear una tienda
router.post('/stores', crearTienda);

// Crear un POS
router.post('/pos', crearPOS);

// Obtener lista de dispositivos Point físicos
router.get('/point/devices', obtenerPointDevices);

// Obtener información de un dispositivo Point específico
router.get('/point/devices/:id', obtenerPointDevicePorId);

// Obtener pagos/transacciones de un dispositivo Point
router.get('/point/devices/:id/payments', obtenerPointDevicePagos);

// Crear link de pago
router.post('/payment-link', crearLinkPago);

export default router;

