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
