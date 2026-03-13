import { Router } from 'express';
import {
  actualizarCheque,
  crearCheque,
  eliminarCheque,
  listarCheques,
  obtenerCheque
} from '../controllers/chequeController.js';
import { authenticate } from '../middlewares/authMiddleware.js';
import { chequeFileUpload } from '../utils/storage.js';

const router = Router();

router.use(authenticate);

router.get('/', listarCheques);
router.get('/:id_cheque', obtenerCheque);
router.post('/', chequeFileUpload.single('archivo'), crearCheque);
router.put('/:id_cheque', chequeFileUpload.single('archivo'), actualizarCheque);
router.delete('/:id_cheque', eliminarCheque);

export default router;
