import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DECLARATIONS, TEXTS, text } from './texts';

// T411 · CT-26. Cada línea del apéndice del boceto, sin el sufijo «_(estado NN)_», está en `texts.ts`.

const BOCETO = resolve(__dirname, '../../../../02-DOCS/wiki/sdd/progress/pmo-transferencia-cierre-boceto.md');
const src = readFileSync(BOCETO, 'utf8');
const appendix = src
  .slice(src.indexOf('## Apéndice — Textos nuevos'))
  .split('\n')
  .filter((l) => l.startsWith('- '))
  .map((l) => l.slice(2).replace(/\s*_\(estado \d+\)_\s*$/, ''));

describe('textos aprobados', () => {
  it('el apéndice trae 212 líneas y cada una está en texts.ts (212 de 212)', () => {
    expect(appendix).toHaveLength(212);
    const values = new Set<string>(Object.values(TEXTS));
    const missing = appendix.filter((l) => !values.has(l));
    expect(missing).toEqual([]);
    expect(Object.keys(TEXTS)).toHaveLength(212);
  });

  it('las dos declaraciones de aceptación se exportan por clave', () => {
    expect(DECLARATIONS.transfer.startsWith('Operaciones declara')).toBe(true);
    expect(DECLARATIONS.final.startsWith('Se acepta de forma final')).toBe(true);
    expect(text('t001')).toBe(TEXTS.t001);
  });
});
