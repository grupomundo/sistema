import { Router } from 'express';
import {
  obtenerGarantias,
  obtenerGarantia,
  obtenerGarantiasPorVenta,
  cambiarEquipoPorGarantia,
  obtenerNotasGarantia,
  agregarNotaGarantia,
  eliminarNotaGarantia
} from '../controllers/garantiaController.js';
import { authenticate } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(authenticate);

router.get('/', obtenerGarantias);
router.get('/venta/:id_venta', obtenerGarantiasPorVenta);
router.post('/:id/cambio-equipo', cambiarEquipoPorGarantia);
router.get('/:id/notas', obtenerNotasGarantia);
router.post('/:id/notas', agregarNotaGarantia);
router.delete('/:id/notas/:id_nota', eliminarNotaGarantia);
router.get('/:id', obtenerGarantia);

export default router;
