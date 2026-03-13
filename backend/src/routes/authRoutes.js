import { Router } from 'express';
import { actualizarPerfil, login, perfil, registrarUsuario } from '../controllers/authController.js';
import { authenticate, authorize } from '../middlewares/authMiddleware.js';

const router = Router();

router.post('/login', login);
router.post('/usuarios', authenticate, authorize('admin', 'superadmin'), registrarUsuario);
router.get('/perfil', authenticate, perfil);
router.get('/yo', authenticate, perfil);
router.put('/perfil', authenticate, actualizarPerfil);

export default router;


