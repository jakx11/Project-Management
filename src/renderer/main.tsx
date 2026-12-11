import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { clientOf } from './api';
import './fonts';
import './pulse.css';
import './matrix.css';
import './screens.css';

const container = document.getElementById('root');
if (!container) {
  throw new Error('No se encontró el contenedor #root de la interfaz.');
}

declare global {
  interface Window {
    /** Única puerta de la interfaz al proceso principal (preload). */
    pulse: import('../preload/api').PulseApi;
  }
}

createRoot(container).render(
  <StrictMode>
    <App client={clientOf(window.pulse)} />
  </StrictMode>,
);
