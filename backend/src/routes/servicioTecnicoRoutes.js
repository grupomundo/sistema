import { Router } from 'express';
import {
  agregarObservacionServicio,
  cambiarEstadoServicioTecnico,
  crearServicioTecnicoDesdeEquipo,
  crearServicioTecnico,
  eliminarServicioTecnico,
  finalizarServicioTecnico,
  listarObservacionesServicio,
  listarServiciosTecnico,
  obtenerServicioTecnico,
  actualizarServicioTecnico
} from '../controllers/servicioTecnicoController.js';
import { authenticate } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(authenticate);

router.get('/', listarServiciosTecnico);
router.post('/', crearServicioTecnico);
router.post('/desde-equipo', crearServicioTecnicoDesdeEquipo);
router.get('/:id_servicio', obtenerServicioTecnico);
router.put('/:id_servicio', actualizarServicioTecnico);
router.patch('/:id_servicio/estado', cambiarEstadoServicioTecnico);
router.post('/:id_servicio/finalizar', finalizarServicioTecnico);
router.get('/:id_servicio/observaciones', listarObservacionesServicio);
router.post('/:id_servicio/observaciones', agregarObservacionServicio);
router.delete('/:id_servicio', eliminarServicioTecnico);

export default router;
