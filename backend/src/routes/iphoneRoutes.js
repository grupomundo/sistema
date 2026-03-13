import { Router } from 'express';
import {
  cambiarEstadoIphone,
  crearIphone,
  eliminarIphone,
  guardarPrecioIphone,
  listarIphones,
  migrarUbicaciones,
  obtenerIphone,
  obtenerValorStock,
  actualizarIphone
} from '../controllers/iphoneController.js';
import { authenticate } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(authenticate);

router.get('/', listarIphones);
router.get('/valor-stock', obtenerValorStock);
router.post('/migrar-ubicaciones', migrarUbicaciones);
router.post('/', crearIphone);
router.get('/:id_equipo', obtenerIphone);
router.put('/:id_equipo', actualizarIphone);
router.patch('/:id_equipo/estado', cambiarEstadoIphone);
router.delete('/:id_equipo', eliminarIphone);
router.post('/:id_equipo/precios', guardarPrecioIphone);

export default router;

