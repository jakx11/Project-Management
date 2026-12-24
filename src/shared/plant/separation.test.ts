import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

// Constitución 10: `modules/pmo` y `modules/energy-plants` no se importan entre sí; lo común vive en `shared`.

const SRC = path.resolve(__dirname, '../..');

const sources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sources(full);
    return /\.tsx?$/.test(entry.name) ? [full] : [];
  });

/** Archivos de `dir` que importan algo dentro de `forbidden` (rutas relativas resueltas). */
const offenders = (dir: string, forbidden: string): string[] =>
  sources(path.join(SRC, dir)).filter((file) =>
    [...readFileSync(file, 'utf8').matchAll(/(?:from|import\()\s*['"](\.[^'"]+)['"]/g)].some((match) => {
      const target = path.resolve(path.dirname(file), match[1] ?? '');
      return target.startsWith(path.join(SRC, forbidden) + path.sep);
    }),
  );

describe('separación de módulos (constitución 10)', () => {
  it('pmo no importa de energy-plants', () => {
    expect(offenders('modules/pmo', 'modules/energy-plants')).toEqual([]);
  });
  it('energy-plants no importa de pmo', () => {
    expect(sources(path.join(SRC, 'modules/energy-plants')).length).toBeGreaterThan(0);
    expect(offenders('modules/energy-plants', 'modules/pmo')).toEqual([]);
  });
  it('shared no importa de ningún módulo', () => {
    // Las pruebas de `shared` sí pueden componer módulos (respaldo y migraciones usan el esquema PMO).
    expect(offenders('shared', 'modules').filter((file) => !file.includes('.test.'))).toEqual([]);
  });
});
