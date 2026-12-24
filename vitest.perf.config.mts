import { defineConfig } from 'vitest/config';
import { base64Asset } from './vite.base64';

// Rendimiento (T113, AC13): mide tiempo real, así que corre aparte y sin otras pruebas en paralelo.
// `npm test` no lo corre: con la suite entera en paralelo el reloj no es fiable. `npm run perf` sí.
export default defineConfig({
  plugins: [base64Asset()],
  test: {
    include: ['src/**/*.perf.ts'],
    environment: 'node',
    globals: true,
    fileParallelism: false,
    maxWorkers: 1,
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
