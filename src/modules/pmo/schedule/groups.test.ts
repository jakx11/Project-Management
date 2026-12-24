import { insertIndexFor, nextStepTaskId, stepGroups } from './groups';
import { task } from './test-fixtures';

const NAMES = Array.from({ length: 12 }, (_, i) => ({ n: i + 1, name: `Nombre ${String(i + 1)}` }));

describe('stepGroups: el cronograma de una planta por sus 12 pasos (CP-06)', () => {
  it('los 12 pasos en orden, aun vacíos, con sus tareas en el orden de la tabla', () => {
    const groups = stepGroups([task({ id: 'P8-02' }), task({ id: 'P1-01' }), task({ id: 'P8-01' })], NAMES);
    expect(groups.map((g) => g.step)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(groups[7]).toMatchObject({ title: 'Paso 8 · Nombre 8', indexes: [0, 2] });
    expect(groups[0]).toMatchObject({ indexes: [1] });
    expect(groups[1]).toMatchObject({ indexes: [], pct: null });
  });

  it('lo que no es de ningún paso va al final, en «Sin paso», solo si lo hay', () => {
    const groups = stepGroups([task({ id: '7' }), task({ id: 'P2-01' })], NAMES);
    expect(groups).toHaveLength(13);
    expect(groups[12]).toMatchObject({ step: null, title: 'Sin paso', indexes: [0] });
  });

  it('el avance del paso pesa por duración, como el global', () => {
    const groups = stepGroups(
      [task({ id: 'P1-01', durationDays: 3, progressPct: 100 }), task({ id: 'P1-02', durationDays: 1 })],
      NAMES,
    );
    expect(groups[0]?.pct).toBe(75);
  });

  it('sin el nombre del paso queda «Paso n»', () => {
    expect(stepGroups([], [])[2]?.title).toBe('Paso 3');
  });
});

describe('agregar en un paso', () => {
  const tasks = [task({ id: 'P1-01' }), task({ id: 'P1-04' }), task({ id: 'P3-01' }), task({ id: 'X' })];

  it('propone el siguiente ID del paso', () => {
    expect(nextStepTaskId(tasks, 1)).toBe('P1-05');
    expect(nextStepTaskId(tasks, 8)).toBe('P8-01');
    expect(nextStepTaskId([task({ id: 'p12-99' })], 12)).toBe('P12-100');
  });

  it('la pone después de la última del paso; si el paso está vacío, antes del siguiente', () => {
    expect(insertIndexFor(tasks, 1)).toBe(2);
    expect(insertIndexFor(tasks, 2)).toBe(2);
    expect(insertIndexFor(tasks, 3)).toBe(3);
    expect(insertIndexFor(tasks, 9)).toBe(4);
  });
});
