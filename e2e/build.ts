import { builtinModules } from 'node:module';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { build, type InlineConfig } from 'vite';
import { base64Asset } from '../vite.base64';

// Compila main, preload y renderer SIN empaquetar para que Playwright maneje la app Electron real.
// El paquete (`electron-forge package`) activa fusibles (RunAsNode y EnableNodeCliInspectArguments apagados) que
// impiden a Playwright conectarse; por eso las e2e usan este compilado, con las mismas fuentes y configs de Vite.
// El renderer sale con la CSP de producción (`vite.renderer.config.mts`), igual que en el paquete.

export const ROOT = path.resolve(import.meta.dirname, '..');
export const APP_DIR = path.join(ROOT, '.vite', 'e2e');

const external = [
  'electron',
  '@aws-sdk/client-s3',
  ...builtinModules.flatMap((m) => [m, `node:${m}`]),
  /^node:/,
];

/** Main y preload: un solo archivo CommonJS por entrada, como los deja el plugin de Vite de Forge. */
const nodeBundle = (entry: string, define: Record<string, string>): InlineConfig => ({
  root: ROOT,
  configFile: false,
  plugins: [base64Asset()],
  clearScreen: false,
  logLevel: 'error',
  define,
  resolve: { conditions: ['node'], mainFields: ['module', 'jsnext:main', 'jsnext'] },
  build: {
    outDir: path.join(APP_DIR, 'build'),
    emptyOutDir: false,
    copyPublicDir: false,
    minify: false,
    rollupOptions: {
      external,
      input: path.join(ROOT, entry),
      output: { format: 'cjs', codeSplitting: false, entryFileNames: '[name].cjs' },
    },
  },
});

export async function buildApp(): Promise<string> {
  rmSync(APP_DIR, { recursive: true, force: true });
  mkdirSync(APP_DIR, { recursive: true });
  await build(
    nodeBundle('src/main/main.ts', {
      // Sin servidor de desarrollo: la ventana carga el HTML compilado (`file://`).
      MAIN_WINDOW_VITE_DEV_SERVER_URL: 'undefined',
      MAIN_WINDOW_VITE_NAME: JSON.stringify('main_window'),
    }),
  );
  await build(nodeBundle('src/preload/preload.ts', {}));
  await build({
    root: ROOT,
    configFile: path.join(ROOT, 'vite.renderer.config.mts'),
    clearScreen: false,
    logLevel: 'error',
    base: './',
    build: { outDir: path.join(APP_DIR, 'renderer', 'main_window'), emptyOutDir: true },
  });
  writeFileSync(
    path.join(APP_DIR, 'package.json'),
    JSON.stringify({
      name: 'pulse-pmo',
      productName: 'PULSE PMO',
      version: '0.0.0-e2e',
      main: 'build/main.cjs',
    }),
  );
  return APP_DIR;
}
