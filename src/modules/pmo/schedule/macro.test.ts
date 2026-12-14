import { describe, expect, it } from 'vitest';
import { computeSchedule, PHASE_NAMES } from './compute';
import { macroTasks } from './macro';
import { schedule } from './test-fixtures';
import { scheduleIssues } from './validate';
import { of } from './vigentes';

// T518 (CA-10, S11): las 4 tareas macro de un proyecto nuevo con cronograma.

describe('macroTasks', () => {
  it('son 4, con los nombres y las fases del ciclo PULSE, IDs M-1 a M-4 y sin fechas', () => {
    const tasks = macroTasks();
    expect(tasks.map((t) => [t.id, t.activity, t.phase])).toEqual([
      ['M-1', 'Inicio', 2],
      ['M-2', 'Planificación y Diseño', 3],
      ['M-3', 'Ejecución e Implementación', 4],
      ['M-4', 'Transferencia y Cierre', 6],
    ]);
    expect(PHASE_NAMES[2]).toBe('Inicio');
    expect(PHASE_NAMES[4]).toBe('Ejecución');
    for (const t of tasks) {
      expect(t).toMatchObject({
        owner: null,
        front: null,
        isMilestone: false,
        dependsOn: null,
        durationDays: null,
        plannedStart: null,
        plannedEnd: null,
        actualStart: null,
        actualEnd: null,
        baselineStart: null,
        baselineEnd: null,
        progressPct: null,
        notes: null,
        acceptanceCriteria: null,
      });
    }
  });

  it('cada llamada devuelve objetos nuevos (no se comparten ni se congelan)', () => {
    const a = macroTasks();
    const first = a[0];
    if (first === undefined) throw new Error('sin macro');
    first.activity = 'otra';
    expect(macroTasks()[0]?.activity).toBe('Inicio');
  });

  it('pasan la validación y el cálculo sin fechas', () => {
    const s = schedule(macroTasks());
    expect(scheduleIssues(s)).toEqual([]);
    const c = computeSchedule(s, '2027-03-01');
    expect(c.tasks.every((t) => t.status === 'No iniciada' && t.effectivePct === 0)).toBe(true);
    expect(() => of(s, { milestones: [], progressPct: null }, '2027-03-01')).not.toThrow();
  });
});
