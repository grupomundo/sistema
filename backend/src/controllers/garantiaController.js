import {
  listGarantias,
  getGarantiaById,
  listGarantiasByVentaId,
  cambioEquipoPorGarantia,
  listNotasByGarantia,
  createNotaGarantia,
  deleteNotaGarantia
} from '../models/garantiaModel.js';
import { getVentaById } from '../models/ventaModel.js';
import { query } from '../db/index.js';
import { handleControllerError, sendSuccess } from '../utils/httpResponses.js';

const isAdmin = rol => ['admin', 'superadmin'].includes(rol);

async function resolveItemDescriptions(items) {
  if (!Array.isArray(items) || !items.length) return items;

  const equipoItems = items.filter(i => i.tipo === 'iPhone' || i.tipo === 'Multimarca');
  const productoItems = items.filter(i => i.tipo === 'Producto');

  const descMap = new Map();

  if (equipoItems.length) {
    const ids = equipoItems.map(i => i.id_item).filter(Boolean);
    if (ids.length) {
      const ph = ids.map(() => '?').join(', ');
      const rows = await query(
        `
          SELECT
            i.id_item,
            CASE
              WHEN i.tipo = 'iPhone' THEN CONCAT(ei.modelo, ' ', COALESCE(ei.almacenamiento, ''), ' ', COALESCE(ei.color, ''))
              WHEN i.tipo = 'Multimarca' THEN CONCAT(COALESCE(em.marca, ''), ' ', COALESCE(em.modelo, ''), ' ', COALESCE(em.almacenamiento, ''))
              ELSE CONCAT(i.tipo, ' #', i.id_equipo)
            END AS descripcion
          FROM items i
          LEFT JOIN equipos_iphone ei ON i.tipo = 'iPhone' AND ei.id_equipo = i.id_equipo
          LEFT JOIN equipos_multimarca em ON i.tipo = 'Multimarca' AND em.id_equipo = i.id_equipo
          WHERE i.id_item IN (${ph})
        `,
        ids
      );
      for (const r of rows) descMap.set(`equipo_${r.id_item}`, (r.descripcion || '').trim());
    }
  }

  if (productoItems.length) {
    const ids = productoItems.map(i => i.id_item).filter(Boolean);
    if (ids.length) {
      const ph = ids.map(() => '?').join(', ');
      const rows = await query(
        `SELECT id_producto, nombre FROM productos WHERE id_producto IN (${ph})`,
        ids
      );
      for (const r of rows) descMap.set(`producto_${r.id_producto}`, (r.nombre || '').trim());
    }
  }

  return items.map(item => {
    const key = item.tipo === 'Producto'
      ? `producto_${item.id_item}`
      : `equipo_${item.id_item}`;
    return {
      ...item,
      descripcion: descMap.get(key) || `${item.tipo || 'Item'} #${item.id_item || ''}`
    };
  });
}

const toPositiveInt = value => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

/**
 * Obtiene todas las garantías (simple y directo)
 */
export async function obtenerGarantias(req, res) {
  try {
    if (!req.user) {
      return handleControllerError(res, new Error('Usuario no autenticado'), 'Usuario no autenticado', 401);
    }

    // Si es admin, puede especificar otra sucursal, sino usa la del usuario
    const requestedSucursal = toPositiveInt(req.query?.id_sucursal);
    let idSucursal = isAdmin(req.user?.rol) ? requestedSucursal : req.user?.id_sucursal;
    
    // Validar que usuarios no admin tengan id_sucursal
    if (!isAdmin(req.user?.rol) && !idSucursal) {
      return handleControllerError(res, new Error('Usuario sin sucursal asignada'), 'No se pudo determinar la sucursal del usuario', 400);
    }

    const garantias = await listGarantias({ id_sucursal: idSucursal });
    return sendSuccess(res, garantias);
  } catch (error) {
    return handleControllerError(res, error, 'No se pudieron obtener las garantías');
  }
}

/**
 * Obtiene una garantía por su ID
 */
export async function obtenerGarantia(req, res) {
  try {
    if (!req.user) {
      return handleControllerError(res, new Error('Usuario no autenticado'), 'Usuario no autenticado', 401);
    }

    const id_garantia = toPositiveInt(req.params?.id);
    if (!id_garantia) {
      return handleControllerError(res, new Error('ID de garantía inválido'), 'ID de garantía inválido', 400);
    }

    const garantia = await getGarantiaById(id_garantia);

    if (!garantia) {
      return handleControllerError(res, new Error('Garantía no encontrada'), 'Garantía no encontrada', 404);
    }

    // Verificar que el usuario tenga acceso a esta sucursal
    if (!isAdmin(req.user?.rol) && garantia.id_sucursal !== req.user?.id_sucursal) {
      return handleControllerError(res, new Error('No autorizado'), 'No tienes acceso a esta garantía', 403);
    }

    const venta = garantia?.id_venta ? await getVentaById(garantia.id_venta) : null;

    let totalEquiposVenta = 1;
    if (garantia.id_venta) {
      const garantiasVenta = await listGarantiasByVentaId(garantia.id_venta);
      totalEquiposVenta = garantiasVenta.length || 1;
    }

    let ventaData = null;
    if (venta) {
      const itemsConDesc = await resolveItemDescriptions(venta.items || []);

      let descuentos = [];
      try {
        const descRows = await query(
          'SELECT moneda, monto, comentario FROM ventas_descuentos WHERE id_venta = ?',
          [venta.id_venta]
        );
        descuentos = descRows.map(d => ({
          moneda: d.moneda ?? 'ARS',
          monto: Number(d.monto) || 0,
          comentario: d.comentario ?? null
        }));
      } catch { /* tabla puede no tener datos */ }

      ventaData = {
        id_venta: venta.id_venta,
        total: venta.total,
        cotizacion: venta.cotizacion,
        fecha: venta.fecha,
        items: itemsConDesc,
        pagos: venta.pagos || [],
        plan_canje: venta.plan_canje || null,
        descuentos,
        total_equipos: totalEquiposVenta
      };
    }

    const garantiaConDatos = {
      ...garantia,
      cliente: venta?.cliente ?? null,
      venta: ventaData
    };

    return sendSuccess(res, garantiaConDatos);
  } catch (error) {
    return handleControllerError(res, error, 'No se pudo obtener la garantía');
  }
}

/**
 * Obtiene garantías por ID de venta
 */
export async function obtenerGarantiasPorVenta(req, res) {
  try {
    if (!req.user) {
      return handleControllerError(res, new Error('Usuario no autenticado'), 'Usuario no autenticado', 401);
    }

    const id_venta = toPositiveInt(req.params?.id_venta);
    if (!id_venta) {
      return handleControllerError(res, new Error('ID de venta inválido'), 'ID de venta inválido', 400);
    }

    const garantias = await listGarantiasByVentaId(id_venta);
    if (!garantias.length) {
      return sendSuccess(res, []);
    }

    if (!isAdmin(req.user?.rol)) {
      const sinAcceso = garantias.some(garantia => garantia.id_sucursal !== req.user?.id_sucursal);
      if (sinAcceso) {
        return handleControllerError(res, new Error('No autorizado'), 'No tienes acceso a esta garantía', 403);
      }
    }

    return sendSuccess(res, garantias);
  } catch (error) {
    return handleControllerError(res, error, 'No se pudieron obtener las garantías');
  }
}

/**
 * Cambio por garantía: reemplaza el equipo de la garantía por uno nuevo del stock.
 * Body: { id_equipo_nuevo, tipo_nuevo } con tipo_nuevo = 'iPhone' | 'Multimarca'
 */
export async function cambiarEquipoPorGarantia(req, res) {
  try {
    if (!req.user) {
      return handleControllerError(res, new Error('Usuario no autenticado'), 'Usuario no autenticado', 401);
    }

    const id_garantia = toPositiveInt(req.params?.id);
    if (!id_garantia) {
      return handleControllerError(res, new Error('ID de garantía inválido'), 'ID de garantía inválido', 400);
    }

    const garantia = await getGarantiaById(id_garantia);
    if (!garantia) {
      return handleControllerError(res, new Error('Garantía no encontrada'), 'Garantía no encontrada', 404);
    }

    if (!isAdmin(req.user?.rol) && garantia.id_sucursal !== req.user?.id_sucursal) {
      return handleControllerError(res, new Error('No autorizado'), 'No tienes acceso a esta garantía', 403);
    }

    const id_equipo_nuevo = toPositiveInt(req.body?.id_equipo_nuevo);
    const tipo_nuevo = (req.body?.tipo_nuevo || '').trim();
    if (!id_equipo_nuevo) {
      return handleControllerError(res, new Error('id_equipo_nuevo inválido'), 'Debe indicar el equipo de reemplazo', 400);
    }
    if (!['iPhone', 'Multimarca'].includes(tipo_nuevo)) {
      return handleControllerError(res, new Error('tipo_nuevo inválido'), 'tipo_nuevo debe ser iPhone o Multimarca', 400);
    }

    const id_sucursal = garantia.id_sucursal;
    const garantiaActualizada = await cambioEquipoPorGarantia(id_garantia, { id_equipo_nuevo, tipo_nuevo }, id_sucursal);
    return sendSuccess(res, garantiaActualizada);
  } catch (error) {
    return handleControllerError(res, error, 'No se pudo realizar el cambio por garantía');
  }
}

export async function obtenerNotasGarantia(req, res) {
  try {
    if (!req.user) {
      return handleControllerError(res, new Error('Usuario no autenticado'), 'Usuario no autenticado', 401);
    }
    const id_garantia = toPositiveInt(req.params?.id);
    if (!id_garantia) {
      return handleControllerError(res, new Error('ID inválido'), 'ID de garantía inválido', 400);
    }
    const garantia = await getGarantiaById(id_garantia);
    if (!garantia) {
      return handleControllerError(res, new Error('No encontrada'), 'Garantía no encontrada', 404);
    }
    if (!isAdmin(req.user?.rol) && garantia.id_sucursal !== req.user?.id_sucursal) {
      return handleControllerError(res, new Error('No autorizado'), 'No tienes acceso a esta garantía', 403);
    }
    const notas = await listNotasByGarantia(id_garantia);
    return sendSuccess(res, notas);
  } catch (error) {
    return handleControllerError(res, error, 'No se pudieron obtener las notas');
  }
}

export async function agregarNotaGarantia(req, res) {
  try {
    if (!req.user) {
      return handleControllerError(res, new Error('Usuario no autenticado'), 'Usuario no autenticado', 401);
    }
    const id_garantia = toPositiveInt(req.params?.id);
    if (!id_garantia) {
      return handleControllerError(res, new Error('ID inválido'), 'ID de garantía inválido', 400);
    }
    const nota = req.body?.nota?.trim();
    if (!nota) {
      return handleControllerError(res, new Error('Nota vacía'), 'La nota es obligatoria', 400);
    }
    const garantia = await getGarantiaById(id_garantia);
    if (!garantia) {
      return handleControllerError(res, new Error('No encontrada'), 'Garantía no encontrada', 404);
    }
    if (!isAdmin(req.user?.rol) && garantia.id_sucursal !== req.user?.id_sucursal) {
      return handleControllerError(res, new Error('No autorizado'), 'No tienes acceso a esta garantía', 403);
    }
    await createNotaGarantia(id_garantia, {
      id_usuario: req.user?.id_usuario ?? null,
      nota
    });
    const notas = await listNotasByGarantia(id_garantia);
    return sendSuccess(res, notas, 201);
  } catch (error) {
    return handleControllerError(res, error, 'No se pudo agregar la nota');
  }
}

export async function eliminarNotaGarantia(req, res) {
  try {
    if (!req.user) {
      return handleControllerError(res, new Error('Usuario no autenticado'), 'Usuario no autenticado', 401);
    }
    const id_nota = toPositiveInt(req.params?.id_nota);
    if (!id_nota) {
      return handleControllerError(res, new Error('ID inválido'), 'ID de nota inválido', 400);
    }
    const affected = await deleteNotaGarantia(id_nota);
    if (!affected) {
      return handleControllerError(res, new Error('No encontrada'), 'Nota no encontrada', 404);
    }
    return sendSuccess(res, { eliminado: true });
  } catch (error) {
    return handleControllerError(res, error, 'No se pudo eliminar la nota');
  }
}
