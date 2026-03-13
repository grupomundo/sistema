import { Router } from 'express';
import { actualizarCostos, eliminarCosto, listarCostos, listarCostosNave, actualizarCostosNave } from '../controllers/costoController.js';
import { authenticate } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(authenticate);

router.get('/', listarCostos);
router.put('/', actualizarCostos);
router.delete('/:id_costo', eliminarCosto);

router.get('/nave', listarCostosNave);
router.put('/nave', actualizarCostosNave);

export default router;


