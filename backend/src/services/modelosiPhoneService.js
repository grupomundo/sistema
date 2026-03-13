import { findModeloIphone, listModelosIphone } from '../models/modelosiPhoneModel.js';
import { notFound } from '../utils/errors.js';

export const obtenerModelosIphone = async () => listModelosIphone();

export async function obtenerModeloIphone(modelo) {
  const data = await findModeloIphone(modelo);
  if (!data) throw notFound('Modelo de iPhone');
  return data;
}

