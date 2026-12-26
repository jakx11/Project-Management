// `npm run manual [-- <carpeta>]`: recorre la app real con datos inventados, toma las capturas y arma
// «Manual de usuario.html» (spec cambios-2-4, CR-14 a CR-16). Carpeta por defecto: `out/manual`.
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const out = path.resolve(root, process.argv[2] ?? 'out/manual');
const vitest = path.join(root, 'node_modules', 'vitest', 'vitest.mjs');

const run = spawnSync(process.execPath, [vitest, 'run', '--config', 'vitest.e2e.config.mts'], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, PULSE_MANUAL_DIR: out },
});
process.exit(run.status ?? 1);
