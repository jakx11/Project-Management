import { describe, expect, it } from 'vitest';
import { subfolderProblem } from './subfolder';

describe('T021: nombre de la subcarpeta propia (const. 16)', () => {
  it.each(['', 'ana', 'landino', 'Equipo A', 'ana.perez', 'a-b_c', 'ñandú'])('acepta «%s»', (name) => {
    expect(subfolderProblem(name)).toBeNull();
  });

  it.each([
    'a/b',
    'a\\b',
    '..',
    '.',
    '...',
    '..ana',
    'ana.',
    'ana ',
    ' ana',
    'C:',
    'a*b',
    'a?b',
    'a"b',
    'a<b',
    'a>b',
    'a|b',
    'a\u0000b',
    'a\u001fb',
    'CON',
    'nul',
    'Aux.txt',
    'COM1',
    'lpt9',
    'x'.repeat(81),
  ])('rechaza «%s» con un motivo en español', (name) => {
    expect(subfolderProblem(name)).toEqual(expect.any(String));
  });
});
