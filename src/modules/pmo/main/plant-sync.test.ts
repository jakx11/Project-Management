import { emptySchedule } from '../schedule/types';
import type { KeyDate } from '../schedule/types';
import type { GeneralData } from '../model';
import { DEFAULT_SCHEDULE_FIELDS } from '../model';
import { syncWithPlant } from './plant-sync';
import { fakePlant, fakePlantPort } from './test-plant-port';

// Lo que el Levantamiento escribe en el proyecto (CA-20, CA-21).

const general = (patch: Partial<GeneralData> = {}): GeneralData => ({
  ...DEFAULT_SCHEDULE_FIELDS,
  name: 'Parque de prueba',
  businessOwner: null,
  itBusinessPartner: null,
  projectManager: null,
  sponsor: null,
  location: null,
  phase: null,
  status: 'Activo',
  startDate: '2027-02-01',
  plannedEndDate: null,
  approvedBudgetUsd: null,
  executedBudgetUsd: null,
  scheduleProgressPct: null,
  pendingDecision: null,
  statusComment: null,
  projectType: null,
  ...patch,
});

const digest = (patch: Parameters<typeof fakePlant>[0] = {}) => fakePlantPort.digest(fakePlant(patch));

const endOf = (g: GeneralData, cod: string | null, previous?: string | null) =>
  syncWithPlant(
    g,
    emptySchedule(),
    digest({ cod }),
    previous === undefined ? null : digest({ cod: previous }),
  ).general.plannedEndDate;

describe('fin planificado', () => {
  it('nunca queda antes de la fecha de inicio', () => {
    const late = general({ startDate: '2028-01-01', plannedEndDate: '2027-12-01' });
    expect(endOf(late, '2027-12-01')).toBeNull();
    expect(endOf({ ...late, plannedEndDate: '2028-06-01' }, '2027-12-01')).toBe('2028-06-01');
  });

  it('COD igual al inicio es válido', () => {
    expect(endOf(general(), '2027-02-01')).toBe('2027-02-01');
  });

  it('al borrar el COD se borra el fin que venía de él, y solo ese', () => {
    expect(endOf(general({ plannedEndDate: '2027-12-01' }), null, '2027-12-01')).toBeNull();
    expect(endOf(general({ plannedEndDate: '2027-10-01' }), null, '2027-12-01')).toBe('2027-10-01');
    expect(endOf(general({ plannedEndDate: '2027-10-01' }), null)).toBe('2027-10-01');
  });
});

describe('fechas clave con el cronograma lleno (máximo 12)', () => {
  const own = (i: number): KeyDate => ({
    name: `Propia ${String(i)}`,
    plannedDate: null,
    actualDate: null,
    linkedTaskId: null,
  });
  const official = (name: string, patch: Partial<KeyDate> = {}): KeyDate => ({
    name,
    plannedDate: null,
    actualDate: null,
    linkedTaskId: null,
    ...patch,
  });
  /** 12 filas: las dadas y propias hasta llenar, la última propia y sin nada. */
  const full = (first: KeyDate[]) => ({
    ...emptySchedule(),
    keyDates: [...first, ...Array.from({ length: 12 - first.length }, (_, i) => own(i + 1))],
  });
  const sync = (first: KeyDate[]) =>
    syncWithPlant(general(), full(first), digest({ dates: { cod: { date: '2027-12-01' } } }));
  const names = (result: ReturnType<typeof sync>) => result.schedule.keyDates.map((k) => k.name);

  it('cede la fila oficial en blanco, no la propia del final', () => {
    const result = sync([official('Mudanza')]);
    expect(names(result)).not.toContain('Mudanza');
    expect(names(result)).toContain('Propia 11');
    expect(names(result).at(-1)).toBe('Operación comercial');
    expect(result.unfitted).toEqual([]);
  });

  it('una fila oficial con fecha no está en blanco: la que no cabe se avisa', () => {
    const result = syncWithPlant(
      general(),
      full([official('Mudanza')]),
      digest({ dates: { mudanza: { date: '2027-06-01' }, cod: { date: '2027-12-01' } } }),
    );
    expect(names(result)).toContain('Mudanza');
    expect(result.unfitted).toEqual(['Operación comercial']);
  });

  it.each([
    ['con fecha real', { actualDate: '2027-05-01' }],
    ['ligada a una actividad', { linkedTaskId: 'T-1' }],
  ])('una fila oficial %s no está en blanco: no se quita', (_label, patch) => {
    const result = sync([official('Mudanza', patch)]);
    expect(names(result)).toContain('Mudanza');
    expect(result.schedule.keyDates).toHaveLength(12);
    expect(result.unfitted).toEqual(['Operación comercial']);
  });
});
