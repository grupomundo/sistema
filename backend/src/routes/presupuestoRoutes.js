import { Router } from 'express';
import {
  crearPresupuesto,
  eliminarPresupuesto,
  listarPresupuestos,
  actualizarPresupuesto,
  listarIphoneSelladosPorSucursal,
  listarIphoneUsadosPorSucursal,
  listarMultimarcaPorSucursal
} from '../controllers/presupuestoController.js';
import { authenticate, requireSucursal } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(authenticate);
router.use(requireSucursal);

router.get('/', listarPresupuestos);
router.get('/sellados', listarIphoneSelladosPorSucursal);
router.get('/usados', listarIphoneUsadosPorSucursal);
router.get('/multimarca', listarMultimarcaPorSucursal);
router.post('/', crearPresupuesto);
router.put('/:tipo/:id', actualizarPresupuesto);
router.delete('/:tipo/:id', eliminarPresupuesto);

export default router;


