import { computeProject, toCopyComputed } from '../main/compute';
import { buildPublishedCopy, readCopy } from '../main/published-copy';
import { ANNEX_A_PARAMS } from '../domain/types';
import { projectOf } from '../schedule-import/test-plan';
import { emptySchedule } from '../schedule/types';
import { NO_FILTERS } from './aggregate-types';
import { summarize } from './aggregate';
import { fromPublishedCopy } from './normalize';

// CA-19: crear «sin» con fechas → publicar → leer con el cargador del Portafolio → salud y avance esperados.

function publishedRow(today: string, over: Record<string, unknown>) {
  const project = projectOf(emptySchedule(), { milestones: [] });
  project.general = {
    ...project.general,
    scheduleMode: 'sin',
    scheduleProgressPct: null,
    startDate: '2027-01-01',
    plannedEndDate: '2027-01-11',
    actualEndDate: null,
    approvedBudgetUsd: 100,
    executedBudgetUsd: 10,
    status: 'Activo',
    ...over,
  };
  project.raid = [];
  project.tests = [];
  const copy = buildPublishedCopy(project, {
    computed: toCopyComputed(computeProject(project, ANNEX_A_PARAMS, today)),
    paramsUsed: ANNEX_A_PARAMS,
    author: 'ana',
    publishedAt: '2027-03-01T10:00:00.000Z',
    appVersion: '1.2.1',
  });
  const read = readCopy(JSON.parse(JSON.stringify(copy)));
  if (!read.ok) throw new Error(read.reason);
  const projects = fromPublishedCopy(read.copy, 'ana/pmo-proyecto/P-001.json').projects;
  const { rows } = summarize(projects, { cutoff: today, filters: NO_FILTERS, includeClosed: true });
  const row = rows[0];
  if (row === undefined) throw new Error('sin fila');
  return { row, copy: read.copy };
}

describe('Portafolio · fechas manuales de un proyecto sin cronograma', () => {
  it('a mitad de plazo: avance estimado y Presupuesto calculado', () => {
    const { row, copy } = publishedRow('2027-01-06', {});
    expect(copy.computed.progressSource).toBe('fechas');
    expect(row.progressPct).toBe(50);
    expect(row.signals.find((s) => s.name === 'Presupuesto')?.status).toBe('Saludable');
  });

  it('plazo vencido sin fin real: avance 100, un hito vencido y salud Atención', () => {
    const { row } = publishedRow('2027-02-01', {});
    expect(row.progressPct).toBe(100);
    expect(row.overdueMilestones).toBe(1);
    expect(row.health).toBe('Atención');
  });

  it('con fin real: avance 100 y sin hitos vencidos', () => {
    const { row } = publishedRow('2027-02-01', { actualEndDate: '2027-01-09' });
    expect(row.progressPct).toBe(100);
    expect(row.overdueMilestones).toBe(0);
  });
});
