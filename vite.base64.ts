import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

// `import b64 from './libro.xlsx?base64'`: el archivo va dentro del paquete de main, sin reglas de empaquetado, y
// se resuelve igual en la compilación y en Vitest.
export const base64Asset = (): Plugin => ({
  name: 'pulse-base64-asset',
  enforce: 'pre',
  load(id) {
    if (!id.endsWith('?base64')) return null;
    const file = id.slice(0, -'?base64'.length);
    this.addWatchFile(file);
    return `export default ${JSON.stringify(readFileSync(file).toString('base64'))};`;
  },
});
