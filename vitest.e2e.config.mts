import { defineConfig } from 'vitest/config';

// Pruebas e2e (T027): la app Electron real, manejada con playwright-core. Aparte de `vitest.config.mts`:
// `npm test` no las corre. `PULSE_SHOTS_DIR` (lo pone `npm run e2e:shots`) cambia el conjunto a las capturas.
const shots = process.env.PULSE_SHOTS_DIR !== undefined;

export default defineConfig({
  test: {
    include: shots ? ['e2e/**/*.shots.ts'] : ['e2e/**/*.e2e.ts'],
    environment: 'node',
    globalSetup: ['e2e/global-setup.ts'],
    // Una ventana de Electron a la vez: los recorridos comparten pantalla, foco y reloj.
    fileParallelism: false,
    maxWorkers: 1,
    testTimeout: 120_000,
    hookTimeout: 120_000,
  },
});
