import { Router } from 'express';
import {
  actualizarVenta,
  crearVenta,
  eliminarVenta,
  listarVentas,
  listarVentasPorSucursal,
  obtenerEstadisticasEquipos,
  obtenerEstadisticasIphones,
  obtenerVenta
} from '../controllers/ventaController.js';
import { authenticate } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(authenticate);

router.get('/', listarVentas);
router.get('/estadisticas-equipos', obtenerEstadisticasEquipos);
router.get('/estadisticas-iphones', obtenerEstadisticasIphones);
router.get('/sucursal/:id_sucursal', listarVentasPorSucursal);
router.get('/:id_venta', obtenerVenta);
router.post('/', crearVenta);
router.put('/:id_venta', actualizarVenta);
router.delete('/:id_venta', eliminarVenta);

export default router;


