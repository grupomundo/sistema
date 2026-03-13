import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { nodePolyfills } from 'vite-plugin-node-polyfills';

// Patch defensivo para axios (build): evita crash por destructuring sobre undefined
// Error típico en producción:
// "Cannot destructure property 'Request' of 'undefined' as it is undefined."
// Proviene de axios/lib/adapters/fetch.js:
// const globalFetchAPI = (({Request, Response}) => ({ Request, Response }))(utils.global);
// Si por resolución/treeshake/minify `utils.global` termina como `undefined`, explota al importar.
const patchAxiosFetchAdapter = () => ({
  name: 'patch-axios-fetch-adapter',
  enforce: 'pre',
  transform(code, id) {
    if (!id) return null;

    // Normalizar separadores por compatibilidad (win/mac/linux)
    const normalizedId = id.replaceAll('\\', '/');

    // Vite puede resolver axios por su árbol ESM (lib/...) o por dist (esm/...)
    const isAxiosFetchAdapter =
      normalizedId.includes('/node_modules/axios/lib/adapters/fetch.js') ||
      normalizedId.includes('/node_modules/axios/dist/esm/axios.js');

    if (!isAxiosFetchAdapter) return null;

    // Hacer el destructuring tolerante a undefined: ({Request, Response} = {})
    // Usamos un replace conservador para minimizar efectos colaterales.
    const patched = code.replace(
      /\(\(\s*\(\s*\{\s*Request\s*,\s*Response\s*\}\s*\)\s*=>\s*\(\s*\{\s*Request\s*,\s*Response\s*\}\s*\)\s*\)\s*\(/g,
      '((({Request, Response} = {}) => ({Request, Response}))('
    );

    // Fallback por si axios cambia el formato exacto (pero mantiene la misma intención)
    const patched2 = patched.replace(
      /\(\(\s*\{\s*Request\s*,\s*Response\s*\}\s*\)\s*=>\s*\(\s*\{\s*Request\s*,\s*Response\s*\}\s*\)\s*\)\s*\(\s*utils\.global\s*\)/g,
      '(({Request, Response} = {}) => ({Request, Response}))(utils.global)'
    );

    // También hay destructuring directo (NO envuelto) desde utils.global:
    // const { ReadableStream, TextEncoder } = utils.global;
    // Si utils.global es undefined, crashea en runtime (tu error actual).
    const patched3 = patched2.replace(
      /(\bconst\b|\blet\b|\bvar\b)\s*\{\s*ReadableStream\s*,\s*TextEncoder\s*\}\s*=\s*utils\.global\s*;/g,
      '$1 { ReadableStream, TextEncoder } = (utils.global || {});'
    );

    // Protección genérica para otros destructuring desde utils.global dentro del adapter:
    // const { ... } = utils.global;
    // (solo lo aplicamos en el adapter de axios para no afectar el resto del proyecto)
    const patched4 = isAxiosFetchAdapter
      ? patched3.replace(
          /(\bconst\b|\blet\b|\bvar\b)\s*\{\s*([^}]+)\s*\}\s*=\s*utils\.global\s*;/g,
          (_m, decl, inner) => `${decl} { ${inner} } = (utils.global || {});`
        )
      : patched3;

    return patched4 === code ? null : { code: patched4, map: null };
  },
});

// Plugin para inyectar polyfills de Request/Response/fetch ANTES de cualquier código
const injectPolyfillsPlugin = () => ({
  name: 'inject-polyfills',
  transformIndexHtml(html) {
    // Inyectar polyfill en el head antes de cualquier script
    const polyfillScript = `
    <script>
      (function() {
        'use strict';
        // Polyfill crítico: Asegurar Request, Response y fetch en TODOS los contextos
        const getRequest = () => {
          if (typeof Request !== 'undefined') return Request;
          if (typeof window !== 'undefined' && window.Request) return window.Request;
          if (typeof globalThis !== 'undefined' && globalThis.Request) return globalThis.Request;
          if (typeof self !== 'undefined' && self.Request) return self.Request;
          return null;
        };
        const getResponse = () => {
          if (typeof Response !== 'undefined') return Response;
          if (typeof window !== 'undefined' && window.Response) return window.Response;
          if (typeof globalThis !== 'undefined' && globalThis.Response) return globalThis.Response;
          if (typeof self !== 'undefined' && self.Response) return self.Response;
          return null;
        };
        const getFetch = () => {
          if (typeof fetch !== 'undefined') return fetch;
          if (typeof window !== 'undefined' && window.fetch) return window.fetch;
          if (typeof globalThis !== 'undefined' && globalThis.fetch) return globalThis.fetch;
          if (typeof self !== 'undefined' && self.fetch) return self.fetch;
          return null;
        };
        const RequestClass = getRequest();
        const ResponseClass = getResponse();
        const fetchFn = getFetch();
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
      })();
    </script>`;
    return html.replace('<head>', `<head>${polyfillScript}`);
  },
});

export default defineConfig({
  server: { host: true },
  plugins: [
    patchAxiosFetchAdapter(),
    injectPolyfillsPlugin(),
    react(),
    nodePolyfills({
      include: ['buffer', 'process'],
      globals: {
        Buffer: true,
        global: true,
        process: true,
      },
    }),
  ],
  define: {
    global: 'globalThis',
  },
  resolve: {
    alias: {
      buffer: 'buffer',
    },
    dedupe: ['react', 'react-dom'],
  },
  optimizeDeps: {
    esbuildOptions: {
      define: {
        global: 'globalThis',
      },
    },
    include: ['buffer'],
  },
  build: {
    target: 'esnext',
    commonjsOptions: {
      transformMixedEsModules: true,
    },
    rollupOptions: {
      output: {
        manualChunks: undefined,
      },
    },
    minify: 'esbuild',
  },
});
