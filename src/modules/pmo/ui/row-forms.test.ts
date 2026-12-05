import { describe, expect, it } from 'vitest';
import { idError, nextId } from './row-forms';

describe('T034 nextId e idError', () => {
  it('propone el siguiente libre sin distinguir mayúsculas ni espacios, y H-01 si no hay ninguno', () => {
    expect(nextId('H', [])).toBe('H-01');
    expect(nextId('H', ['H-01', ' h-07 ', null, 'x'])).toBe('H-08');
    expect(nextId('PR', ['pr-1'])).toBe('PR-02');
  });

  it('idError: vacío, repetido de otra fila (recortado y sin mayúsculas) o nada', () => {
    expect(idError('  ', ['H-01'])).toBe('El ID es obligatorio.');
    expect(idError(' h-01 ', [null, 'H-01'])).toBe('El ID H-01 ya está en otra fila.');
    expect(idError('H-02', ['H-01', null])).toBeNull();
  });
});
