import { Router } from 'express';
import {
  actualizarReserva,
  cancelarReserva,
  crearReserva,
  eliminarReserva,
  listarReservas,
  obtenerReserva
} from '../controllers/reservaController.js';
import { authenticate } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(authenticate);

router.get('/', listarReservas);
router.get('/:id_reserva', obtenerReserva);
router.post('/', crearReserva);
router.post('/:id_reserva/cancelar', cancelarReserva);
router.put('/:id_reserva', actualizarReserva);
router.delete('/:id_reserva', eliminarReserva);

export default router;


