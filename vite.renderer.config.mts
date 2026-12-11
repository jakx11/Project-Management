import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { injectCspMeta } from './src/main/security';

// La CSP estricta solo va en el paquete: el servidor de desarrollo de Vite necesita scripts en línea (HMR).
const productionCsp = (): Plugin => ({
  name: 'pulse-production-csp',
  apply: 'build',
  transformIndexHtml: (html) => injectCspMeta(html),
});

// https://vitejs.dev/config
export default defineConfig({
  plugins: [react(), productionCsp()],
});
