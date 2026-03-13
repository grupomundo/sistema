import { Router } from 'express';
import { authenticate } from '../middlewares/authMiddleware.js';
import {
  obtenerConfiguracion,
  buscarOperacion,
  listarPosnets,
  crearPosnet,
  verificarOperacionRegistrada
} from '../controllers/naveController.js';

const router = Router();

router.use(authenticate);

router.get('/config', obtenerConfiguracion);
router.get('/posnets', listarPosnets);
router.post('/posnets', crearPosnet);
router.get('/operacion/:id', buscarOperacion);
router.get('/verificar/:operacion', verificarOperacionRegistrada);

export default router;
