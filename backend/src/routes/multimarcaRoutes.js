import { Router } from 'express';
import {
  actualizarMultimarca,
  cambiarEstadoMultimarca,
  crearMultimarca,
  eliminarMultimarca,
  guardarPrecioMultimarca,
  listarMultimarca,
  obtenerMultimarca
} from '../controllers/multimarcaController.js';
import { authenticate } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(authenticate);

router.get('/', listarMultimarca);
router.post('/', crearMultimarca);
router.get('/:id_multimarca', obtenerMultimarca);
router.put('/:id_multimarca', actualizarMultimarca);
router.patch('/:id_multimarca/estado', cambiarEstadoMultimarca);
router.delete('/:id_multimarca', eliminarMultimarca);
router.post('/:id_multimarca/precios', guardarPrecioMultimarca);

export default router;

