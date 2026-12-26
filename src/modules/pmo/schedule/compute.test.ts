import { describe, expect, it } from 'vitest';
import { health } from '../domain/health';
import { PHASES } from '../domain/types';
import { compareIds, computeSchedule, cutoffOf, OWNERS, PHASE_NAMES, roundPct } from './compute';
import { keyDate, schedule, task } from './test-fixtures';
import type { ScheduleData, TaskStatus } from './types';

// T310/T311: cálculos del cronograma con los datos literales de la spec pmo-cronograma, CR-01 a CR-12 (una prueba por
// criterio, nombrada con su código), más CR-23 (peso de una tarea sin fechas) y CR-25 (17 responsables).

const CUT = '2027-03-10';

const statusOf = (s: ScheduleData, cutoff: string): TaskStatus[] =>
  computeSchedule(s, cutoff).tasks.map((t) => t.status);

/** Las seis tareas de CR-04, en el orden del criterio. */
const CR04 = schedule([
  task({ id: '1', plannedEnd: '2027-03-05', progressPct: 100 }),
  task({ id: '2', plannedEnd: '2027-03-05', progressPct: 50 }),
  task({ id: '3', plannedStart: '2027-03-01', plannedEnd: '2027-03-31' }),
  task({ id: '4', actualStart: '2027-03-01', plannedEnd: '2027-03-11', progressPct: 80 }),
  task({ id: '5', actualStart: '2027-03-02', progressPct: 20, plannedEnd: '2027-04-30' }),
  task({ id: '6', plannedStart: '2027-04-01', plannedEnd: '2027-04-15' }),
]);

/** A, B y C de CR-01 (A y C en la fase 2, B en la 3, como CR-03). */
const CR01 = schedule([
  task({ id: 'A', phase: 2, durationDays: 9, progressPct: 50 }),
  task({ id: 'B', phase: 3, durationDays: 40, actualEnd: '2027-02-01', progressPct: null }),
  task({ id: 'C', phase: 2, durationDays: 0, progressPct: null }),
]);

describe('computeSchedule', () => {
  it('CR-01 · avance global: pesos 9, 40 y 1; avance global 89 %', () => {
    const c = computeSchedule(CR01, CUT);
    expect(c.tasks.map((t) => t.weight)).toEqual([9, 40, 1]);
    expect(c.tasks.map((t) => t.effectivePct)).toEqual([50, 100, 0]);
    expect(c.globalPct).toBe(89);
    expect(roundPct(c.globalPct ?? -1)).toBe(89);
  });

  it('CR-02 · fin real con % 50: avance efectivo 50 y no Completada', () => {
    const c = computeSchedule(
      schedule([task({ id: '1', actualStart: '2027-03-01', actualEnd: '2027-03-05', progressPct: 50 })]),
      CUT,
    );
    expect(c.tasks[0]?.effectivePct).toBe(50);
    expect(c.tasks[0]?.status).not.toBe('Completada');
  });

  it('CR-03 · avance por fase: fase 2 = 45 %, fase 3 = 100 %, las demás vacías', () => {
    const c = computeSchedule(CR01, CUT);
    expect(c.phasePct).toEqual({ 1: null, 2: 45, 3: 100, 4: null, 5: null, 6: null, 7: null });
  });

  it('CR-04 · estado de actividad con corte 2027-03-10', () => {
    expect(statusOf(CR04, CUT)).toEqual([
      'Completada',
      'Atrasada',
      'En riesgo',
      'En riesgo',
      'En curso',
      'No iniciada',
    ]);
  });

  it('CR-05 · bordes de estado con corte 2027-03-10', () => {
    const s = schedule([
      task({ id: '1', actualStart: '2027-03-01', plannedEnd: '2027-03-10', progressPct: 50 }),
      task({ id: '2', actualStart: '2027-03-01', plannedEnd: '2027-03-11', progressPct: 90 }),
      task({ id: '3', plannedStart: '2027-03-10', plannedEnd: '2027-03-31' }),
      task({ id: '4' }),
      // % 100 manda aunque el fin planificado ya pasó; fin real con % vacío también es Completada.
      task({ id: '5', plannedEnd: '2027-03-01', actualEnd: '2027-03-01' }),
      // Fin real con % 0: avance efectivo 0, no Completada.
      task({ id: '6', plannedStart: '2027-03-01', actualEnd: '2027-03-02', progressPct: 0 }),
      // Avance sin inicio real ya es En curso.
      task({ id: '7', progressPct: 10 }),
    ]);
    expect(statusOf(s, CUT)).toEqual([
      'En riesgo',
      'En curso',
      'No iniciada',
      'No iniciada',
      'Completada',
      'En riesgo',
      'En curso',
    ]);
  });

  it('CR-05 · bordes de «En riesgo» con corte 2027-03-10 (cada regla con su umbral exacto)', () => {
    const s = schedule([
      // Fin planificado a 2 días del corte: ya no es «a 1 día o menos».
      task({ id: '1', actualStart: '2027-03-01', plannedEnd: '2027-03-12', progressPct: 50 }),
      // Inicio planificado pasado con inicio real: no es «sin iniciar a tiempo» aunque el avance sea 0.
      task({
        id: '2',
        plannedStart: '2027-03-01',
        actualStart: '2027-03-02',
        progressPct: 0,
        plannedEnd: '2027-04-30',
      }),
      // Inicio planificado pasado sin inicio real, pero con avance: tampoco.
      task({ id: '3', plannedStart: '2027-03-01', progressPct: 20, plannedEnd: '2027-04-30' }),
      // Fin planificado a 1 día: 89 % es menor que 90 → En riesgo; 90 % no.
      task({ id: '4', plannedEnd: '2027-03-11', progressPct: 89 }),
      task({ id: '5', plannedEnd: '2027-03-11', progressPct: 90 }),
    ]);
    expect(statusOf(s, CUT)).toEqual(['En curso', 'En curso', 'En curso', 'En riesgo', 'En curso']);
  });

  it('CR-06 · fecha de corte vacía = hoy; con corte 2027-03-01 es En curso', () => {
    const t = task({ id: '1', actualStart: '2027-03-01', plannedEnd: '2027-03-05', progressPct: 50 });
    const empty = schedule([t]);
    expect(cutoffOf(empty, '2027-03-10')).toBe('2027-03-10');
    expect(statusOf(empty, cutoffOf(empty, '2027-03-10'))).toEqual(['Atrasada']);
    const withCut = schedule([t], { cutoffDate: '2027-03-01' });
    expect(cutoffOf(withCut, '2027-03-10')).toBe('2027-03-01');
    expect(statusOf(withCut, cutoffOf(withCut, '2027-03-10'))).toEqual(['En curso']);
  });

  it('CR-07 · fin del proyecto y desviación', () => {
    const base = [
      task({ id: '1', plannedEnd: '2027-06-30', baselineEnd: '2027-06-15' }),
      task({ id: '2', plannedEnd: '2027-05-01', baselineEnd: '2027-05-10' }),
    ];
    const withBase = { baseline: { version: 'v1', date: '2027-01-10' } };
    const c1 = computeSchedule(schedule(base, withBase), CUT);
    expect(c1.projectEnd).toBe('2027-06-30');
    expect(c1.baselineEnd).toBe('2027-06-15');
    expect(c1.deviationDays).toBe(15);
    expect(c1.deviationReason).toBeNull();

    const added = [...base, task({ id: '3', plannedEnd: '2027-07-10' })];
    const c2 = computeSchedule(schedule(added, withBase), CUT);
    expect(c2.projectEnd).toBe('2027-07-10');
    expect(c2.deviationDays).toBe(25);

    const early = [
      task({ id: '1', plannedEnd: '2027-06-10', baselineEnd: '2027-06-15' }),
      task({ id: '2', plannedEnd: '2027-05-01' }),
    ];
    expect(computeSchedule(schedule(early, withBase), CUT).deviationDays).toBe(-5);

    const noBase = computeSchedule(schedule([task({ id: '1', plannedEnd: '2027-06-30' })]), CUT);
    expect(noBase.projectEnd).toBe('2027-06-30');
    expect(noBase.baselineEnd).toBeNull();
    expect(noBase.deviationDays).toBeNull();
    expect(noBase.deviationReason).toBe('sinLineaBase');

    const noEnd = computeSchedule(schedule([task({ id: '1', baselineEnd: '2027-06-15' })], withBase), CUT);
    expect(noEnd.projectEnd).toBeNull();
    expect(noEnd.deviationDays).toBeNull();
    expect(noEnd.deviationReason).toBe('sinFin');
  });

  it('CR-08 · hitos próximos en [corte, corte + 14], no completados, por fin planificado e ID', () => {
    const s = schedule([
      task({ id: '10', isMilestone: true, plannedEnd: '2027-03-15', owner: 'PMO', activity: 'H2' }),
      task({ id: '2', isMilestone: true, plannedEnd: '2027-03-01', activity: 'H1' }),
      task({ id: '3', isMilestone: true, plannedEnd: '2027-03-16' }),
      task({ id: '4', isMilestone: true, plannedEnd: '2027-03-05', progressPct: 100 }),
      task({ id: '5', isMilestone: false, plannedEnd: '2027-03-05' }),
      task({ id: '6', isMilestone: true, plannedEnd: '2027-02-28' }),
      task({ id: '7', isMilestone: true }),
      task({ id: '9', isMilestone: true, plannedEnd: '2027-03-15' }),
    ]);
    const c = computeSchedule(s, '2027-03-01');
    expect(c.upcomingMilestones.map((m) => m.id)).toEqual(['2', '9', '10']);
    expect(c.upcomingMilestones[2]).toEqual({
      id: '10',
      activity: 'H2',
      owner: 'PMO',
      plannedEnd: '2027-03-15',
      status: 'No iniciada',
    });
  });

  it('CR-09 · fechas clave: márgenes −2, +3 y 0 y los cuatro estados en su orden', () => {
    const s = schedule(
      [task({ id: 'T1', phase: 4, plannedEnd: '2027-04-12' }), task({ id: 'T2', phase: 2 })],
      {
        keyDates: [
          keyDate({ name: 'Choque', plannedDate: '2027-04-10', linkedTaskId: 'T1' }),
          keyDate({
            name: 'Real',
            plannedDate: '2027-04-01',
            actualDate: '2027-04-15',
            linkedTaskId: 't1 ',
          }),
          keyDate({ name: 'Igual', actualDate: '2027-04-12', linkedTaskId: 'T1' }),
          keyDate({ name: 'Vacía' }),
          keyDate({ name: 'Vacía con tarea', linkedTaskId: 'T1' }),
          keyDate({ name: 'Sin tarea', plannedDate: '2027-04-10' }),
          keyDate({ name: 'Tarea inexistente', plannedDate: '2027-04-10', linkedTaskId: 'X' }),
          keyDate({ name: 'Tarea sin fin', plannedDate: '2027-04-10', linkedTaskId: 'T2' }),
        ],
      },
    );
    const k = computeSchedule(s, CUT).keyDates;
    expect(k.map((d) => [d.name, d.marginDays, d.status])).toEqual([
      ['Choque', -2, 'Choque'],
      ['Real', 3, 'En fecha'],
      ['Igual', 0, 'En fecha'],
      ['Vacía', null, 'Sin fecha'],
      ['Vacía con tarea', null, 'Sin fecha'],
      ['Sin tarea', null, 'Sin actividad ligada'],
      ['Tarea inexistente', null, 'Sin actividad ligada'],
      ['Tarea sin fin', null, 'Sin actividad ligada'],
    ]);
    expect(k[0]).toEqual({
      name: 'Choque',
      phaseName: 'Ejecución',
      activityEnd: '2027-04-12',
      marginDays: -2,
      status: 'Choque',
    });
    expect(k[7]).toMatchObject({ phaseName: 'Inicio', activityEnd: null });
    expect(k[5]).toMatchObject({ phaseName: null, activityEnd: null });
  });

  it('CR-10 · próxima fecha clave = la menor fecha plan ≥ corte', () => {
    const s = schedule([], {
      keyDates: [
        keyDate({ name: 'Mayo', plannedDate: '2027-05-01' }),
        keyDate({ name: 'Febrero', plannedDate: '2027-02-01' }),
        keyDate({ name: 'Marzo', plannedDate: '2027-03-20' }),
        keyDate({ name: 'Sin plan', actualDate: '2027-03-05' }),
      ],
    });
    expect(computeSchedule(s, '2027-03-01').nextKeyDate).toEqual({
      name: 'Marzo',
      plannedDate: '2027-03-20',
    });
    expect(computeSchedule(s, '2027-03-20').nextKeyDate).toEqual({
      name: 'Marzo',
      plannedDate: '2027-03-20',
    });
    expect(computeSchedule(s, '2027-06-01').nextKeyDate).toBeNull();
  });

  it('CR-11 · resumen: conteo 1/1/2/1/1; sin tareas, avance vacío y conteo en cero', () => {
    expect(computeSchedule(CR04, CUT).counts).toEqual({
      Completada: 1,
      Atrasada: 1,
      'En riesgo': 2,
      'En curso': 1,
      'No iniciada': 1,
    });
    const empty = computeSchedule(schedule([]), CUT);
    expect(empty.globalPct).toBeNull();
    expect(empty.tasks).toEqual([]);
    expect(empty.projectEnd).toBeNull();
    expect(empty.nextKeyDate).toBeNull();
    expect(empty.upcomingMilestones).toEqual([]);
    expect(Object.values(empty.counts)).toEqual([0, 0, 0, 0, 0]);
  });

  it('CR-12 · redondeo: se muestra 13 % (12,5 exacto) y la señal usa el exacto (12,1 puntos → Atención)', () => {
    const c = computeSchedule(
      schedule([
        task({ id: '1', durationDays: 1, progressPct: 100 }),
        task({ id: '2', durationDays: 7, progressPct: 0 }),
      ]),
      CUT,
    );
    expect(c.globalPct).toBe(12.5);
    expect(roundPct(c.globalPct ?? -1)).toBe(13);
    const budget = (pct: number) =>
      health(
        {
          phase: null,
          risks: [],
          milestones: [],
          tests: [],
          approvedBudgetUsd: 1000,
          executedBudgetUsd: 246,
          scheduleProgressPct: pct,
        },
        CUT,
      ).signals.find((s) => s.name === 'Presupuesto');
    expect(budget(c.globalPct ?? -1)).toMatchObject({ computed: true, status: 'Atención' });
    // Con el valor mostrado (13) la diferencia sería 11,6 y no saltaría: por eso se usa el exacto.
    expect(budget(roundPct(c.globalPct ?? -1))).toMatchObject({ computed: true, status: 'Saludable' });
  });
});

describe('compareIds', () => {
  it('numéricos por valor y antes que los de texto; los de texto por su código', () => {
    expect(['b', '10', 'a', '9', 'A'].sort(compareIds)).toEqual(['9', '10', 'A', 'a', 'b']);
    expect(compareIds('x', 'x')).toBe(0);
  });

  it('IDs numéricos de 16 o más dígitos por su valor exacto (sin perder precisión)', () => {
    // 2^53 + 1 y 2^53 son el mismo `Number`: con `Number` saldrían iguales.
    expect(compareIds('9007199254740993', '9007199254740992')).toBeGreaterThan(0);
    expect(['9007199254740993', '9007199254740992', '1234567890123456789012', '10'].sort(compareIds)).toEqual(
      ['10', '9007199254740992', '9007199254740993', '1234567890123456789012'],
    );
  });
});

describe('roundPct', () => {
  it('redondea al entero con 0,5 hacia arriba', () => {
    expect(roundPct(12.5)).toBe(13);
    expect(roundPct(12.49)).toBe(12);
    expect(roundPct(0.5)).toBe(1);
    expect(roundPct(0)).toBe(0);
    expect(roundPct(100)).toBe(100);
    expect(roundPct(99.5)).toBe(100);
    // 0,285 × 100 = 28,499999999999996 en coma flotante: el % exacto es 28,5.
    expect(roundPct(0.285 * 100)).toBe(29);
  });
});

describe('CR-23 · tarea sin fechas', () => {
  it('no cuenta en el fin del proyecto y su peso sí cuenta en el avance', () => {
    const c = computeSchedule(
      schedule([
        task({
          id: '1',
          durationDays: 3,
          plannedStart: '2027-03-01',
          plannedEnd: '2027-03-04',
          progressPct: 100,
        }),
        task({ id: '2', durationDays: 1 }),
      ]),
      CUT,
    );
    expect(c.projectEnd).toBe('2027-03-04');
    expect(c.globalPct).toBe(75);
  });
});

describe('PHASE_NAMES y OWNERS', () => {
  it('las 7 fases PULSE en orden', () => {
    expect(Object.values(PHASE_NAMES)).toEqual([...PHASES]);
    expect(PHASE_NAMES[3]).toBe('Planificación');
  });

  it('CR-25 · los 17 responsables sugeridos, en el orden del paquete §3.2', () => {
    expect(OWNERS).toHaveLength(17);
    expect(OWNERS[0]).toBe('Arquitecto de Ciberseguridad');
    expect(OWNERS[16]).toBe('Soporte y mesa de ayuda');
    expect(new Set(OWNERS).size).toBe(17);
  });

  it('cada tarea lleva el nombre de su fase', () => {
    expect(computeSchedule(CR01, CUT).tasks.map((t) => t.phaseName)).toEqual([
      'Inicio',
      'Planificación',
      'Inicio',
    ]);
  });
});
