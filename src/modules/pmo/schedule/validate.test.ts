import { describe, expect, it } from 'vitest';
import { keyDate, schedule, task } from './test-fixtures';
import type { KeyDate, ScheduleData, Task } from './types';
import { MAX_DURATION_DAYS, MAX_KEY_DATES, MAX_TASKS, scheduleIssues, TEXT_LIMITS } from './validate';

// T313: validación del cronograma (spec pmo-cronograma CR-21, CR-22, *Casos borde*; decisión D-5, topes de texto).
// Cada mensaje en español con la etiqueta del campo («Tarea 7 · Fin planificado: …»).

const ok = (over: Partial<Task> & { id: string }): Task =>
  task({ plannedStart: '2027-03-01', plannedEnd: '2027-03-10', ...over });

const messages = (s: ScheduleData, stored?: ScheduleData): string[] =>
  scheduleIssues(s, stored).map((i) => i.message);

describe('scheduleIssues', () => {
  it('la duración justo en el tope (36 500 días) es válida (CR-22)', () => {
    expect(MAX_DURATION_DAYS).toBe(36_500);
    expect(scheduleIssues(schedule([ok({ id: '1', durationDays: 36_500 })]))).toEqual([]);
  });

  it('un cronograma válido no tiene problemas', () => {
    const s = schedule(
      [
        ok({ id: '1', durationDays: 0, progressPct: 0 }),
        ok({
          id: '2',
          dependsOn: ' 1 ',
          isMilestone: true,
          acceptanceCriteria: 'Acta',
          progressPct: 100,
          durationDays: 3,
          actualStart: '2027-03-02',
          actualEnd: '2027-03-02',
        }),
      ],
      {
        cutoffDate: '2027-03-05',
        baseline: { version: 'v1', date: '2027-01-01' },
        keyDates: [keyDate({ name: 'Go-live', plannedDate: '2027-04-01', linkedTaskId: 'X' })],
      },
    );
    expect(scheduleIssues(s)).toEqual([]);
    expect(scheduleIssues(schedule([]))).toEqual([]);
  });

  it('CR-21 · tarea 251 y fecha clave 13 rechazadas con el tope en el texto', () => {
    expect(MAX_TASKS).toBe(250);
    expect(MAX_KEY_DATES).toBe(12);
    const tasks = Array.from({ length: 251 }, (_, i) => ok({ id: String(i + 1) }));
    const keyDates = Array.from({ length: 13 }, (_, i) => keyDate({ name: `F${String(i)}` }));
    const issues = scheduleIssues(schedule(tasks, { keyDates }));
    expect(issues).toEqual([
      {
        path: 'schedule.tasks',
        message: 'El cronograma admite como máximo 250 tareas; tiene 251.',
      },
      {
        path: 'schedule.keyDates',
        message: 'El cronograma admite como máximo 12 fechas clave; tiene 13.',
      },
    ]);
    // 250 y 12 sí se aceptan.
    expect(scheduleIssues(schedule(tasks.slice(0, 250), { keyDates: keyDates.slice(0, 12) }))).toEqual([]);
  });

  it.each<[string, Task[], { path: string; message: string }]>([
    [
      'ID repetido con otra mayúscula',
      [ok({ id: 'A1' }), ok({ id: ' a1' })],
      { path: 'schedule.tasks[1].id', message: 'Tarea a1 · ID: el ID A1 ya está en otra tarea.' },
    ],
    [
      'ID vacío',
      [ok({ id: '1' }), ok({ id: '  ' })],
      { path: 'schedule.tasks[1].id', message: 'Tarea de la fila 2 · ID: es obligatorio.' },
    ],
    [
      'fase 0',
      [ok({ id: '1', phase: 0 as Task['phase'] })],
      { path: 'schedule.tasks[0].phase', message: 'Tarea 1 · Fase: va de 1 a 7.' },
    ],
    [
      'fase 8',
      [ok({ id: '1', phase: 8 as Task['phase'] })],
      { path: 'schedule.tasks[0].phase', message: 'Tarea 1 · Fase: va de 1 a 7.' },
    ],
    [
      'Actividad vacía',
      [ok({ id: '1', activity: '   ' })],
      { path: 'schedule.tasks[0].activity', message: 'Tarea 1 · Actividad: es obligatoria.' },
    ],
    [
      'fin planificado < inicio planificado',
      [ok({ id: '7', plannedStart: '2027-03-10', plannedEnd: '2027-03-09' })],
      {
        path: 'schedule.tasks[0].plannedEnd',
        message: 'Tarea 7 · Fin planificado: no puede ser anterior al inicio planificado.',
      },
    ],
    [
      'fin real < inicio real',
      [ok({ id: '7', actualStart: '2027-03-10', actualEnd: '2027-03-09' })],
      {
        path: 'schedule.tasks[0].actualEnd',
        message: 'Tarea 7 · Fin real: no puede ser anterior al inicio real.',
      },
    ],
    [
      'duración −1',
      [ok({ id: '1', durationDays: -1 })],
      {
        path: 'schedule.tasks[0].durationDays',
        message: 'Tarea 1 · Duración: debe ser un número entero de días, 0 o más.',
      },
    ],
    [
      'duración 2,5',
      [ok({ id: '1', durationDays: 2.5 })],
      {
        path: 'schedule.tasks[0].durationDays',
        message: 'Tarea 1 · Duración: debe ser un número entero de días, 0 o más.',
      },
    ],
    [
      'duración sobre el tope (36 501 días)',
      [ok({ id: '1', durationDays: 36501 })],
      {
        path: 'schedule.tasks[0].durationDays',
        message: 'Tarea 1 · Duración: no puede pasar de 36.500 días.',
      },
    ],
    [
      'duración enorme (1e19)',
      [ok({ id: '1', durationDays: 10000000000000000000 })],
      {
        path: 'schedule.tasks[0].durationDays',
        message: 'Tarea 1 · Duración: no puede pasar de 36.500 días.',
      },
    ],
    [
      '% −1',
      [ok({ id: '1', progressPct: -1 })],
      { path: 'schedule.tasks[0].progressPct', message: 'Tarea 1 · % avance: va de 0 a 100.' },
    ],
    [
      '% 101',
      [ok({ id: '1', progressPct: 101 })],
      { path: 'schedule.tasks[0].progressPct', message: 'Tarea 1 · % avance: va de 0 a 100.' },
    ],
    [
      'dependencia inexistente',
      [ok({ id: '1' }), ok({ id: '2', dependsOn: '9' })],
      { path: 'schedule.tasks[1].dependsOn', message: 'Tarea 2 · Dependencia: la tarea 9 no existe.' },
    ],
    [
      'dependencia a sí misma',
      [ok({ id: '2', dependsOn: '2' })],
      {
        path: 'schedule.tasks[0].dependsOn',
        message: 'Tarea 2 · Dependencia: una tarea no puede depender de sí misma.',
      },
    ],
    [
      'criterio de aceptación en una tarea que no es hito',
      [ok({ id: '1', acceptanceCriteria: 'Acta' })],
      {
        path: 'schedule.tasks[0].acceptanceCriteria',
        message: 'Tarea 1 · Criterio de aceptación: solo se guarda en tareas hito.',
      },
    ],
    [
      'Actividad de 301 caracteres',
      [ok({ id: '1', activity: 'a'.repeat(301) })],
      {
        path: 'schedule.tasks[0].activity',
        message: 'Tarea 1 · Actividad: admite como máximo 300 caracteres; tiene 301.',
      },
    ],
    [
      'fecha que no existe',
      [ok({ id: '1', actualStart: '2027-02-30' })],
      {
        path: 'schedule.tasks[0].actualStart',
        message: 'Tarea 1 · Inicio real: no es una fecha válida (AAAA-MM-DD).',
      },
    ],
  ])('CR-22 · %s', (_, tasks, expected) => {
    expect(scheduleIssues(schedule(tasks))).toEqual([expected]);
  });

  it('CR-22 · ciclo A→B→A: las dos tareas, con el ciclo en el texto', () => {
    const s = schedule([
      ok({ id: 'A', dependsOn: 'B' }),
      ok({ id: 'B', dependsOn: 'a' }),
      ok({ id: 'C', dependsOn: 'A' }),
    ]);
    expect(scheduleIssues(s)).toEqual([
      { path: 'schedule.tasks[0].dependsOn', message: 'Tarea A · Dependencia: forma un ciclo (A → B → A).' },
      { path: 'schedule.tasks[1].dependsOn', message: 'Tarea B · Dependencia: forma un ciclo (B → A → B).' },
    ]);
  });

  it('una cadena larga sin ciclo es válida; un ciclo de tres se detecta', () => {
    const chain = Array.from({ length: 50 }, (_, i) =>
      ok({ id: String(i + 1), dependsOn: i === 0 ? null : String(i) }),
    );
    expect(scheduleIssues(schedule(chain))).toEqual([]);
    const three = schedule([
      ok({ id: '1', dependsOn: '3' }),
      ok({ id: '2', dependsOn: '1' }),
      ok({ id: '3', dependsOn: '2' }),
    ]);
    expect(messages(three)).toEqual([
      'Tarea 1 · Dependencia: forma un ciclo (1 → 3 → 2 → 1).',
      'Tarea 2 · Dependencia: forma un ciclo (2 → 1 → 3 → 2).',
      'Tarea 3 · Dependencia: forma un ciclo (3 → 2 → 1 → 3).',
    ]);
  });

  it('topes de texto D-5 de cada campo', () => {
    expect(TEXT_LIMITS).toEqual({
      activity: 300,
      owner: 120,
      front: 120,
      notes: 2000,
      acceptanceCriteria: 2000,
      keyDateName: 200,
    });
    const s = schedule(
      [
        ok({
          id: '1',
          isMilestone: true,
          owner: 'o'.repeat(121),
          front: 'f'.repeat(121),
          notes: 'n'.repeat(2001),
          acceptanceCriteria: 'c'.repeat(2001),
        }),
        ok({ id: '2', owner: 'o'.repeat(120), front: 'f'.repeat(120), notes: 'n'.repeat(2000) }),
      ],
      { keyDates: [keyDate({ name: 'k'.repeat(201) }), keyDate({ name: 'k'.repeat(200) })] },
    );
    expect(messages(s)).toEqual([
      'Tarea 1 · Responsable: admite como máximo 120 caracteres; tiene 121.',
      'Tarea 1 · Frente: admite como máximo 120 caracteres; tiene 121.',
      'Tarea 1 · Notas: admite como máximo 2.000 caracteres; tiene 2.001.',
      'Tarea 1 · Criterio de aceptación: admite como máximo 2.000 caracteres; tiene 2.001.',
      'Fecha clave de la fila 1 · Nombre: admite como máximo 200 caracteres; tiene 201.',
    ]);
  });

  it('fechas clave: nombre vacío o repetido (sin tildes, mayúsculas ni signos) y fechas reales', () => {
    const keyDates: KeyDate[] = [
      keyDate({ name: 'Go-live', plannedDate: '2027-04-01' }),
      keyDate({ name: ' ' }),
      keyDate({ name: 'GO LIVE' }),
      keyDate({ name: 'Aprobación' }),
      keyDate({ name: 'aprobacion', actualDate: '2027-13-01' }),
    ];
    expect(scheduleIssues(schedule([], { keyDates }))).toEqual([
      { path: 'schedule.keyDates[1].name', message: 'Fecha clave de la fila 2 · Nombre: es obligatorio.' },
      {
        path: 'schedule.keyDates[2].name',
        message: 'Fecha clave «GO LIVE» · Nombre: ya hay otra fecha clave con ese nombre.',
      },
      {
        path: 'schedule.keyDates[4].name',
        message: 'Fecha clave «aprobacion» · Nombre: ya hay otra fecha clave con ese nombre.',
      },
      {
        path: 'schedule.keyDates[4].actualDate',
        message: 'Fecha clave «aprobacion» · Fecha real: no es una fecha válida (AAAA-MM-DD).',
      },
    ]);
  });

  it('fechas clave: un nombre que se normaliza a vacío (solo emoji o signos) no choca con nadie', () => {
    // «🚀» y «!!!» no tienen letras ni números: su clave es '' y no se comparan (no son comparables).
    expect(scheduleIssues(schedule([], { keyDates: [keyDate({ name: '🚀' })] }))).toEqual([]);
    const keyDates = [keyDate({ name: '🚀' }), keyDate({ name: '🚀' }), keyDate({ name: '!!!' })];
    expect(scheduleIssues(schedule([], { keyDates }))).toEqual([]);
  });

  it('bordes válidos: fase 7, inicio planificado = fin planificado y textos justo en su tope', () => {
    const s = schedule([
      ok({ id: '1', phase: 7 }),
      ok({ id: '2', plannedStart: '2027-03-10', plannedEnd: '2027-03-10' }),
      ok({ id: '3', activity: 'a'.repeat(300), isMilestone: true, acceptanceCriteria: 'c'.repeat(2000) }),
    ]);
    expect(scheduleIssues(s)).toEqual([]);
  });

  it('fecha de corte y fecha de la línea base reales', () => {
    const s = schedule([], { cutoffDate: '2027-02-29', baseline: { version: 'v1', date: '2027-00-10' } });
    expect(scheduleIssues(s)).toEqual([
      { path: 'schedule.cutoffDate', message: 'Fecha de corte: no es una fecha válida (AAAA-MM-DD).' },
      {
        path: 'schedule.baseline.date',
        message: 'Línea base · Fecha: no es una fecha válida (AAAA-MM-DD).',
      },
    ]);
  });

  it('con lo guardado: un texto sobre el tope que no cambió no congela la tarea; uno nuevo sí se rechaza', () => {
    const long = 'a'.repeat(301);
    const stored = schedule([ok({ id: '1', activity: long })]);
    expect(scheduleIssues(schedule([ok({ id: ' 1', activity: long, progressPct: 10 })]), stored)).toEqual([]);
    expect(messages(schedule([ok({ id: '1', activity: `${long}b` })]), stored)).toEqual([
      'Tarea 1 · Actividad: admite como máximo 300 caracteres; tiene 302.',
    ]);
    expect(messages(schedule([ok({ id: '2', activity: long })]), stored)).toEqual([
      'Tarea 2 · Actividad: admite como máximo 300 caracteres; tiene 301.',
    ]);
    const longName = 'k'.repeat(201);
    const storedKd = schedule([], { keyDates: [keyDate({ name: longName })] });
    expect(scheduleIssues(schedule([], { keyDates: [keyDate({ name: longName })] }), storedKd)).toEqual([]);
    expect(messages(schedule([], { keyDates: [keyDate({ name: `${longName}x` })] }), storedKd)).toEqual([
      'Fecha clave de la fila 1 · Nombre: admite como máximo 200 caracteres; tiene 202.',
    ]);
  });
});
