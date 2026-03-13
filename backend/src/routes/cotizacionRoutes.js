import { Router } from 'express';
import { obtenerCotizacionUsdBlue } from '../controllers/cotizacionController.js';
import { authenticate } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(authenticate);
router.get('/usd-blue', obtenerCotizacionUsdBlue);

export default router;

