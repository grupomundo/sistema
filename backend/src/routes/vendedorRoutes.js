import { Router } from 'express';
import {
  listarVendedores,
  obtenerVendedor,
  crearVendedor,
  actualizarVendedor,
  eliminarVendedor
} from '../controllers/vendedorController.js';
import { authenticate } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(authenticate);

router.get('/', listarVendedores);
router.get('/:id_vendedor', obtenerVendedor);
router.post('/', crearVendedor);
router.put('/:id_vendedor', actualizarVendedor);
router.delete('/:id_vendedor', eliminarVendedor);

export default router;


