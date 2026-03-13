import http from 'http';
import https from 'https';
import { currencyConfig } from '../config/env.js';

const REQUEST_TIMEOUT = 8000;
const USER_AGENT = 'SistemaCotizaciones/1.0 (+sistema-interno)';

const SOURCES = [
  {
    name: 'dolarapi.com',
    url: 'https://dolarapi.com/v1/dolares/blue',
    parser: data => data?.venta
  },
  {
    name: 'bluelytics-https',
    url: 'https://api.bluelytics.com.ar/v2/latest',
    parser: data => data?.blue?.value_sell
  },
  {
    name: 'bluelytics-http',
    url: 'http://api.bluelytics.com.ar/v2/latest',
    parser: data => data?.blue?.value_sell
  }
];

let cache = {
  timestamp: 0,
  value: null
};

const requestRaw = url =>
  new Promise((resolve, reject) => {
    const client = url.startsWith('https') ? https : http;
    const req = client.request(
      url,
      {
        method: 'GET',
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'application/json'
        }
      },
      res => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', chunk => {
          body += chunk;
        });
        res.on('end', () => {
          if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
            resolve(body);
          } else {
            reject(new Error(`HTTP ${res.statusCode} desde ${url}`));
          }
        });
      }
    );

    req.setTimeout(REQUEST_TIMEOUT, () => {
      req.destroy(new Error(`Timeout de ${REQUEST_TIMEOUT}ms con ${url}`));
    });

    req.on('error', reject);
    req.end();
  });

const parseJson = raw => {
  try {
    return JSON.parse(raw);
  } catch (error) {
    throw new Error(`JSON inválido: ${error.message}`);
  }
};

const trySource = async source => {
  try {
    const response = await requestRaw(source.url);
    const data = parseJson(response);
    const value = Number(source.parser(data));
    if (Number.isFinite(value) && value > 0) {
      return {
        base: value,
        source: source.name
      };
    }
    throw new Error('Valor numérico inválido');
  } catch (error) {
    console.warn(`[Cotizaciones] Fuente ${source.name} falló: ${error.message}`);
    return null;
  }
};

const fetchFromSources = async () => {
  for (const source of SOURCES) {
    const result = await trySource(source);
    if (result) {
      return result;
    }
  }
  return {
    base: currencyConfig.usdBlueDefaultSell,
    source: 'valor_por_defecto'
  };
};

const buildPayload = (base, source) => {
  const margin = currencyConfig.usdBlueMargin;
  const finalValue = Number(base) + margin;
  return {
    valorBase: Number(base),
    margen: margin,
    valorConMargen: finalValue,
    fuente: source,
    actualizadoEn: new Date().toISOString()
  };
};

export const obtenerCotizacionBlue = async ({ forceRefresh = false } = {}) => {
  const now = Date.now();
  const currentMargin = currencyConfig.usdBlueMargin;
  
  // Verificar si el cache es válido Y si el margen no ha cambiado
  const cacheIsValid =
    !forceRefresh && 
    cache.value && 
    now - cache.timestamp < currencyConfig.usdBlueCacheTtl &&
    cache.value.margen === currentMargin; // Si el margen cambió, invalidar el cache

  if (cacheIsValid) {
    return cache.value;
  }

  const { base, source } = await fetchFromSources();
  const payload = buildPayload(base, source);
  cache = {
    timestamp: now,
    value: payload
  };
  return payload;
};

export const limpiarCacheCotizacionBlue = () => {
  cache = { timestamp: 0, value: null };
};

