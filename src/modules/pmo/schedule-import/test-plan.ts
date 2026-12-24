import { sampleProject } from '../portfolio/test-fixtures';
import type { Project } from '../model';
import type { ScheduleData } from '../schedule/types';
import { emptySchedule } from '../schedule/types';
import type { BookKeyDateRow, BookProjectData, BookTaskRow, ScheduleBookRead } from './book-types';

// Constructores de lo que lee el lector (`ScheduleBookRead`) y del proyecto de la app para las pruebas del plan de
// importación del cronograma (T345–T347). Sin libros `.xlsx`: el plan es puro y se prueba con lo ya leído.

let nextRow = 6;

/** Una fila de Cronograma ya leída: todo vacío salvo lo que se pase. Fase 1 y actividad por defecto. */
export function bookRow(over: Partial<BookTaskRow> & { id: string | null }): BookTaskRow {
  const row = over.row ?? nextRow++;
  return {
    phase: 1,
    phaseRaw: null,
    activity: over.id === null ? 'Sin ID' : `Actividad ${over.id}`,
    owner: null,
    front: null,
    isMilestone: false,
    milestoneRaw: null,
    dependsOn: null,
    durationDays: null,
    durationRaw: null,
    plannedStart: null,
    plannedEnd: null,
    actualStart: null,
    actualEnd: null,
    progressPct: null,
    progressOriginal: null,
    baselineStart: null,
    baselineEnd: null,
    notes: null,
    acceptanceCriteria: null,
    ...over,
    row,
  };
}

export function bookKeyDate(over: Partial<BookKeyDateRow> & { name: string | null }): BookKeyDateRow {
  return { row: nextRow++, plannedDate: null, actualDate: null, linkedTaskId: null, ...over };
}

export const NO_PROJECT: BookProjectData = {
  present: false,
  name: null,
  bookProjectId: null,
  businessOwner: null,
  itBusinessPartner: null,
  projectManager: null,
  sponsor: null,
  governanceLevel: null,
  startDate: null,
  cutoffDate: null,
  baselineVersion: null,
  baselineDate: null,
};

/** Un libro sin hoja Proyecto, con las tareas y fechas clave dadas. */
export function bookOf(
  rows: BookTaskRow[],
  over: Partial<Omit<ScheduleBookRead, 'rows' | 'project'>> & { project?: Partial<BookProjectData> } = {},
): ScheduleBookRead {
  const { project, ...rest } = over;
  return {
    meta: null,
    keyDateRows: [],
    warnings: [],
    ...rest,
    project: { ...NO_PROJECT, ...(project ?? {}) },
    rows,
  };
}

/** El proyecto de la app con ese cronograma (los demás datos son los del proyecto sintético). */
export function projectOf(schedule: ScheduleData = emptySchedule(), over: Partial<Project> = {}): Project {
  const { general, classification, controlPoints, milestones, raid, tests, benefits } =
    sampleProject('P-001');
  return {
    id: 'P-001',
    general,
    classification,
    controlPoints,
    milestones,
    raid,
    tests,
    benefits,
    schedule,
    transfer: null,
    plant: null,
    publicationStatus: 'Pendiente de publicar',
    lastPublishedAt: null,
    paramsSnapshot: null,
    lastLevel: null,
    createdAt: '2027-03-01T10:00:00.000Z',
    updatedAt: '2027-03-01T10:00:00.000Z',
    ...over,
  };
}
