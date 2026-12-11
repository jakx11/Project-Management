import { describe, expect, it } from 'vitest';
import { health } from '../domain/health';
import type { MilestoneRecord } from '../model';
import { schedule, task } from './test-fixtures';
import { digest, of, resolve, STATUS_TO_MILESTONE } from './vigentes';

// T312: hitos y % vigentes (spec pmo-cronograma, *Hitos y % de avance del proyecto*; CR-13, CR-14, CR-15, CR-17).

const REF_MILESTONES: MilestoneRecord[] = [
  {
    milestoneId: 'H-01',
    name: 'Kickoff',
    owner: 'Ana',
    date: '2027-01-15',
    acceptanceCriteria: null,
    status: 'Completado',
  },
  {
    milestoneId: 'H-02',
    name: 'Piloto',
    owner: null,
    date: '2027-02-01',
    acceptanceCriteria: null,
    status: null,
  },
];
const REF = { milestones: REF_MILESTONES, progressPct: 40 };
const NO_REF = { milestones: [], progressPct: null };

const healthWith = (milestones: { status: NonNullable<MilestoneRecord['status']>; date: string | null }[]) =>
  health(
    {
      phase: null,
      risks: [],
      milestones,
      tests: [],
      approvedBudgetUsd: null,
      executedBudgetUsd: null,
      scheduleProgressPct: null,
    },
    '2027-03-10',
  ).signals.find((s) => s.name === 'Hitos');

describe('vigentes', () => {
  it('STATUS_TO_MILESTONE: la correspondencia de la decisión 7 (ningún hito es Crítico)', () => {
    expect(STATUS_TO_MILESTONE).toEqual({
      Completada: 'Completado',
      Atrasada: 'Atención',
      'En riesgo': 'En riesgo',
      'En curso': 'Saludable',
      'No iniciada': 'Saludable',
    });
  });

  it('CR-13 · hitos derivados: exactamente las dos tareas hito, con ID, nombre, responsable, fecha = fin plan y criterio', () => {
    const s = schedule([
      task({ id: '1', activity: 'Análisis', plannedEnd: '2027-02-01', progressPct: 100 }),
      task({
        id: '2',
        activity: 'Diseño aprobado',
        owner: 'Arquitectura',
        isMilestone: true,
        plannedEnd: '2027-03-15',
        acceptanceCriteria: 'Acta firmada',
      }),
      task({ id: '3', activity: 'Construcción', plannedEnd: '2027-05-01' }),
      task({ id: '4', activity: 'Pruebas', plannedEnd: '2027-06-01' }),
      task({ id: '5', activity: 'Salida en vivo', isMilestone: true, plannedEnd: '2027-06-30' }),
    ]);
    const v = of(s, REF, '2027-03-10');
    expect(v.milestonesSource).toBe('cronograma');
    expect(v.milestones).toEqual([
      {
        milestoneId: '2',
        name: 'Diseño aprobado',
        owner: 'Arquitectura',
        date: '2027-03-15',
        acceptanceCriteria: 'Acta firmada',
        status: 'Saludable',
        source: 'cronograma',
      },
      {
        milestoneId: '5',
        name: 'Salida en vivo',
        owner: null,
        date: '2027-06-30',
        acceptanceCriteria: null,
        status: 'Saludable',
        source: 'cronograma',
      },
    ]);
    // El % vigente es el avance global y la referencia (40 %) no cuenta.
    expect(v.progressPct).toBe(20);
    expect(v.progressSource).toBe('cronograma');
  });

  it('con tareas pero ninguna hito: sin hitos vigentes (los de referencia no vuelven)', () => {
    const v = of(schedule([task({ id: '1', progressPct: 30 })]), REF, '2027-03-10');
    expect(v.milestones).toEqual([]);
    expect(v.milestonesSource).toBe('cronograma');
    expect(v.progressPct).toBe(30);
  });

  it('CR-14 · estado del hito por vista: En curso con corte 03-01 y 03-10; Atrasada → Atención con 03-20', () => {
    const s = schedule([
      task({
        id: '7',
        isMilestone: true,
        actualStart: '2027-03-01',
        plannedEnd: '2027-03-15',
        progressPct: 50,
      }),
    ]);
    const d = digest(s);
    const at = (cutoff: string) => resolve(d, NO_REF, cutoff).milestones[0];
    expect(at('2027-03-01')?.status).toBe('Saludable');
    expect(at('2027-03-10')).toMatchObject({ status: 'Saludable', date: '2027-03-15' });
    expect(at('2027-03-20')).toMatchObject({ status: 'Atención', date: '2027-03-15' });
    // «Vencido» en el Tablero = fecha anterior al corte y no completado.
    expect((at('2027-03-10')?.date ?? '') < '2027-03-10').toBe(false);
    expect((at('2027-03-20')?.date ?? '') < '2027-03-20').toBe(true);
  });

  it('CR-15 · señal de hitos: Atrasada → Atención (no Crítico); 100 % → Completado; En curso → Saludable', () => {
    const late = of(
      schedule([task({ id: '1', isMilestone: true, plannedEnd: '2027-03-05', progressPct: 50 })]),
      NO_REF,
      '2027-03-10',
    ).milestones;
    expect(late[0]?.status).toBe('Atención');
    const signal = healthWith(late.map((m) => ({ status: m.status ?? 'Saludable', date: m.date })));
    expect(signal).toMatchObject({ computed: true, status: 'Atención' });

    const done = of(
      schedule([task({ id: '1', isMilestone: true, plannedEnd: '2027-03-05', progressPct: 100 })]),
      NO_REF,
      '2027-03-10',
    ).milestones;
    expect(done[0]?.status).toBe('Completado');
    const doneSignal = healthWith(done.map((m) => ({ status: m.status ?? 'Saludable', date: m.date })));
    expect(doneSignal).toMatchObject({ computed: true, status: 'Saludable' });

    const running = of(
      schedule([
        task({
          id: '1',
          isMilestone: true,
          actualStart: '2027-03-01',
          plannedEnd: '2027-04-30',
          progressPct: 20,
        }),
      ]),
      NO_REF,
      '2027-03-10',
    ).milestones;
    expect(running[0]?.status).toBe('Saludable');
  });

  it('CR-17 · sin tareas: hitos y % de referencia tal cual; sin referencia, % vacío', () => {
    const v = of(schedule([]), REF, '2027-03-10');
    expect(v.progressPct).toBe(40);
    expect(v.progressSource).toBe('referencia');
    expect(v.milestonesSource).toBe('referencia');
    expect(v.milestones).toEqual(REF_MILESTONES.map((m) => ({ ...m, source: 'referencia' })));

    const none = of(schedule([]), NO_REF, '2027-03-10');
    expect(none.progressPct).toBeNull();
    expect(none.progressSource).toBeNull();
    expect(none.milestones).toEqual([]);
    expect(none.milestonesSource).toBe('referencia');

    // Sin digest (copia v1 o libro): igual que sin tareas.
    expect(resolve(null, REF, '2027-03-10')).toEqual(v);
  });

  it('digest: sin corte; % global, conteo y solo las tareas hito con lo que el estado necesita', () => {
    const s = schedule([
      task({ id: '1', durationDays: 9, progressPct: 50 }),
      task({
        id: '2',
        isMilestone: true,
        activity: 'H',
        owner: 'PMO',
        plannedStart: '2027-03-01',
        plannedEnd: '2027-03-15',
        actualStart: '2027-03-02',
        actualEnd: '2027-03-14',
        acceptanceCriteria: 'Ok',
      }),
    ]);
    expect(digest(s)).toEqual({
      taskCount: 2,
      globalPct: 55,
      milestones: [
        {
          id: '2',
          activity: 'H',
          owner: 'PMO',
          plannedStart: '2027-03-01',
          plannedEnd: '2027-03-15',
          actualStart: '2027-03-02',
          effectivePct: 100,
          acceptanceCriteria: 'Ok',
        },
      ],
    });
    expect(digest(schedule([]))).toEqual({ taskCount: 0, globalPct: null, milestones: [] });
  });
});
