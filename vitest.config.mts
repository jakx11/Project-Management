import { defineConfig } from 'vitest/config';
import { base64Asset } from './vite.base64';

// Pruebas de unidad e integración. Las e2e (Electron real) van aparte (T027).
export default defineConfig({
  plugins: [base64Asset()],
  test: {
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    environment: 'node',
    setupFiles: ['./vitest.setup.ts'],
    globals: true,
    // Con toda la suite en paralelo, las pruebas con axe (varias pestañas) superan los 5 s por defecto sin estar rotas.
    testTimeout: 20_000,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/**/*.perf.ts',
        'src/renderer/test-utils.tsx',
        'src/modules/pmo/ui/test-fixtures.ts',
        'src/**/*.d.ts',
        'src/main/main.ts',
        'src/renderer/main.tsx',
      ],
      reporter: ['text', 'html'],
      // Constitución 7: ≥ 80 % de líneas. Se afina por área (dominio, base, publicación, exportación) al crearlas.
      thresholds: { lines: 80 },
    },
  },
});
