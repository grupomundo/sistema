import { Router } from 'express';
import { listarModelos, obtenerOpcionesPorNombre } from '../controllers/modelosiPhoneController.js';
import { authenticate } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(authenticate);

router.get('/', listarModelos);
router.get('/:modelo', obtenerOpcionesPorNombre);

export default router;


