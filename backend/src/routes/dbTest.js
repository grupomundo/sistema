import { Router } from 'express';
import { query } from '../db/index.js';
import { sendError, sendSuccess } from '../utils/httpResponses.js';

const router = Router();

router.get('/', async (_req, res) => {
  try {
    const rows = await query("SELECT 'ok' AS status;");
    const status = rows[0]?.status ?? 'error';
    sendSuccess(res, { db: status });
  } catch (error) {
    console.error('Error al ejecutar /db-test:', error.message);
    sendError(res, 'No se pudo verificar la base de datos', 500, { db: 'error' });
  }
});

export default router;

