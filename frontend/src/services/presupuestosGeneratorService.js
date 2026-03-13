import api from './api';
import { buildLogoUrl } from '../utils/media.js';

const ensureArray = payload => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.results)) return payload.results;
  return [];
};

const mapSucursal = sucursal => {
  if (!sucursal) return null;
  const source =
    sucursal?.sucursal ??
    sucursal?.data ??
    sucursal;
  const payload = source || sucursal;
  return {
    id_sucursal: payload.id_sucursal ?? payload.id ?? null,
    nombre: payload.nombre ?? '',
    direccion: payload.direccion ?? '',
    telefono: payload.telefono ?? null,
    logo: payload.logo ?? '',
    logo_url: payload.logo ? buildLogoUrl(payload.logo) : '',
  };
};

const mapVendedor = vendedor => ({
  id_vendedor: vendedor?.id_vendedor ?? vendedor?.id ?? null,
  nombre: vendedor?.nombre ?? '',
  apellido: vendedor?.apellido ?? '',
});

const numberOrNull = value =>
  value === null || value === undefined || value === ''
    ? null
    : Number(value);

const mapSellado = row => ({
  id: row?.id,
  modelo: row?.modelo ?? '',
  almacenamiento: row?.almacenamiento ?? '',
  precioUSD: numberOrNull(row?.precioUSD ?? row?.precio_usd),
  oferta_tarjeta: numberOrNull(row?.oferta_tarjeta),
});

const mapUsado = row => ({
  id: row?.id,
  modelo: row?.modelo ?? '',
  almacenamiento: row?.almacenamiento ?? '',
  bateria: row?.bateria ?? '',
  precioUSD: numberOrNull(row?.precioUSD ?? row?.precio_usd),
  oferta_tarjeta: numberOrNull(row?.oferta_tarjeta),
});

const mapMultimarca = row => ({
  id: row?.id,
  marca: row?.marca ?? '',
  modelo: row?.modelo ?? '',
  almacenamiento: row?.almacenamiento ?? '',
  ram: row?.ram ?? '',
  precioARS: numberOrNull(row?.precioARS ?? row?.precio_ars),
  oferta_tarjeta: numberOrNull(row?.oferta_tarjeta)
});

const mapProducto = row => ({
  id: row?.id_producto ?? row?.id,
  nombre: row?.nombre ?? '',
  categoria: row?.categoria ?? '',
  marca: row?.marca ?? '',
  stock: Number(row?.stock ?? 0),
  precioARS: numberOrNull(row?.precio?.precio_venta ?? row?.precio_venta),
  moneda: row?.precio?.moneda ?? row?.moneda ?? 'ARS',
});

const presupuestosGeneratorService = {
  async getSucursal(id) {
    if (!id) return null;
    const response = await api.get(`/api/sucursales/${id}`);
    return mapSucursal(response?.data ?? response);
  },

  async getVendedores(id_sucursal) {
    if (!id_sucursal) return [];
    const response = await api.get('/api/vendedores', { sucursal: id_sucursal });
    return ensureArray(response).map(mapVendedor);
  },

  async getSellados(id_sucursal) {
    if (!id_sucursal) return [];
    const response = await api.get('/api/presupuestos/sellados', { sucursal: id_sucursal });
    return ensureArray(response).map(mapSellado);
  },

  async getUsados(id_sucursal) {
    if (!id_sucursal) return [];
    const response = await api.get('/api/presupuestos/usados', { sucursal: id_sucursal });
    return ensureArray(response).map(mapUsado);
  },

  async getMultimarca(id_sucursal) {
    if (!id_sucursal) return [];
    const response = await api.get('/api/presupuestos/multimarca', { sucursal: id_sucursal });
    return ensureArray(response).map(mapMultimarca);
  },

  async getProductos(id_sucursal) {
    if (!id_sucursal) return [];
    const response = await api.get('/api/productos', { id_sucursal });
    const list = ensureArray(response);
    return list.filter(p => {
      const mapped = mapProducto(p);
      return mapped.precioARS != null && mapped.precioARS > 0 && mapped.stock > 0;
    }).map(mapProducto);
  },
};

export default presupuestosGeneratorService;

