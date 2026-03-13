import { Router } from 'express';
import {
  actualizarCaja,
  ajustarCaja,
  abrirCajaSucursal,
  cerrarCajaSucursal,
  crearCaja,
  dashboardCaja,
  eliminarCaja,
  eliminarMovimientoCaja,
  listarCajas,
  listarCierresCaja,
  listarMovimientosCaja,
  obtenerCaja,
  actualizarMovimientoCaja,
  transferirCaja
} from '../controllers/cajaSucursalController.js';
import { authenticate, authorize } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(authenticate);

// Todos los usuarios autenticados pueden ver movimientos de su sucursal
// El controlador se encarga de filtrar por sucursal del usuario
router.get('/dashboard', dashboardCaja);
router.get('/movimientos', listarMovimientosCaja);
router.put('/movimientos/:id', actualizarMovimientoCaja);
router.delete('/movimientos/:id', eliminarMovimientoCaja);
router.get('/cierres', listarCierresCaja);
router.post('/aperturas', abrirCajaSucursal);
router.post('/cierres', cerrarCajaSucursal);
router.post('/transferencias', transferirCaja);
router.post('/ajustes', ajustarCaja);
router.get('/', listarCajas);
router.get('/:id_caja', obtenerCaja);
router.post('/', crearCaja);
router.put('/:id_caja', actualizarCaja);
router.delete('/:id_caja', eliminarCaja);

export default router;


