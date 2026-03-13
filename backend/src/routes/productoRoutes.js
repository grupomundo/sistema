import { Router } from 'express';
import {
  actualizarPrecioProducto,
  actualizarProducto,
  crearProducto,
  eliminarProducto,
  listarProductos,
  obtenerProducto
} from '../controllers/productoController.js';
import { authenticate } from '../middlewares/authMiddleware.js';
import { productoImageUpload } from '../utils/storage.js';

const router = Router();

router.use(authenticate);

router.get('/', listarProductos);
router.post('/', productoImageUpload.single('imagen'), crearProducto);
router.get('/:id_producto', obtenerProducto);
router.put('/:id_producto', productoImageUpload.single('imagen'), actualizarProducto);
router.delete('/:id_producto', eliminarProducto);
router.post('/:id_producto/precios', actualizarPrecioProducto);

export default router;

