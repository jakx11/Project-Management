import { describe, expect, it } from 'vitest';
import { keyDate, schedule, task } from '../schedule/test-fixtures';
import type { Task } from '../schedule/types';
import { MAX_KEY_DATES, MAX_TASKS, TEXT_LIMITS } from '../schedule/validate';
import { validateSection } from './validation';

// T322 (pmo-cronograma): la sección «schedule» entra por el mismo `validateSection` que las otras siete (forma con
// `zod`, reglas del cronograma con `scheduleIssues`), con mensajes en español y la ruta del campo. CR-21, CR-22.

const good = (id: string, over: Partial<Task> = {}) =>
  task({ id, plannedStart: '2027-03-01', plannedEnd: '2027-03-10', ...over });

const issuesOf = (rows: unknown, stored?: unknown) => {
  const result = validateSection('schedule', rows, stored);
  if (result.ok) throw new Error('debía fallar');
  return result.issues;
};

describe('validateSection — cronograma (T322)', () => {
  it('un cronograma válido (o vacío) pasa y vuelve tal cual', () => {
    const s = schedule([good('T-1'), good('T-2', { dependsOn: 'T-1' })], { cutoffDate: '2027-03-05' });
    expect(validateSection('schedule', s)).toEqual({ ok: true, value: s });
    expect(validateSection('schedule', schedule([])).ok).toBe(true);
  });

  it('CR-21: 250 tareas y 12 fechas clave se aceptan; una más de cada, no, y el aviso dice el tope', () => {
    const tasks = (n: number) => Array.from({ length: n }, (_, i) => good(`T-${String(i)}`));
    const keys = (n: number) => Array.from({ length: n }, (_, i) => keyDate({ name: `Fecha ${String(i)}` }));
    expect(
      validateSection('schedule', schedule(tasks(MAX_TASKS), { keyDates: keys(MAX_KEY_DATES) })).ok,
    ).toBe(true);

    const over = issuesOf(schedule(tasks(MAX_TASKS + 1), { keyDates: keys(MAX_KEY_DATES + 1) }));
    expect(over.map((i) => i.field)).toEqual(expect.arrayContaining(['schedule.tasks', 'schedule.keyDates']));
    expect(over.find((i) => i.field === 'schedule.tasks')?.message).toContain('250');
    expect(over.find((i) => i.field === 'schedule.keyDates')?.message).toContain('12');
  });

  it('CR-22: cada regla de la tarea se rechaza y dice por qué, en español y con la ruta del campo', () => {
    const cases: [string, Task[], string, RegExp][] = [
      ['ID repetido', [good('A'), good(' a ')], 'schedule.tasks[1].id', /ID/],
      ['Actividad vacía', [good('A', { activity: '   ' })], 'schedule.tasks[0].activity', /Actividad/],
      [
        'fin planificado antes del inicio planificado',
        [good('A', { plannedStart: '2027-03-10', plannedEnd: '2027-03-01' })],
        'schedule.tasks[0].plannedEnd',
        /Fin planificado/,
      ],
      [
        'fin real antes del inicio real',
        [good('A', { actualStart: '2027-03-10', actualEnd: '2027-03-01' })],
        'schedule.tasks[0].actualEnd',
        /Fin real/,
      ],
      [
        'duración con decimales',
        [good('A', { durationDays: 1.5 })],
        'schedule.tasks[0].durationDays',
        /Duración/,
      ],
      ['duración negativa', [good('A', { durationDays: -1 })], 'schedule.tasks[0].durationDays', /Duración/],
      [
        'duración sobre el tope',
        [good('A', { durationDays: 10000000000000000000 })],
        'schedule.tasks[0].durationDays',
        /Duración/,
      ],
      ['% mayor que 100', [good('A', { progressPct: 101 })], 'schedule.tasks[0].progressPct', /% avance/],
      ['% menor que 0', [good('A', { progressPct: -1 })], 'schedule.tasks[0].progressPct', /% avance/],
      [
        'depende de un ID que no existe',
        [good('A', { dependsOn: 'Z' })],
        'schedule.tasks[0].dependsOn',
        /Dependencia/,
      ],
      ['depende de sí misma', [good('A', { dependsOn: 'a' })], 'schedule.tasks[0].dependsOn', /Dependencia/],
      [
        'ciclo',
        [good('A', { dependsOn: 'B' }), good('B', { dependsOn: 'A' })],
        'schedule.tasks[0].dependsOn',
        /Dependencia/,
      ],
    ];
    for (const [name, tasks, field, label] of cases) {
      const found = issuesOf(schedule(tasks)).find((i) => i.field === field);
      expect(found, name).toBeDefined();
      expect(found?.message, name).toMatch(label);
      expect(found?.message, name).toMatch(/[a-záéíóúñ]{3,}/i);
    }
  });

  it('CR-22: una fase fuera de 1 a 7 la frena la forma, antes de las reglas', () => {
    for (const phase of [0, 8, 2.5]) {
      const found = issuesOf(schedule([good('A', { phase: phase as never })]));
      expect(
        found.some((i) => i.field.startsWith('schedule.tasks[0]')),
        String(phase),
      ).toBe(true);
    }
  });

  it('una forma que no es un cronograma (nulo, texto, campos de más) se rechaza sin romper', () => {
    for (const rows of [null, 'x', 7, {}, { ...schedule([]), extra: 1 }, { ...schedule([]), tasks: 'no' }]) {
      const result = validateSection('schedule', rows);
      expect(result.ok).toBe(false);
    }
  });

  it('datos viejos: un texto sobre su tope que no cambió no bloquea; si cambia o es otra tarea, sí', () => {
    const long = 'x'.repeat(TEXT_LIMITS.activity + 1);
    const stored = schedule([good('A', { activity: long })]);

    expect(
      validateSection('schedule', schedule([good('A', { activity: long, progressPct: 10 })]), stored).ok,
    ).toBe(true);
    expect(validateSection('schedule', schedule([good('A', { activity: long + 'y' })]), stored).ok).toBe(
      false,
    );
    expect(validateSection('schedule', schedule([good('B', { activity: long })]), stored).ok).toBe(false);
    expect(validateSection('schedule', schedule([good('A', { activity: long })])).ok).toBe(false);
  });
});
