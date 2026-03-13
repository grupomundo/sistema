import { Router } from 'express';
import {
  actualizarCliente,
  buscarClientes,
  crearCliente,
  eliminarCliente,
  listarClientes,
  obtenerCliente
} from '../controllers/clienteController.js';
import { authenticate } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(authenticate);

router.get('/', listarClientes);
router.get('/buscar', buscarClientes);
router.get('/:id_cliente', obtenerCliente);
router.post('/', crearCliente);
router.put('/:id_cliente', actualizarCliente);
router.delete('/:id_cliente', eliminarCliente);

export default router;

