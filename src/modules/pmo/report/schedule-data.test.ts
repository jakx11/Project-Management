import { describe, expect, it } from 'vitest';
import { keyDate, schedule, task } from '../schedule/test-fixtures';
import { addDays } from '../schedule/dates';
import { buildScheduleReportData, lightOf } from './schedule-data';

// Datos del reporte de cronograma (spec reportes-gerencia, CR-02, CR-03, CR-04, CR-08, CR-11). Todo inventado.

const CUT = '2027-03-10';
const base = { hasBaseline: true, deviationDays: 0, actualPct: 50, plannedPct: 50, late: 0 };

describe('semáforo en sus límites (CR-03)', () => {
  it.each([
    [{}, 'verde'],
    [{ deviationDays: 1 }, 'ambar'],
    [{ deviationDays: 14 }, 'ambar'],
    [{ deviationDays: 15 }, 'rojo'],
    [{ actualPct: 41 }, 'ambar'],
    [{ actualPct: 40 }, 'rojo'],
    [{ late: 1 }, 'ambar'],
    [{ deviationDays: -30, actualPct: 90 }, 'verde'],
    [{ hasBaseline: false, deviationDays: null, plannedPct: null }, 'gris'],
  ])('%o → %s', (over, light) => {
    expect(lightOf({ ...base, ...over }).light).toBe(light);
  });

  it('con fechas reales del cronograma: 14 días es ámbar y 15 rojo', () => {
    const at = (days: number) =>
      buildScheduleReportData({
        schedule: schedule([
          task({
            id: '1',
            plannedStart: '2027-04-01',
            plannedEnd: addDays('2027-04-10', days),
            baselineStart: '2027-04-01',
            baselineEnd: '2027-04-10',
          }),
        ]),
        history: [],
        cutoff: CUT,
        steps: null,
      });
    expect(at(14).light).toBe('ambar');
    expect(at(15).light).toBe('rojo');
    expect(at(15).sentence).toBe('Crítico: el fin se corre 15 días.');
  });
});

const tasks = [
  task({
    id: '1',
    phase: 3,
    owner: 'PMO',
    durationDays: 10,
    plannedStart: '2027-03-01',
    plannedEnd: '2027-03-05',
    baselineStart: '2027-03-01',
    baselineEnd: '2027-03-05',
    actualStart: '2027-03-01',
    progressPct: 50,
  }),
  task({
    id: '2',
    phase: 4,
    plannedStart: '2027-03-15',
    plannedEnd: '2027-03-20',
    baselineStart: '2027-03-15',
    baselineEnd: '2027-03-20',
    isMilestone: true,
  }),
];

describe('datos del reporte', () => {
  const data = buildScheduleReportData({
    schedule: schedule(tasks, { keyDates: [keyDate({ name: 'Energización', plannedDate: '2027-03-30' })] }),
    history: [{ day: '2027-03-08', plannedPct: 90, actualPct: 30 }],
    cutoff: CUT,
    steps: null,
  });

  it('cifras y listas (CR-02, CR-08)', () => {
    expect(data.late).toBe(1);
    expect(data.milestones).toEqual({ done: 0, total: 1, overdue: 0 });
    expect(data.attention.map((a) => [a.id, a.situation])).toEqual([['1', 'Atrasada 5 días']]);
    expect(data.upcoming.map((a) => a.situation)).toEqual(['Inicia el 15/03/2027']);
    expect(data.byOwner.map((o) => o.name)).toEqual(['Sin responsable', 'PMO']);
    expect(data.groups.map((g) => g.name)).toEqual(['Planificación', 'Ejecución']);
    expect(data.landmarks.map((l) => l.name)).toEqual(['Actividad 2', 'Energización']);
  });

  it('la curva separa lo estimado de lo registrado (CR-04)', () => {
    const curve = data.curve;
    expect(curve?.estimated.at(-1)).toEqual({ day: '2027-03-08', pct: 30 });
    expect(curve?.recorded.map((p) => p.day)).toEqual(['2027-03-08', CUT]);
    expect(curve?.baseline.at(-1)).toEqual({ day: '2027-03-20', pct: 100 });
    expect(curve?.planned.length).toBeGreaterThan(1);
  });

  it('una fecha clave vence por su fecha comprometida, no por cuándo termina su actividad', () => {
    const at = (plannedDate: string) =>
      buildScheduleReportData({
        schedule: schedule([task({ id: '1', plannedEnd: '2027-03-01' })], {
          keyDates: [keyDate({ name: 'Parada', plannedDate, linkedTaskId: '1' })],
        }),
        history: [],
        cutoff: CUT,
        steps: null,
      }).landmarks.find((l) => l.name === 'Parada')?.overdue;
    expect(at('2027-04-01')).toBe(false);
    expect(at('2027-03-09')).toBe(true);
  });

  it('un avance registrado antes del primer inicio queda dentro del gráfico', () => {
    const early = buildScheduleReportData({
      schedule: schedule(tasks),
      history: [{ day: '2026-01-05', plannedPct: 0, actualPct: 0 }],
      cutoff: CUT,
      steps: null,
    });
    expect(early.curve?.from).toBe('2026-01-05');
  });

  it('sin historial todo lo real es estimado', () => {
    const none = buildScheduleReportData({
      schedule: schedule(tasks),
      history: [],
      cutoff: CUT,
      steps: null,
    });
    expect(none.curve?.recorded).toEqual([]);
    expect(none.curve?.estimated.at(-1)?.day).toBe(CUT);
  });

  it('una planta agrupa por paso', () => {
    const plant = buildScheduleReportData({
      schedule: schedule([task({ id: 'P2-01' }), task({ id: 'x' })]),
      history: [],
      cutoff: CUT,
      steps: [{ n: 2, name: 'Sitio' }],
    });
    expect(plant.groups.map((g) => g.name)).toEqual(['Paso 2 · Sitio', 'Sin paso']);
  });

  it('sin línea base o sin tareas lo dice y no inventa (CR-11)', () => {
    const noBase = buildScheduleReportData({
      schedule: schedule([task({ id: '1', plannedStart: '2027-03-01', plannedEnd: '2027-03-30' })]),
      history: [],
      cutoff: CUT,
      steps: null,
    });
    expect([noBase.light, noBase.plannedPct, noBase.curve?.baseline]).toEqual(['gris', null, []]);
    const empty = buildScheduleReportData({ schedule: schedule([]), history: [], cutoff: CUT, steps: null });
    expect([empty.hasTasks, empty.curve, empty.sentence]).toEqual([
      false,
      null,
      'El cronograma no tiene tareas.',
    ]);
  });
});

describe('cableado de las cifras del reporte', () => {
  const build = (list: Parameters<typeof schedule>[0]) =>
    buildScheduleReportData({ schedule: schedule(list), history: [], cutoff: CUT, steps: null });
  const dated = (id: string, start: string, end: string, over = {}) =>
    task({
      id,
      plannedStart: start,
      plannedEnd: end,
      baselineStart: start,
      baselineEnd: end,
      ...over,
    });

  it('el semáforo usa el planificado y las atrasadas reales (CR-03)', () => {
    const idle = build([dated('1', '2027-03-01', '2027-03-09')]);
    expect([idle.light, idle.plannedPct, idle.late]).toEqual(['rojo', 100, 1]);
    expect(idle.sentence).toContain('100 puntos por debajo');
    const almost = build([dated('1', '2027-03-01', '2027-03-09', { progressPct: 95 })]);
    expect([almost.light, almost.late]).toEqual(['ambar', 1]);
  });

  it('el estimado sigue las fechas reales y el plan vigente no es la línea base (CR-04)', () => {
    const { curve } = build([
      dated('1', '2027-03-01', '2027-03-10', {
        plannedEnd: '2027-03-20',
        actualStart: '2027-03-01',
        progressPct: 50,
      }),
    ]);
    const at = (line: { day: string; pct: number }[] | undefined, day: string) =>
      line?.find((p) => p.day === day)?.pct;
    expect(at(curve?.estimated, '2027-03-05')).toBe(25);
    expect(at(curve?.baseline, CUT)).toBe(100);
    expect(at(curve?.planned, CUT)).toBe(50);
  });

  it('desvío y vencido de un hito (CR-07)', () => {
    const data = build([
      dated('1', '2027-03-01', '2027-03-01', { plannedEnd: '2027-03-08', isMilestone: true }),
    ]);
    expect(data.landmarks).toMatchObject([{ deviationDays: 7, overdue: true, done: false }]);
    expect(data.milestones.overdue).toBe(1);
  });

  it('próximos 30 días, en riesgo y lo que vence (CR-08)', () => {
    const data = build([
      dated('1', addDays(CUT, 30), addDays(CUT, 60)),
      dated('2', addDays(CUT, 31), addDays(CUT, 60)),
      dated('3', '2027-03-05', '2027-04-30'),
      dated('4', '2027-03-01', addDays(CUT, 10), { actualStart: '2027-03-01', progressPct: 50 }),
    ]);
    expect(data.atRisk).toBe(1);
    expect(data.attention.map((a) => a.id)).toEqual(['3']);
    expect(data.upcoming.map((a) => [a.id, a.situation])).toEqual([
      ['4', 'Vence el 20/03/2027'],
      ['1', 'Inicia el 09/04/2027'],
    ]);
  });

  it('cada fase compara su propia línea base (CR-06)', () => {
    const [group] = build([dated('1', '2027-04-01', '2027-04-10', { plannedEnd: '2027-04-18' })]).groups;
    expect([group?.baseline?.end, group?.current?.end, group?.late]).toEqual([
      '2027-04-10',
      '2027-04-18',
      true,
    ]);
  });
});

describe('avance por grupo y horizonte de 30 días', () => {
  const at = (list: Parameters<typeof schedule>[0]) =>
    buildScheduleReportData({ schedule: schedule(list), history: [], cutoff: CUT, steps: null });
  const running = (id: string, owner: string, progressPct: number, end: string) =>
    task({
      id,
      owner,
      progressPct,
      phase: 4,
      durationDays: 10,
      plannedStart: '2027-03-01',
      plannedEnd: end,
      actualStart: '2027-03-01',
    });

  it('cada responsable lleva su propio avance (CR-09)', () => {
    const data = at([running('1', 'Ana', 0, '2027-03-20'), running('2', 'Luis', 100, '2027-03-20')]);
    expect(data.byOwner.map((o) => [o.name, o.pct])).toEqual([
      ['Ana', 0],
      ['Luis', 100],
    ]);
  });

  it('vence dentro de 30 días entra; a los 31, no (CR-08)', () => {
    const data = at([running('1', 'Ana', 50, addDays(CUT, 30)), running('2', 'Luis', 50, addDays(CUT, 31))]);
    expect(data.upcoming.map((a) => a.id)).toEqual(['1']);
  });
});

describe('atrasos menores que no corren el fin (CR-03)', () => {
  const at = (first: Parameters<typeof task>[0], keyDates = [] as ReturnType<typeof keyDate>[]) =>
    buildScheduleReportData({
      schedule: schedule(
        [
          task(first),
          task({
            id: '2',
            plannedStart: '2027-03-20',
            plannedEnd: '2027-04-30',
            baselineStart: '2027-03-20',
            baselineEnd: '2027-04-30',
          }),
        ],
        { keyDates },
      ),
      history: [],
      cutoff: CUT,
      steps: null,
    });
  const onPlan = {
    id: '1',
    plannedStart: '2027-03-15',
    plannedEnd: '2027-03-18',
    baselineStart: '2027-03-15',
    baselineEnd: '2027-03-18',
  };

  it('en plan es verde', () => {
    expect(at(onPlan).light).toBe('verde');
  });

  it('una tarea que termina después de su línea base es ámbar y lo dice', () => {
    const data = at({ ...onPlan, plannedEnd: '2027-03-19' });
    expect(data.light).toBe('ambar');
    expect(data.sentence).toBe('En riesgo: 1 tarea termina después de su línea base.');
    expect(data.late).toBe(0);
  });

  it('una vencida que además pasa su línea base se cuenta una sola vez', () => {
    const data = at({
      ...onPlan,
      plannedStart: '2027-03-01',
      plannedEnd: '2027-03-09',
      baselineStart: '2027-03-01',
      baselineEnd: '2027-03-08',
    });
    expect(data.sentence).toContain('1 tarea atrasada');
    expect(data.sentence).not.toContain('línea base');
  });

  it('una deslizada ya completada no cuenta', () => {
    expect(at({ ...onPlan, plannedEnd: '2027-03-19', progressPct: 100 }).light).toBe('verde');
  });

  it('la fila resumen no se cuenta además de su subtarea, y el plural se dice', () => {
    const slipped = { ...onPlan, plannedEnd: '2027-03-19' };
    const data = buildScheduleReportData({
      schedule: schedule(
        [
          task({ ...slipped, id: '1' }),
          task({ ...slipped, id: '1.1' }),
          task({ ...slipped, id: '1.2' }),
          task({ id: '2', plannedEnd: '2027-04-30', baselineEnd: '2027-04-30' }),
        ],
        {
          keyDates: [
            keyDate({ name: 'Permiso', plannedDate: '2027-03-08' }),
            keyDate({ name: 'Contrato', plannedDate: '2027-03-09' }),
          ],
        },
      ),
      history: [],
      cutoff: CUT,
      steps: null,
    });
    expect(data.sentence).toBe(
      'En riesgo: 2 tareas terminan después de su línea base; 2 fechas clave vencidas.',
    );
  });

  it('una fecha clave vencida es ámbar y lo dice', () => {
    const data = at(onPlan, [keyDate({ name: 'Permiso', plannedDate: '2027-03-09' })]);
    expect(data.light).toBe('ambar');
    expect(data.sentence).toBe('En riesgo: 1 fecha clave vencida.');
  });
});
