import { ANNEX_A_PARAMS } from '../domain/types';
import { DEFAULT_SOURCE } from '../main/params';
import { baseProject } from '../main/test-copy-v3';
import { fakePlant, fakePlantPort } from '../main/test-plant-port';
import { schedule, task } from '../schedule/test-fixtures';
import { buildSheets, type Cell } from './sheets';

// El avance de una planta en el Excel del proyecto (spec plantas-cronograma, CP-07). Datos inventados.

const sheetsOf = (progressPct: number | null) => {
  const project = {
    ...baseProject().project,
    plant: fakePlant({ pct: 40, dates: { internet: { date: '2027-05-01' } } }),
    schedule: schedule([
      task({ id: 'P1-01', durationDays: 2, plannedEnd: '2027-02-01', progressPct, isMilestone: true }),
    ]),
  };
  return buildSheets(project, {
    currentParams: ANNEX_A_PARAMS,
    paramsSource: DEFAULT_SOURCE,
    author: 'ana.perez',
    generatedAt: '2027-01-04T10:00:00.000Z',
    plantPort: fakePlantPort,
  });
};

const progressOf = (progressPct: number | null): { pct: Cell | undefined; origin: Cell | undefined } => {
  const rows = sheetsOf(progressPct).find((s) => s.name === 'Proyectos')?.rows ?? [];
  const column = (header: string) => rows[4]?.[rows[3]?.indexOf(header) ?? -1];
  return { pct: column('% avance del cronograma'), origin: column('Origen del % de avance') };
};

describe('Excel del proyecto de una planta', () => {
  it('sin avance en el cronograma: el % y el origen del Checklist', () => {
    expect(progressOf(null)).toEqual({ pct: { fraction: 0.4 }, origin: 'Del Levantamiento' });
  });

  it('con avance registrado: los del cronograma', () => {
    expect(progressOf(50)).toEqual({ pct: { fraction: 0.5 }, origin: 'Del cronograma' });
  });

  it('la hoja de hitos sigue siendo la del cronograma, sin las fechas clave del Levantamiento', () => {
    const rows = sheetsOf(null).find((s) => s.name === 'Hitos')?.rows ?? [];
    expect(JSON.stringify(rows)).toContain('P1-01');
    expect(JSON.stringify(rows)).not.toContain('LEV-');
    expect(JSON.stringify(rows)).not.toContain('Enlace de internet');
  });
});
