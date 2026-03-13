// Asegurar que Request y Response estén disponibles antes de importar axios
// Esto previene el error "Cannot destructure property 'Request' of 'undefined'"
if (typeof globalThis.Request === 'undefined' && typeof Request !== 'undefined') {
  globalThis.Request = Request;
}
if (typeof globalThis.Response === 'undefined' && typeof Response !== 'undefined') {
  globalThis.Response = Response;
}
if (typeof globalThis.fetch === 'undefined' && typeof fetch !== 'undefined') {
  globalThis.fetch = fetch;
}

import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const http = axios.create({
  baseURL: API_URL,
  timeout: 120000, // 2 minutos de timeout para peticiones grandes
});

// Interceptor para agregar token JWT automáticamente
http.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Interceptor para manejar errores 401 y 500
http.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const code = error?.code;
    const message = error?.message;
    
    // Error HTTP2 Protocol Error
    if (code === 'ERR_HTTP2_PROTOCOL_ERROR' || message?.includes('HTTP2') || message?.includes('ERR_HTTP2')) {
      return Promise.reject(new Error('Error de conexión HTTP2: La respuesta es demasiado grande. Intenta con un rango de fechas más pequeño o menos registros.'));
    }
    
    // Error de timeout
    if (code === 'ECONNABORTED' || message?.includes('timeout')) {
      return Promise.reject(new Error('La solicitud tardó demasiado. Intenta con un rango de fechas más pequeño.'));
    }
    
    // Error de red
    if (code === 'ERR_NETWORK' || message?.includes('Network Error')) {
      return Promise.reject(new Error('Error de red. Verifica tu conexión a internet e intenta nuevamente.'));
    }
    
    // Error 401: No autorizado - limpiar sesión y redirigir a login
    if (status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('usuario');
      localStorage.removeItem('id_sucursal');
      localStorage.removeItem('sucursal');
      // Redirigir a login si no estamos ya ahí
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
      return Promise.reject(new Error('Sesión expirada. Por favor, inicia sesión nuevamente.'));
    }
    
    // Error 500: Error del servidor - preservar el mensaje del backend si existe
    if (status === 500) {
      const serverMsg =
        error?.response?.data?.error ||
        error?.response?.data?.message ||
        'Error del servidor. Por favor, intenta nuevamente más tarde.';
      return Promise.reject(new Error(serverMsg));
    }
    
    // Otros errores
    return Promise.reject(error);
  }
);

const buildErrorMessage = (error) => {
  const responseData = error?.response?.data;
  if (responseData?.message) return responseData.message;
  if (responseData?.error) return responseData.error;
  if (Array.isArray(responseData?.errors) && responseData.errors.length > 0) {
    return responseData.errors.map((entry) => entry?.message ?? String(entry)).join(' | ');
  }
  if (typeof responseData === 'string' && responseData.trim() !== '') {
    return responseData;
  }
  if (responseData && typeof responseData === 'object') {
    try {
      return JSON.stringify(responseData);
    } catch {
      // ignore JSON errors
    }
  }
  return error?.message || 'Error desconocido con la API';
};

const normalizeError = (error) => {
  const message = buildErrorMessage(error);
  return Promise.reject(new Error(message));
};

const request = (promise) =>
  promise
    .then((response) => response?.data ?? response)
    .catch((error) => normalizeError(error));

const withParams = (params, config = {}) => {
  if (!params || Object.keys(params).length === 0) {
    return config;
  }
  return { ...config, params };
};

const api = {
  get: (endpoint, params, config) => request(http.get(endpoint, withParams(params, config))),
  post: (endpoint, data, config) => request(http.post(endpoint, data, config)),
  put: (endpoint, data, config) => request(http.put(endpoint, data, config)),
  patch: (endpoint, data, config) => request(http.patch(endpoint, data, config)),
  delete: (endpoint, config) => request(http.delete(endpoint, config)),
  instance: http,
};

export default api;

