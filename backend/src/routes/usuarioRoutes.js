import { Router } from 'express';
import {
  actualizarUsuario,
  crearUsuario,
  desactivarUsuario,
  listarUsuarios,
  obtenerUsuario
} from '../controllers/usuarioController.js';
import { authenticate, authorize } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(authenticate, authorize('admin', 'superadmin'));

router.get('/', listarUsuarios);
router.get('/:id_usuario', obtenerUsuario);
router.post('/', crearUsuario);
router.put('/:id_usuario', actualizarUsuario);
router.patch('/:id_usuario/estado', desactivarUsuario);

export default router;

