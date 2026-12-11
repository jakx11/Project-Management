// `npm run e2e:shots [-- <carpeta>]`: captura cada pantalla de la app real (T028).
// Carpeta de salida por defecto: 02-DOCS/wiki/sdd/progress/img/pmo-proyecto-t028/
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const out = path.resolve(root, process.argv[2] ?? '02-DOCS/wiki/sdd/progress/img/pmo-proyecto-t028');
const vitest = path.join(root, 'node_modules', 'vitest', 'vitest.mjs');

const run = spawnSync(process.execPath, [vitest, 'run', '--config', 'vitest.e2e.config.mts'], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, PULSE_SHOTS_DIR: out },
});
process.exit(run.status ?? 1);
