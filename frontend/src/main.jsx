// IMPORTAR POLYFILLS PRIMERO - Debe ser la primera línea de importación
import './polyfills.js';

// Polyfill para Buffer (necesario para @react-pdf/renderer)
import { Buffer } from 'buffer';
if (typeof window !== 'undefined') {
  window.Buffer = window.Buffer || Buffer;
}
globalThis.Buffer = globalThis.Buffer || Buffer;

// Importaciones de React y la aplicación
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { AuthProvider } from './contexts/AuthContext.jsx';
import { DollarBlueProvider } from './contexts/DollarBlueContext.jsx';
import './App.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <AuthProvider>
    <DollarBlueProvider>
      <App />
    </DollarBlueProvider>
  </AuthProvider>
);
