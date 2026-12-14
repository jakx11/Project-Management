import { ANNEX_A_PARAMS } from '../domain/types';
import type { Project } from '../model';
import { projectOf } from '../schedule-import/test-plan';
import { emptySchedule } from '../schedule/types';
import { computeProject, toCopyComputed } from './compute';

// CA-19 (enmienda 2026-12-14): en modo «sin» cronograma las fechas manuales alimentan la salud.

const sinProject = (over: Partial<Project['general']> = {}): Project => {
  const p = projectOf(emptySchedule(), { milestones: [] });
  p.general = {
    ...p.general,
    scheduleMode: 'sin',
    scheduleProgressPct: null,
    startDate: '2027-01-01',
    plannedEndDate: '2027-01-11',
    actualStartDate: null,
    actualEndDate: null,
    approvedBudgetUsd: 100,
    executedBudgetUsd: 90,
    ...over,
  };
  p.raid = [];
  p.tests = [];
  return p;
};
const at = (p: Project, today: string) => computeProject(p, ANNEX_A_PARAMS, today);
const signal = (c: ReturnType<typeof at>, name: string) => c.health.signals.find((s) => s.name === name);

describe('computeProject · fechas manuales en modo sin cronograma', () => {
  it('avance estimado por fechas alimenta la señal de Presupuesto (antes «no calculada»)', () => {
    const c = at(sinProject(), '2027-01-04');
    expect(c.vigentes).toMatchObject({ progressPct: 30, progressSource: 'fechas' });
    expect(signal(c, 'Presupuesto')).toMatchObject({ computed: true, status: 'Crítico' });
  });

  it('hoy después del fin sin fin real: avance 100 por tiempo, hito vencido => Atención por Hitos', () => {
    const c = at(sinProject(), '2027-02-01');
    expect(c.vigentes.progressPct).toBe(100);
    expect(signal(c, 'Hitos')).toMatchObject({ status: 'Atención' });
    expect(c.health.status).toBe('Atención');
  });

  it('con fin real: hito completado, 100 y salud Saludable', () => {
    const c = at(sinProject({ actualEndDate: '2027-01-10' }), '2027-02-01');
    expect(c.vigentes.progressPct).toBe(100);
    expect(signal(c, 'Hitos')).toMatchObject({ status: 'Saludable' });
  });

  it('hoy antes del inicio: 0 %; solo una fecha: sin hito ni avance; modo con: intacto', () => {
    expect(at(sinProject(), '2026-06-01').vigentes.progressPct).toBe(0);
    const solo = at(sinProject({ startDate: null }), '2027-01-04');
    expect(solo.vigentes.progressPct).toBeNull();
    expect(solo.vigentes.milestones.map((m) => m.milestoneId)).toEqual(['FIN-PLAN']);
    const con = sinProject();
    con.general.scheduleMode = 'con';
    expect(at(con, '2027-01-04').vigentes).toMatchObject({ progressPct: null, progressSource: null });
  });

  it('proyecto Cerrado y fechas invertidas no rompen el cálculo', () => {
    expect(at(sinProject({ status: 'Cerrado' }), '2027-01-04').vigentes.progressSource).toBe('fechas');
    expect(at(sinProject({ startDate: '2027-02-01' }), '2027-01-04').vigentes.progressPct).toBeNull();
  });

  it('la copia publicada lleva la fuente «fechas»', () => {
    expect(toCopyComputed(at(sinProject(), '2027-01-04'))).toMatchObject({
      scheduleProgressPct: 30,
      progressSource: 'fechas',
    });
  });
});
