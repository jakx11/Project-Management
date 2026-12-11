import { describe, expect, it } from 'vitest';
import { createUndoStore } from './undo-store';
import type { UndoRecord } from './types';

// T340 (plan pmo-cronograma §3.5): UN registro de deshacer para toda la app, compartido por las dos importaciones.

const record = (source: UndoRecord['source']): UndoRecord => ({
  source,
  revisionAfter: 4,
  entries: [{ kind: 'completed', id: 'P-001', before: {} }],
});

describe('UndoStore (T340)', () => {
  it('CR-34: empieza vacío; set guarda el registro con su origen y get lo devuelve', () => {
    const store = createUndoStore();
    expect(store.get()).toBeNull();
    store.set(record('cronograma'));
    expect(store.get()).toEqual(record('cronograma'));
  });

  it('CR-34: un registro nuevo reemplaza al anterior, venga de donde venga; clear lo borra', () => {
    const store = createUndoStore();
    store.set(record('portafolio'));
    store.set(record('cronograma'));
    expect(store.get()?.source).toBe('cronograma');
    store.set(record('portafolio'));
    expect(store.get()?.source).toBe('portafolio');
    store.clear();
    expect(store.get()).toBeNull();
  });

  it('dos almacenes no se pisan', () => {
    const a = createUndoStore();
    const b = createUndoStore();
    a.set(record('cronograma'));
    expect(b.get()).toBeNull();
  });
});
