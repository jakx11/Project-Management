import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { APP_NAME } from '../shared/app-info';
import './fonts';
import './base.css';

const container = document.getElementById('root');
if (!container) {
  throw new Error('No se encontró el contenedor #root de la interfaz.');
}

createRoot(container).render(
  <StrictMode>
    <main>
      <h1>{APP_NAME}</h1>
    </main>
  </StrictMode>,
);
