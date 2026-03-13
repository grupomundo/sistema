import {
  createCheque,
  deleteCheque,
  getChequeById,
  listCheques,
  updateCheque
} from '../models/chequeModel.js';
import { notFound } from '../utils/errors.js';
import { deleteChequeFile } from '../utils/storage.js';

export const listarChequesService = ({ id_sucursal = null } = {}) =>
  listCheques({ id_sucursal });

export async function obtenerChequeService(id_cheque) {
  const cheque = await getChequeById(id_cheque);
  if (!cheque) throw notFound('Cheque');
  return cheque;
}

export async function crearChequeService(payload) {
  const id_cheque = await createCheque(payload);
  return obtenerChequeService(id_cheque);
}

export async function actualizarChequeService(id_cheque, payload) {
  const existente = await getChequeById(id_cheque);
  if (!existente) throw notFound('Cheque');

  await updateCheque(id_cheque, payload);

  if (payload.archivo && existente.archivo && existente.archivo !== payload.archivo) {
    await deleteChequeFile(existente.archivo);
  }

  if (Object.prototype.hasOwnProperty.call(payload, 'archivo') && !payload.archivo && existente.archivo) {
    await deleteChequeFile(existente.archivo);
  }

  return obtenerChequeService(id_cheque);
}

export async function eliminarChequeService(id_cheque) {
  const existente = await getChequeById(id_cheque);
  if (!existente) throw notFound('Cheque');
  if (existente.archivo) {
    await deleteChequeFile(existente.archivo);
  }
  await deleteCheque(id_cheque);
  return { id_cheque, eliminado: true };
}
