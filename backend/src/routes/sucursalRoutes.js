import { Router } from 'express';
import {
  actualizarSucursal,
  crearSucursal,
  eliminarSucursal,
  listarSucursales,
  obtenerSucursal
} from '../controllers/sucursalController.js';
import { authenticate, authorize } from '../middlewares/authMiddleware.js';
import { forbidden } from '../utils/errors.js';
import { handleLogoUpload } from '../middlewares/logoUploadMiddleware.js';

const ADMIN_ROLES = new Set(['admin', 'superadmin']);

const router = Router();

router.use(authenticate);

const allowSucursalRead = (req, _res, next) => {
  const requestedId = Number(req.params?.id);
  if (!requestedId) {
    return next(forbidden('Solicitud de sucursal inválida'));
  }
  if (ADMIN_ROLES.has(req.user?.rol) || requestedId === req.user?.id_sucursal) {
    return next();
  }
  return next(forbidden('No estás autorizado para consultar esta sucursal'));
};

router.get('/:id', allowSucursalRead, obtenerSucursal);

router.use(authorize('admin', 'superadmin'));

router.get('/', listarSucursales);
router.post('/', handleLogoUpload, crearSucursal);
router.put('/:id', handleLogoUpload, actualizarSucursal);
router.delete('/:id', eliminarSucursal);

export default router;
