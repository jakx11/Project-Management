import { describe, expect, it } from 'vitest';
import { LIST_COLUMNS } from '../export/format';
import { VOCABULARIES } from './read-workbook';

// Las listas del lector son las de la hoja Listas del Excel PULSE (`export/format.ts`): si se separan, falla.
describe('vocabularios del lector', () => {
  it.each(Object.entries(VOCABULARIES))('«%s» coincide con la hoja Listas', (header, values) => {
    const list = LIST_COLUMNS.find((c) => c.header === header);
    expect(list?.values).toEqual(values);
  });

  it('cubre todas las listas de la hoja Listas que el lector usa (menos PC y modo, que no se leen como lista)', () => {
    const ignored = new Set(['Punto de Control', 'Modo de aprobación', 'Estado del beneficio']);
    const missing = LIST_COLUMNS.map((c) => c.header).filter((h) => !ignored.has(h) && !(h in VOCABULARIES));
    expect(missing).toEqual([]);
  });
});
