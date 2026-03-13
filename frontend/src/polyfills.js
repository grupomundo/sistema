// POLYFILLS CRÍTICOS - Este archivo DEBE ser importado primero
// Asegurar que Request, Response y fetch estén disponibles en TODOS los contextos
// antes de que cualquier otra librería (como axios) intente usarlos

// Ejecutar inmediatamente sin IIFE para máxima prioridad
'use strict';

// Obtener Request del contexto más disponible
let RequestClass = null;
if (typeof Request !== 'undefined') {
  RequestClass = Request;
} else if (typeof window !== 'undefined' && window.Request) {
  RequestClass = window.Request;
} else if (typeof globalThis !== 'undefined' && globalThis.Request) {
  RequestClass = globalThis.Request;
} else if (typeof self !== 'undefined' && self.Request) {
  RequestClass = self.Request;
}

// Obtener Response del contexto más disponible
let ResponseClass = null;
if (typeof Response !== 'undefined') {
  ResponseClass = Response;
} else if (typeof window !== 'undefined' && window.Response) {
  ResponseClass = window.Response;
} else if (typeof globalThis !== 'undefined' && globalThis.Response) {
  ResponseClass = globalThis.Response;
} else if (typeof self !== 'undefined' && self.Response) {
  ResponseClass = self.Response;
}

// Obtener fetch del contexto más disponible
let fetchFn = null;
if (typeof fetch !== 'undefined') {
  fetchFn = fetch;
} else if (typeof window !== 'undefined' && window.fetch) {
  fetchFn = window.fetch;
} else if (typeof globalThis !== 'undefined' && globalThis.fetch) {
  fetchFn = globalThis.fetch;
} else if (typeof self !== 'undefined' && self.fetch) {
  fetchFn = self.fetch;
}

// Asignar a TODOS los contextos posibles para máxima compatibilidad
if (RequestClass) {
  if (typeof globalThis !== 'undefined') globalThis.Request = RequestClass;
  if (typeof window !== 'undefined') window.Request = RequestClass;
  if (typeof self !== 'undefined') self.Request = RequestClass;
}

if (ResponseClass) {
  if (typeof globalThis !== 'undefined') globalThis.Response = ResponseClass;
  if (typeof window !== 'undefined') window.Response = ResponseClass;
  if (typeof self !== 'undefined') self.Response = ResponseClass;
}

if (fetchFn) {
  if (typeof globalThis !== 'undefined') globalThis.fetch = fetchFn;
  if (typeof window !== 'undefined') window.fetch = fetchFn;
  if (typeof self !== 'undefined') self.fetch = fetchFn;
}
