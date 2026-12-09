import ExcelJS from 'exceljs';
import { encryptedWorkbook, zipBomb } from '../portfolio/test-fixtures';

// Constructor de libros sintéticos del libro 25 (cronograma) para las pruebas del lector y de la importación (T341;
// formato-libro-cronograma §9). Todo es inventado: ningún dato de personas ni de proyectos reales. El libro imita lo
// que dice el paquete de contexto del libro 25 (seis hojas, encabezado en la fila 5, calculadas junto a las
// capturadas) y lo que la página deja «Por confirmar» se puede variar (orden, paréntesis, mayúsculas, disposición de
// la hoja Proyecto, fila del encabezado).

// ------------------------------------------------------------------------------------------------ especificación

export interface TaskSpec {
  id?: unknown;
  phase?: unknown;
  activity?: unknown;
  owner?: unknown;
  front?: unknown;
  milestone?: unknown;
  dependsOn?: unknown;
  duration?: unknown;
  plannedStart?: unknown;
  plannedEnd?: unknown;
  actualStart?: unknown;
  actualEnd?: unknown;
  progress?: unknown;
  /** `percent`: la celda del % lleva el formato `0%` (50 % guardado como 0,5). */
  progressFormat?: 'percent' | 'general';
  baselineStart?: unknown;
  baselineEnd?: unknown;
  notes?: unknown;
  criteria?: unknown;
}

export interface KeyDateSpec {
  name?: unknown;
  plannedDate?: unknown;
  actualDate?: unknown;
  linkedTaskId?: unknown;
}

export interface ProjectSpec {
  name?: unknown;
  projectId?: unknown;
  businessOwner?: unknown;
  itBusinessPartner?: unknown;
  projectManager?: unknown;
  sponsor?: unknown;
  governanceLevel?: unknown;
  startDate?: unknown;
  cutoffDate?: unknown;
  baselineVersion?: unknown;
  baselineDate?: unknown;
}

export interface ScheduleBookSpec {
  tasks?: readonly TaskSpec[];
  keyDates?: readonly KeyDateSpec[];
  /** `null` = sin hoja Proyecto. */
  project?: ProjectSpec | null;
  projectLayout?: 'form' | 'table';
  /** Fila (1-based) del encabezado de Cronograma y de Fechas clave; por defecto 5 (paquete §3). */
  headerRow?: number;
  /** `canonical`: «Fase (1 a 7)»; `plain`: «Fase»; `upper`: «FASE (1 A 7)» sin tildes. */
  headerStyle?: 'canonical' | 'plain' | 'upper';
  /** Columnas de Cronograma en el orden contrario al del libro. */
  reversed?: boolean;
  /** Si es mayor que 0, las filas vacías hasta esa fila llevan los valores guardados de las columnas calculadas. */
  calculatedUntilRow?: number;
  /** `_meta` oculta (libro exportado por la app). */
  meta?: { type: string; schemaVersion: string; projectId?: string };
  omitSheets?: readonly string[];
  /** Hojas vacías añadidas (por ejemplo `Proyectos`, para parecer un libro de portafolio). */
  extraSheets?: readonly string[];
  /** Resumen con un % de avance propio (el lector no debe leerlo). */
  summaryProgress?: number;
  /** Ajustes finales sobre el libro antes de serializarlo. */
  mutate?: (workbook: ExcelJS.Workbook) => void;
}

export interface ScheduleBookFile {
  bytes: Buffer;
  fileName: string;
}

// ----------------------------------------------------------------------------------------------------- columnas

type TaskField = Exclude<keyof TaskSpec, 'progressFormat'>;
type CalcField = 'phaseName' | 'status' | 'weight' | 'effective';

interface ColumnSpec {
  key: TaskField | CalcField;
  canonical: string;
  plain: string;
  date?: true;
}

/** Orden de las columnas del libro 25 sintético: las calculadas van mezcladas con las capturadas. */
const COLUMNS: readonly ColumnSpec[] = [
  { key: 'id', canonical: 'ID', plain: 'ID' },
  { key: 'phase', canonical: 'Fase (1 a 7)', plain: 'Fase' },
  { key: 'phaseName', canonical: 'Nombre de la fase', plain: 'Nombre de la fase' },
  { key: 'activity', canonical: 'Actividad', plain: 'Actividad' },
  { key: 'owner', canonical: 'Responsable', plain: 'Responsable' },
  { key: 'front', canonical: 'Frente (opcional)', plain: 'Frente' },
  { key: 'milestone', canonical: 'Hito (Sí o No)', plain: 'Hito' },
  { key: 'dependsOn', canonical: 'Depende de (un solo ID)', plain: 'Depende de' },
  { key: 'duration', canonical: 'Duración (días)', plain: 'Duración' },
  { key: 'plannedStart', canonical: 'Inicio plan', plain: 'Inicio plan', date: true },
  { key: 'plannedEnd', canonical: 'Fin plan', plain: 'Fin plan', date: true },
  { key: 'actualStart', canonical: 'Inicio real', plain: 'Inicio real', date: true },
  { key: 'actualEnd', canonical: 'Fin real', plain: 'Fin real', date: true },
  { key: 'progress', canonical: '% avance', plain: '% avance' },
  { key: 'status', canonical: 'Estado', plain: 'Estado' },
  { key: 'weight', canonical: 'Peso', plain: 'Peso' },
  { key: 'effective', canonical: 'Avance efectivo', plain: 'Avance efectivo' },
  { key: 'baselineStart', canonical: 'Inicio base', plain: 'Inicio base', date: true },
  { key: 'baselineEnd', canonical: 'Fin base', plain: 'Fin base', date: true },
  { key: 'notes', canonical: 'Notas', plain: 'Notas' },
  { key: 'criteria', canonical: 'Criterio de aceptación', plain: 'Criterio de aceptación' },
];

/** Lo que el libro guarda en las columnas calculadas de una tarea (valores falsos a propósito: no se leen). */
const CALCULATED_VALUES: Record<CalcField, unknown> = {
  phaseName: 'Nombre calculado',
  status: 'Atrasada',
  weight: 99,
  effective: 77,
};
/** Lo que guarda una fila vacía del libro 25 por fórmula. */
const EMPTY_ROW_CALCULATED: Record<CalcField, unknown> = {
  phaseName: '',
  status: 'No iniciada',
  weight: 1,
  effective: 0,
};

const KEY_DATE_COLUMNS: readonly { key: string; canonical: string; plain: string }[] = [
  { key: 'name', canonical: 'Fecha clave', plain: 'Fecha clave' },
  { key: 'plannedDate', canonical: 'Fecha plan', plain: 'Fecha plan' },
  { key: 'actualDate', canonical: 'Fecha real o confirmada', plain: 'Fecha real' },
  { key: 'linkedTaskId', canonical: 'Actividad ligada (ID)', plain: 'Actividad ligada' },
  { key: 'phaseOfTask', canonical: 'Fase de la tarea', plain: 'Fase de la tarea' },
  { key: 'plannedEndOfTask', canonical: 'Fin plan de la actividad', plain: 'Fin plan de la actividad' },
  { key: 'margin', canonical: 'Margen (días)', plain: 'Margen' },
  { key: 'status', canonical: 'Estado', plain: 'Estado' },
];

const PROJECT_LABELS: readonly { key: keyof ProjectSpec; canonical: string; plain: string }[] = [
  { key: 'name', canonical: 'Proyecto', plain: 'Proyecto' },
  { key: 'projectId', canonical: 'ID en el portafolio (opcional)', plain: 'ID en el portafolio' },
  { key: 'businessOwner', canonical: 'Dueño del Negocio', plain: 'Dueño del Negocio' },
  { key: 'itBusinessPartner', canonical: 'Socio de Negocio de TI', plain: 'Socio de Negocio de TI' },
  { key: 'projectManager', canonical: 'Gerente de proyecto', plain: 'Gerente de proyecto' },
  { key: 'sponsor', canonical: 'Patrocinador', plain: 'Patrocinador' },
  { key: 'governanceLevel', canonical: 'Nivel de gobierno', plain: 'Nivel de gobierno' },
  { key: 'startDate', canonical: 'Fecha de inicio', plain: 'Fecha de inicio' },
  { key: 'cutoffDate', canonical: 'Fecha de corte (opcional)', plain: 'Fecha de corte' },
  { key: 'baselineVersion', canonical: 'Versión de la línea base', plain: 'Versión de la línea base' },
  { key: 'baselineDate', canonical: 'Fecha de la línea base', plain: 'Fecha de la línea base' },
];

const withoutAccents = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '');

function headerText(
  entry: { canonical: string; plain: string },
  style: ScheduleBookSpec['headerStyle'],
): string {
  if (style === 'plain') return entry.plain;
  if (style === 'upper') return withoutAccents(entry.canonical).toUpperCase();
  return entry.canonical;
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
/** Un `AAAA-MM-DD` se escribe como fecha de Excel; cualquier otro valor se escribe tal cual. */
const asCellValue = (value: unknown): ExcelJS.CellValue =>
  typeof value === 'string' && ISO_DAY.test(value)
    ? new Date(`${value}T00:00:00.000Z`)
    : (value as ExcelJS.CellValue);

// ----------------------------------------------------------------------------------------------------- ejemplo

export const SAMPLE_TASKS: readonly TaskSpec[] = [
  {
    id: '1',
    phase: 1,
    activity: 'Definir alcance',
    owner: 'PMO',
    front: 'Alcance',
    milestone: 'No',
    dependsOn: null,
    duration: 5,
    plannedStart: '2027-01-04',
    plannedEnd: '2027-01-08',
    actualStart: '2027-01-04',
    actualEnd: '2027-01-08',
    progress: 1,
    progressFormat: 'percent',
    baselineStart: '2027-01-04',
    baselineEnd: '2027-01-08',
    notes: 'Sin novedad',
  },
  {
    id: '2',
    phase: 2,
    activity: 'Diseñar la solución',
    owner: 'Arquitectura',
    front: null,
    milestone: 'No',
    dependsOn: '1',
    duration: 10,
    plannedStart: '2027-01-11',
    plannedEnd: '2027-01-22',
    actualStart: '2027-01-11',
    actualEnd: null,
    progress: 0.5,
    progressFormat: 'percent',
    baselineStart: '2027-01-11',
    baselineEnd: '2027-01-22',
  },
  {
    id: '3',
    phase: 3,
    activity: 'Aprobar el diseño',
    owner: 'Comité Directivo',
    milestone: 'Sí',
    dependsOn: '2',
    duration: 0,
    plannedStart: '2027-01-25',
    plannedEnd: '2027-01-25',
    progress: 0,
    progressFormat: 'percent',
    baselineStart: '2027-01-25',
    baselineEnd: '2027-01-25',
    criteria: 'Acta firmada',
  },
  {
    id: '4',
    phase: 4,
    activity: 'Construir',
    owner: 'Equipo del proyecto',
    milestone: 'No',
    dependsOn: '3',
    duration: 20,
    plannedStart: '2027-01-26',
    plannedEnd: '2027-02-22',
    progress: 0,
    progressFormat: 'percent',
  },
];

export const SAMPLE_KEY_DATES: readonly KeyDateSpec[] = [
  { name: 'Comité de arranque', plannedDate: '2027-01-11', actualDate: null, linkedTaskId: '1' },
  { name: 'Cierre del contrato', plannedDate: '2027-03-01', actualDate: '2027-03-02', linkedTaskId: '3' },
];

export const SAMPLE_PROJECT: ProjectSpec = {
  name: 'Proyecto de ejemplo P-001',
  projectId: 'P-001',
  businessOwner: 'Área Uno',
  itBusinessPartner: 'Socio Uno',
  projectManager: 'Gerente Uno',
  sponsor: 'Patrocinador Uno',
  governanceLevel: 'Estándar',
  startDate: '2027-01-04',
  cutoffDate: '2027-02-01',
  baselineVersion: 'v1',
  baselineDate: '2027-01-05',
};

// ---------------------------------------------------------------------------------------------------- construcción

const SHEETS = ['Instrucciones', 'Proyecto', 'Cronograma', 'Fechas clave', 'Resumen', 'Listas'] as const;

function writeTasks(ws: ExcelJS.Worksheet, spec: ScheduleBookSpec, headerRow: number): void {
  const style = spec.headerStyle ?? 'canonical';
  const columns = spec.reversed === true ? [...COLUMNS].reverse() : COLUMNS;
  ws.getCell(1, 1).value = 'Cronograma del proyecto';
  columns.forEach((column, i) => {
    ws.getCell(headerRow, i + 1).value = headerText(column, style);
  });
  const tasks = spec.tasks ?? SAMPLE_TASKS;
  tasks.forEach((task, t) => {
    const r = headerRow + 1 + t;
    columns.forEach((column, i) => {
      const cell = ws.getCell(r, i + 1);
      if (column.key in CALCULATED_VALUES) {
        cell.value = CALCULATED_VALUES[column.key as CalcField] as ExcelJS.CellValue;
        return;
      }
      const value = task[column.key as TaskField];
      if (value === undefined || value === null) return;
      cell.value = column.date === true ? asCellValue(value) : (value as ExcelJS.CellValue);
      if (column.date === true && typeof value === 'string' && ISO_DAY.test(value))
        cell.numFmt = 'yyyy-mm-dd';
      if (column.key === 'progress' && task.progressFormat === 'percent') cell.numFmt = '0%';
    });
  });
  const until = spec.calculatedUntilRow ?? 0;
  for (let r = headerRow + 1 + tasks.length; r <= until; r++) {
    columns.forEach((column, i) => {
      if (column.key in EMPTY_ROW_CALCULATED) {
        ws.getCell(r, i + 1).value = EMPTY_ROW_CALCULATED[column.key as CalcField] as ExcelJS.CellValue;
      }
    });
  }
}

function writeKeyDates(ws: ExcelJS.Worksheet, spec: ScheduleBookSpec, headerRow: number): void {
  const style = spec.headerStyle ?? 'canonical';
  ws.getCell(1, 1).value = 'Fechas clave';
  KEY_DATE_COLUMNS.forEach((column, i) => {
    ws.getCell(headerRow, i + 1).value = headerText(column, style);
  });
  (spec.keyDates ?? SAMPLE_KEY_DATES).forEach((keyDate, k) => {
    const r = headerRow + 1 + k;
    KEY_DATE_COLUMNS.forEach((column, i) => {
      if (['phaseOfTask', 'plannedEndOfTask', 'margin', 'status'].includes(column.key)) {
        ws.getCell(r, i + 1).value = column.key === 'status' ? 'Choque' : 'calculado';
        return;
      }
      const value = (keyDate as Record<string, unknown>)[column.key];
      if (value !== undefined && value !== null) ws.getCell(r, i + 1).value = asCellValue(value);
    });
  });
}

function writeProject(ws: ExcelJS.Worksheet, spec: ScheduleBookSpec, project: ProjectSpec): void {
  const style = spec.headerStyle ?? 'canonical';
  ws.getCell(1, 1).value = 'Datos del proyecto';
  if (spec.projectLayout === 'table') {
    PROJECT_LABELS.forEach((label, i) => {
      ws.getCell(4, i + 1).value = headerText(label, style);
      const value = project[label.key];
      if (value !== undefined && value !== null) ws.getCell(5, i + 1).value = asCellValue(value);
    });
    return;
  }
  ws.getCell(3, 1).value = 'Dato';
  ws.getCell(3, 2).value = 'Valor';
  PROJECT_LABELS.forEach((label, i) => {
    ws.getCell(4 + i, 1).value = headerText(label, style);
    const value = project[label.key];
    if (value !== undefined && value !== null) ws.getCell(4 + i, 2).value = asCellValue(value);
  });
}

/** Arma el libro y lo serializa. Se puede abrir con `exceljs` y con `readScheduleBook`. */
export async function buildScheduleBook(spec: ScheduleBookSpec = {}): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const omitted = new Set(spec.omitSheets ?? []);
  const headerRow = spec.headerRow ?? 5;
  for (const name of SHEETS) {
    if (omitted.has(name)) continue;
    const ws = wb.addWorksheet(name);
    if (name === 'Instrucciones') ws.getCell(1, 1).value = 'Cómo llenar el cronograma (texto de ayuda)';
    if (name === 'Proyecto') {
      if (spec.project === null) {
        wb.removeWorksheet(ws.id);
        continue;
      }
      writeProject(ws, spec, spec.project ?? SAMPLE_PROJECT);
    }
    if (name === 'Cronograma') writeTasks(ws, spec, headerRow);
    if (name === 'Fechas clave') writeKeyDates(ws, spec, headerRow);
    if (name === 'Resumen') {
      ws.getCell(1, 1).value = 'Resumen';
      ws.getCell(3, 1).value = 'Avance del proyecto';
      ws.getCell(3, 2).value = spec.summaryProgress ?? 0.1;
      ws.getCell(3, 2).numFmt = '0%';
    }
    if (name === 'Listas') ws.getCell(1, 1).value = 'Responsables';
  }
  for (const name of spec.extraSheets ?? []) wb.addWorksheet(name).getCell(1, 1).value = 'ID proyecto';
  if (spec.meta !== undefined) {
    const meta = wb.addWorksheet('_meta');
    meta.state = 'hidden';
    const rows: [string, string][] = [
      ['schemaVersion', spec.meta.schemaVersion],
      ['type', spec.meta.type],
      ['author', 'Autor de prueba'],
      ['generatedAt', '2027-03-02T09:30:00.000Z'],
    ];
    if (spec.meta.projectId !== undefined) rows.push(['projectId', spec.meta.projectId]);
    rows.forEach(([key, value], i) => {
      meta.getCell(i + 1, 1).value = key;
      meta.getCell(i + 1, 2).value = value;
    });
  }
  spec.mutate?.(wb);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

// ------------------------------------------------------------------------------------------- libros con nombre

/** `n` tareas mínimas (ID, fase y actividad), para los topes. */
export const manyTasks = (n: number, prefix = 'T'): TaskSpec[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `${prefix}${String(i + 1)}`,
    phase: (i % 7) + 1,
    activity: `Actividad ${prefix}${String(i + 1)}`,
    milestone: 'No',
  }));

export const manyKeyDates = (n: number, prefix = 'Fecha'): KeyDateSpec[] =>
  Array.from({ length: n }, (_, i) => ({ name: `${prefix} ${String(i + 1)}`, plannedDate: '2027-03-01' }));

export type ScheduleBookName =
  // §9.1 y §9.2
  | 'full'
  | 'reordered'
  | 'plainHeaders'
  | 'upperHeaders'
  | 'reorderedPlainUpper'
  // §9.3
  | 'header1'
  | 'header20'
  | 'header21'
  // §9.4
  | 'noScheduleSheet'
  | 'portfolioBook'
  | 'scheduleAndProjects'
  | 'futureMeta'
  | 'currentMeta'
  | 'otherMeta'
  | 'metaProjectMismatch'
  // §9.5
  | 'calculatedRows'
  // §9.6
  | 'cr37'
  | 'cr38'
  // §9.7
  | 'percents'
  // §9.8
  | 'fakeSummary'
  // §9.9
  | 'projectDiffers'
  | 'projectForm'
  | 'projectTable'
  | 'noProjectSheet'
  | 'noKeyDatesSheet'
  // §9.10
  | 'baselineV1'
  | 'baselineV2'
  | 'baselineNoVersion'
  | 'baselineNone'
  // §9.11
  | 'tasks200'
  | 'tasks60'
  | 'keyDates12'
  | 'keyDates1'
  // columnas y valores
  | 'missingColumns'
  | 'missingRequiredColumn'
  | 'repeatedColumn'
  | 'weirdValues'
  | 'formulasAndText'
  | 'longText'
  // §9.13
  | 'xlsm'
  | 'xls'
  | 'damaged'
  | 'encrypted'
  | 'over10MB'
  | 'zipBomb'
  | 'embeddedImage'
  | 'tooManyRows';

const file = async (spec: ScheduleBookSpec, fileName = 'cronograma.xlsx'): Promise<ScheduleBookFile> => ({
  bytes: await buildScheduleBook(spec),
  fileName,
});

/** Una tarea del caso con los valores por defecto de una fila válida y los que se cambian. */
const task = (id: string | number, overrides: TaskSpec = {}): TaskSpec => ({
  id,
  phase: 1,
  activity: `Actividad ${id}`,
  milestone: 'No',
  ...overrides,
});

const PNG_1X1 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

export const scheduleBooks: Record<ScheduleBookName, () => Promise<ScheduleBookFile>> = {
  full: () => file({}),
  reordered: () => file({ reversed: true }),
  plainHeaders: () => file({ headerStyle: 'plain' }),
  upperHeaders: () => file({ headerStyle: 'upper' }),
  reorderedPlainUpper: () => file({ reversed: true, headerStyle: 'upper' }),

  header1: () => file({ headerRow: 1 }),
  header20: () => file({ headerRow: 20 }),
  header21: () => file({ headerRow: 21 }),

  noScheduleSheet: () => file({ omitSheets: ['Cronograma'] }),
  portfolioBook: () =>
    file({ omitSheets: ['Cronograma', 'Fechas clave', 'Proyecto'], extraSheets: ['Proyectos'] }),
  scheduleAndProjects: () => file({ extraSheets: ['Proyectos'] }),
  futureMeta: () => file({ meta: { type: 'pmo-cronograma', schemaVersion: '99', projectId: 'P-001' } }),
  currentMeta: () => file({ meta: { type: 'pmo-cronograma', schemaVersion: '1', projectId: 'P-001' } }),
  otherMeta: () => file({ meta: { type: 'pmo-proyecto', schemaVersion: '99', projectId: 'P-001' } }),
  metaProjectMismatch: () =>
    file({ meta: { type: 'pmo-cronograma', schemaVersion: '1', projectId: 'P-009' } }),

  calculatedRows: () => file({ calculatedUntilRow: 255 }),

  // CR-37: ID 7 repetido, fase 9, fechas invertidas, % 120, duración 2,5, Hito vacío, dependencia inexistente.
  cr37: () =>
    file({
      tasks: [
        task('7', { activity: 'Primera del 7' }),
        task('7', { activity: 'Segunda del 7' }),
        task('8', { phase: 9 }),
        task('9', { plannedStart: '2027-03-10', plannedEnd: '2027-03-01' }),
        task('10', { actualStart: '2027-03-10', actualEnd: '2027-03-01' }),
        task('11', { progress: 1.2, progressFormat: 'percent' }),
        task('12', { duration: 2.5 }),
        task('13', { milestone: null }),
        task('14', { dependsOn: 'X-99' }),
        task('15', { milestone: 'x' }),
        task('16', { phase: null }),
        task('17', { activity: null }),
        task(' 18 ', { duration: -3 }),
        { activity: 'Sin ID', phase: 2, milestone: 'No' },
      ],
    }),
  // CR-38: la dependencia de la tarea 5 es la 1, que en el proyecto es otra actividad.
  cr38: () =>
    file({
      tasks: [
        task('1', { activity: 'Definir alcance' }),
        task('5', { activity: 'Probar', dependsOn: '1', phase: 5 }),
      ],
    }),

  // §9.7: 0,5 con formato %, 1,2 con formato %, 30 sin formato, «50 %», −0,1, «50,5 %».
  percents: () =>
    file({
      tasks: [
        task('p1', { progress: 0.5, progressFormat: 'percent' }),
        task('p2', { progress: 1.2, progressFormat: 'percent' }),
        task('p3', { progress: 30, progressFormat: 'general' }),
        task('p4', { progress: '50 %' }),
        task('p5', { progress: -0.1, progressFormat: 'general' }),
        task('p6', { progress: '50,5 %' }),
        task('p7', { progress: 'mucho' }),
        task('p8', { progress: 0, progressFormat: 'percent' }),
      ],
    }),

  // §9.8: el Resumen dice 10 % y las tareas 89 %.
  fakeSummary: () =>
    file({
      summaryProgress: 0.1,
      tasks: [task('1', { progress: 0.89, progressFormat: 'percent' })],
    }),

  projectDiffers: () =>
    file({
      project: {
        ...SAMPLE_PROJECT,
        name: 'Otro nombre',
        projectId: 'P-777',
        sponsor: 'Otro patrocinador',
      },
    }),
  projectForm: () => file({ projectLayout: 'form' }),
  projectTable: () => file({ projectLayout: 'table' }),
  noProjectSheet: () => file({ project: null }),
  noKeyDatesSheet: () => file({ omitSheets: ['Fechas clave'] }),

  // §9.10 / §5.3: las cinco filas de la tabla de línea base se arman con estos cuatro libros y el proyecto.
  baselineV1: () => file({}),
  baselineV2: () =>
    file({ project: { ...SAMPLE_PROJECT, baselineVersion: 'v2', baselineDate: '2027-02-02' } }),
  baselineNoVersion: () =>
    file({ project: { ...SAMPLE_PROJECT, baselineVersion: null, baselineDate: null } }),
  baselineNone: () =>
    file({
      project: { ...SAMPLE_PROJECT, baselineVersion: null, baselineDate: null },
      tasks: SAMPLE_TASKS.map((t) => ({ ...t, baselineStart: null, baselineEnd: null })),
    }),

  tasks200: () => file({ tasks: manyTasks(200, 'A'), keyDates: [] }),
  tasks60: () => file({ tasks: manyTasks(60, 'B'), keyDates: [] }),
  keyDates12: () => file({ tasks: [], keyDates: manyKeyDates(12, 'Existente') }),
  keyDates1: () => file({ tasks: [], keyDates: manyKeyDates(1, 'Nueva') }),

  // Faltan columnas que el libro 25 trae (Frente, Notas) y las calculadas.
  missingColumns: () =>
    file({
      mutate: (wb) => {
        const ws = wb.getWorksheet('Cronograma');
        if (ws === undefined) return;
        const header = ws.getRow(5);
        header.eachCell((cell, c) => {
          const text = String(cell.value);
          if (text.startsWith('Frente')) ws.getCell(5, c).value = 'Columna extra A';
          if (text === 'Notas') ws.getCell(5, c).value = 'Columna extra B';
        });
      },
    }),
  // Sin la columna Fase (ID y Actividad faltantes ni siquiera dejan encontrar el encabezado).
  missingRequiredColumn: () =>
    file({
      mutate: (wb) => {
        const ws = wb.getWorksheet('Cronograma');
        if (ws === undefined) return;
        ws.getRow(5).eachCell((cell, c) => {
          if (cell.value === 'Fase (1 a 7)') ws.getCell(5, c).value = 'Etapa';
        });
      },
    }),
  repeatedColumn: () =>
    file({
      mutate: (wb) => {
        const ws = wb.getWorksheet('Cronograma');
        if (ws === undefined) return;
        const next = ws.columnCount + 1;
        ws.getCell(5, next).value = 'Notas';
        ws.getCell(6, next).value = 'Segunda columna de notas';
      },
    }),
  weirdValues: () =>
    file({
      tasks: [
        task('w1', {
          phase: '3',
          plannedStart: 'no es fecha',
          actualStart: '15/03/2027',
          plannedEnd: 45_000,
        }),
        task('w2', { phase: 3.0, milestone: 'SI', owner: 'gerente DE proyecto', duration: '7' }),
        task('w3', { phase: '8', milestone: true }),
        task(3, { milestone: 'no', duration: 0.5 }),
      ],
    }),
  // Fórmulas con y sin resultado guardado, y textos que parecen fórmulas.
  formulasAndText: () =>
    file({
      tasks: [
        task('f1', { activity: { formula: 'A1+1', result: 'Resultado guardado' } }),
        task('f2', { activity: 'Con fórmula sin resultado', front: { formula: '1+1' } }),
        task('f3', { activity: '=SUM(A1:A2)', notes: '+cmd|calc' }),
        task('f4', { activity: '-1+2', notes: '@SUM(A1)' }),
      ],
    }),
  longText: () => file({ tasks: [task('L1', { notes: 'x'.repeat(6000) })] }),

  xlsm: () => file({}, 'cronograma.xlsm'),
  xls: () => file({}, 'cronograma.xls'),
  damaged: async () => ({
    bytes: Buffer.concat([
      Buffer.from([0x50, 0x4b, 0x03, 0x04]),
      Buffer.from('esto no es un zip valido'.repeat(20)),
    ]),
    fileName: 'cronograma.xlsx',
  }),
  encrypted: async () => ({ bytes: encryptedWorkbook(), fileName: 'cronograma.xlsx' }),
  over10MB: async () => ({
    bytes: Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(10 * 1024 * 1024)]),
    fileName: 'cronograma.xlsx',
  }),
  zipBomb: async () => ({ bytes: await zipBomb(60), fileName: 'cronograma.xlsx' }),
  embeddedImage: () =>
    file({
      mutate: (wb) => {
        const imageId = wb.addImage({ base64: PNG_1X1, extension: 'png' });
        wb.getWorksheet('Instrucciones')?.addImage(imageId, 'D2:E4');
      },
    }),
  tooManyRows: () => file({ tasks: manyTasks(2001), keyDates: [] }),
};

export async function scheduleBook(name: ScheduleBookName): Promise<ScheduleBookFile> {
  return scheduleBooks[name]();
}
