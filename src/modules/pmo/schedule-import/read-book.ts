import ExcelJS from 'exceljs';
import {
  ERROR_CELL,
  isBlank,
  parseDate,
  parseText,
  percentPoints,
  tolerantKey,
  type Parsed,
  type Raw,
} from '../portfolio/cells';
import { LIMITS, precheck, rawCell, readMeta, REASONS } from '../portfolio/read-workbook';
import { findSheet } from '../portfolio/tolerant';
import type { PhaseNumber } from '../schedule/types';
import type {
  BookKeyDateRow,
  BookMeta,
  BookProjectData,
  BookTaskRow,
  ScheduleBookRead,
  ScheduleBookResult,
} from './book-types';
import {
  BOOK_NOTICES,
  BOOK_REJECTIONS,
  metaProjectMismatch,
  missingColumn,
  missingRequiredColumn,
  repeatedColumn,
  truncatedTexts,
  unexpectedValues,
} from './read-reasons';

// Lector del libro de cronograma (libro 25 heredado y libro exportado por la app). Fuente de verdad:
// `02-DOCS/wiki/pmo/formato-libro-cronograma.md`. Entrada no confiable (principios 4c, 11 y 17): los mismos
// chequeos previos que el lector del Tablero (`precheck`), nada se evalúa (de una fórmula solo se lee el resultado
// guardado), todo texto es texto y nunca lanza. Lee y marca; qué se importa lo decide el plan (T346).

const HEADER_SEARCH_ROWS = 20;
const MAX_COLUMNS = 60;
const PROJECT_SCAN_ROWS = 30;
// La tabla de una fila de la hoja Proyecto tiene 11 rótulos en horizontal: se buscan en las 12 primeras columnas.
const PROJECT_SCAN_COLUMNS = 12;
const PROJECT_VALUE_COLUMNS = 12;

/** Responsables sugeridos (paquete §3.2); uno que coincide por clave tolerante se guarda con el texto sugerido. */
const SUGGESTED_OWNERS: readonly string[] = [
  'Arquitecto de Ciberseguridad',
  'Arquitectura',
  'Calidad y pruebas',
  'Comité Directivo',
  'Compras',
  'Dueño del Negocio',
  'Equipo del proyecto',
  'Finanzas',
  'Gerente de proyecto',
  'Legal',
  'Líder de OT',
  'Operaciones',
  'Patrocinador',
  'PMO',
  'Proveedor',
  'Socio de Negocio de TI',
  'Soporte y mesa de ayuda',
];

/** Largo máximo de un texto de encabezado o rótulo que se recorta por su paréntesis. */
const MAX_HEADER_TEXT = 200;

const KNOWN_META_VERSIONS: readonly string[] = ['1'];

// ----------------------------------------------------------------------------------------------- encabezados

/** El texto sin su último paréntesis descriptivo: «Hito (Sí o No)» → «Hito». */
const withoutLastParenthesis = (text: string): string =>
  // Texto del libro (no confiable): el regex sin ancla de inicio es cuadrático con rachas largas de espacios. Ningún
  // encabezado ni rótulo real pasa de 200 caracteres; uno más largo no se recorta (su clave no coincidirá con nada).
  text.length > MAX_HEADER_TEXT ? text : text.replace(/\s*\([^()]*\)\s*$/u, '');

/** Claves tolerantes de un texto de encabezado: la del texto entero y la del texto sin el último paréntesis. */
function headerKeys(text: string): string[] {
  const keys = new Set([tolerantKey(text), tolerantKey(withoutLastParenthesis(text))]);
  keys.delete('');
  return [...keys];
}

interface ColumnDef {
  field: string;
  /** Nombre que sale en los avisos y rechazos. */
  label: string;
  /** Nombres aceptados (el canónico y sus variantes); cada uno vale con o sin su último paréntesis. */
  names: readonly string[];
  /** Si falta la columna: rechazo (obligatoria), aviso o silencio. */
  onMissing: 'reject' | 'warn' | 'silent';
}

const def = (
  field: string,
  label: string,
  names: readonly string[] = [label],
  onMissing: ColumnDef['onMissing'] = 'warn',
): ColumnDef => ({ field, label, names, onMissing });

const TASK_COLUMNS: readonly ColumnDef[] = [
  def('id', 'ID', ['ID'], 'reject'),
  def('phase', 'Fase', ['Fase (1 a 7)'], 'reject'),
  def('activity', 'Actividad', ['Actividad'], 'reject'),
  def('owner', 'Responsable'),
  def('front', 'Frente', ['Frente (opcional)']),
  def('milestone', 'Hito', ['Hito (Sí o No)']),
  def('dependsOn', 'Dependencia', ['Dependencia', 'Depende de (un solo ID)']),
  def('duration', 'Duración (días)', ['Duración (días)', 'Duración']),
  def('plannedStart', 'Inicio planificado', ['Inicio planificado', 'Inicio plan']),
  def('plannedEnd', 'Fin planificado', ['Fin planificado', 'Fin plan']),
  def('actualStart', 'Inicio real'),
  def('actualEnd', 'Fin real'),
  def('progress', '% avance', ['% avance', '% de avance', 'Avance (%)']),
  def('baselineStart', 'Inicio de línea base', ['Inicio de línea base', 'Inicio base']),
  def('baselineEnd', 'Fin de línea base', ['Fin de línea base', 'Fin base']),
  def('notes', 'Notas'),
  def('criteria', 'Criterio de aceptación', ['Criterio de aceptación'], 'silent'),
];

const KEY_DATE_COLUMNS: readonly ColumnDef[] = [
  def('name', 'Fecha clave', ['Fecha clave'], 'reject'),
  def('plannedDate', 'Fecha planificada', ['Fecha planificada', 'Fecha plan']),
  def('actualDate', 'Fecha real', ['Fecha real', 'Fecha real o confirmada', 'Fecha confirmada']),
  def('linkedTaskId', 'Actividad ligada', ['Actividad ligada (ID)']),
];

const PROJECT_LABELS: readonly ColumnDef[] = [
  def('name', 'Proyecto'),
  def('bookProjectId', 'ID en el portafolio', ['ID en el portafolio (opcional)']),
  def('businessOwner', 'Dueño del Negocio'),
  def('itBusinessPartner', 'Socio de Negocio de TI'),
  def('projectManager', 'Gerente de proyecto'),
  def('sponsor', 'Patrocinador'),
  def('governanceLevel', 'Nivel de gobierno'),
  def('startDate', 'Inicio planificado del proyecto', ['Inicio planificado del proyecto', 'Fecha de inicio']),
  def('cutoffDate', 'Fecha de corte', ['Fecha de corte (opcional)']),
  def('baselineVersion', 'Versión de la línea base', ['Versión de la línea base', 'Versión']),
  def('baselineDate', 'Fecha de la línea base', ['Fecha de la línea base', 'Fecha de línea base']),
];

const defKeys = (d: ColumnDef): Set<string> => new Set(d.names.flatMap(headerKeys));
const matches = (keys: readonly string[], wanted: ReadonlySet<string>): boolean =>
  keys.some((k) => wanted.has(k));

/** Primera fila (de las 20 primeras) que trae a la vez los dos encabezados clave; `null` si no hay. */
function findHeaderRow(ws: ExcelJS.Worksheet, wanted: readonly string[]): number | null {
  for (let r = 1; r <= HEADER_SEARCH_ROWS; r++) {
    const keys = new Set<string>();
    for (let c = 1; c <= Math.min(ws.columnCount, MAX_COLUMNS); c++) {
      const raw = rawCell(ws, r, c);
      if (typeof raw === 'string') headerKeys(raw).forEach((k) => keys.add(k));
    }
    if (wanted.every((k) => keys.has(k))) return r;
  }
  return null;
}

interface ColumnMap {
  columns: Map<string, number>;
  /** Avisos de columnas que faltan y de columnas repetidas. */
  warnings: string[];
  /** Etiqueta de la primera columna obligatoria que falta, si falta alguna. */
  missingRequired: string | null;
}

/** Asigna cada columna definida a la primera columna del encabezado que la nombra. */
function mapColumns(
  ws: ExcelJS.Worksheet,
  headerRow: number,
  defs: readonly ColumnDef[],
  sheet: string,
): ColumnMap {
  const found = new Map<string, number[]>();
  const wanted = defs.map((d) => ({ d, keys: defKeys(d) }));
  for (let c = 1; c <= Math.min(ws.columnCount, MAX_COLUMNS); c++) {
    const raw = rawCell(ws, headerRow, c);
    if (typeof raw !== 'string') continue;
    const keys = headerKeys(raw);
    const hit = wanted.find(({ keys: k }) => matches(keys, k));
    if (hit !== undefined) found.set(hit.d.field, [...(found.get(hit.d.field) ?? []), c]);
  }
  const columns = new Map<string, number>();
  const warnings: string[] = [];
  let missingRequired: string | null = null;
  for (const d of defs) {
    const at = found.get(d.field);
    if (at === undefined) {
      if (d.onMissing === 'reject') missingRequired ??= d.label;
      else if (d.onMissing === 'warn') warnings.push(missingColumn(sheet, d.label));
      continue;
    }
    columns.set(d.field, at[0] as number);
    if (at.length > 1) warnings.push(repeatedColumn(sheet, d.label));
  }
  return { columns, warnings, missingRequired };
}

// --------------------------------------------------------------------------------------------------- avisos

/** Cuenta los valores inesperados por hoja y columna y los textos recortados por hoja: un aviso por grupo. */
class Issues {
  private readonly unexpected = new Map<string, { sheet: string; column: string; rows: number }>();
  private readonly truncated = new Map<string, number>();

  unexpectedValue(sheet: string, column: string): void {
    const key = `${sheet}|${column}`;
    const group = this.unexpected.get(key) ?? { sheet, column, rows: 0 };
    group.rows++;
    this.unexpected.set(key, group);
  }

  truncatedText(sheet: string): void {
    this.truncated.set(sheet, (this.truncated.get(sheet) ?? 0) + 1);
  }

  warnings(): string[] {
    return [
      ...[...this.unexpected.values()].map((g) => unexpectedValues(g.sheet, g.column, g.rows)),
      ...[...this.truncated].map(([sheet, n]) => truncatedTexts(sheet, n)),
    ];
  }
}

// -------------------------------------------------------------------------------------------------- celdas

/** Lectura tipada de las celdas de una hoja con sus columnas por campo; anota lo inesperado y lo recortado. */
class Sheet {
  constructor(
    readonly name: string,
    readonly ws: ExcelJS.Worksheet,
    private readonly columns: ReadonlyMap<string, number>,
    private readonly labels: ReadonlyMap<string, string>,
    private readonly issues: Issues,
  ) {}

  has(field: string): boolean {
    return this.columns.has(field);
  }

  raw(row: number, field: string): Raw {
    const column = this.columns.get(field);
    return column === undefined ? null : rawCell(this.ws, row, column);
  }

  /** La fila trae algún valor en alguna de las columnas capturadas. */
  captured(row: number): boolean {
    for (const field of this.columns.keys()) if (!isBlank(this.raw(row, field))) return true;
    return false;
  }

  numFmt(row: number, field: string): string {
    const column = this.columns.get(field);
    if (column === undefined) return '';
    // `exceljs` deja `numFmt` sin definir en una celda sin formato, aunque su tipo diga `string`.
    return (this.ws.getRow(row).getCell(column).numFmt as string | undefined) ?? '';
  }

  private note(field: string, parsed: Parsed<unknown>): void {
    if (parsed.problem === 'truncated') this.issues.truncatedText(this.name);
    else if (parsed.problem !== undefined)
      this.issues.unexpectedValue(this.name, this.labels.get(field) ?? field);
  }

  /** Texto (también número o booleano pasan a texto); también vale para un ID. */
  text(row: number, field: string): string | null {
    const parsed = parseText(this.raw(row, field));
    this.note(field, parsed);
    return parsed.value;
  }

  date(row: number, field: string): string | null {
    const parsed = parseDate(this.raw(row, field));
    this.note(field, parsed);
    return parsed.value;
  }

  unexpected(field: string): void {
    this.issues.unexpectedValue(this.name, this.labels.get(field) ?? field);
  }
}

const labelsOf = (defs: readonly ColumnDef[]): Map<string, string> =>
  new Map(defs.map((d) => [d.field, d.label]));

/** Texto de una celda para citarlo en un aviso (sin evaluar nada); `null` si no es texto o número. */
const quoted = (raw: Raw): string | null => {
  if (raw === ERROR_CELL || raw === null || raw instanceof Date) return null;
  const text = String(raw).trim();
  return text === '' ? null : text.slice(0, 5000);
};

function phaseOf(raw: Raw): { phase: PhaseNumber | null; phaseRaw: string | null } {
  if (isBlank(raw)) return { phase: null, phaseRaw: null };
  const valid =
    (typeof raw === 'number' && Number.isInteger(raw) && raw >= 1 && raw <= 7) ||
    (typeof raw === 'string' && /^\s*[1-7](\.0+)?\s*$/.test(raw));
  return valid
    ? { phase: Number(raw) as PhaseNumber, phaseRaw: null }
    : { phase: null, phaseRaw: quoted(raw) };
}

function milestoneOf(
  raw: Raw,
  present: boolean,
): { isMilestone: boolean; milestoneMark?: 'empty' | 'unrecognized'; milestoneRaw: string | null } {
  if (!present) return { isMilestone: false, milestoneRaw: null };
  if (isBlank(raw)) return { isMilestone: false, milestoneMark: 'empty', milestoneRaw: null };
  if (typeof raw === 'boolean') return { isMilestone: raw, milestoneRaw: null };
  const key = typeof raw === 'string' ? tolerantKey(raw) : '';
  if (key === 'si') return { isMilestone: true, milestoneRaw: null };
  if (key === 'no') return { isMilestone: false, milestoneRaw: null };
  return { isMilestone: false, milestoneMark: 'unrecognized', milestoneRaw: quoted(raw) };
}

function durationOf(raw: Raw): {
  durationDays: number | null;
  durationMark?: 'rounded' | 'invalid';
  durationRaw: string | null;
} {
  if (isBlank(raw)) return { durationDays: null, durationRaw: null };
  let n: number | null = null;
  if (typeof raw === 'number') n = raw;
  else if (typeof raw === 'string' && /^\s*\d+([.,]\d+)?\s*$/.test(raw))
    n = Number(raw.trim().replace(',', '.'));
  const rounded = n === null ? Number.NaN : Math.floor(n + 0.5);
  if (n === null || !Number.isFinite(n) || n < 0 || !Number.isSafeInteger(rounded)) {
    return { durationDays: null, durationMark: 'invalid', durationRaw: quoted(raw) };
  }
  return Number.isInteger(n)
    ? { durationDays: n, durationRaw: null }
    : { durationDays: rounded, durationMark: 'rounded', durationRaw: quoted(raw) };
}

/** `true` si el formato numérico de la celda muestra un porcentaje (un «%» fuera de comillas y sin escapar). */
const isPercentFormat = (numFmt: string): boolean => numFmt.replace(/"[^"]*"|\\./g, '').includes('%');

function ownerOf(value: string | null): string | null {
  if (value === null) return null;
  const key = tolerantKey(value);
  return SUGGESTED_OWNERS.find((o) => tolerantKey(o) === key) ?? value;
}

// ----------------------------------------------------------------------------------------------- hojas

function readTasks(sheet: Sheet, headerRow: number): BookTaskRow[] {
  const rows: BookTaskRow[] = [];
  for (let r = headerRow + 1; r <= sheet.ws.rowCount; r++) {
    if (!sheet.captured(r)) continue;
    const phase = phaseOf(sheet.raw(r, 'phase'));
    const progressRaw = sheet.raw(r, 'progress');
    let progressPct: number | null = null;
    let progressMark: 'clamped' | undefined;
    let progressOriginal: number | null = null;
    if (!isBlank(progressRaw)) {
      const points = percentPoints(progressRaw, isPercentFormat(sheet.numFmt(r, 'progress')));
      if (points === null || points < 0) sheet.unexpected('progress');
      else if (points > 100) {
        progressPct = 100;
        progressMark = 'clamped';
        progressOriginal = points;
      } else progressPct = points;
    }
    const milestone = milestoneOf(sheet.raw(r, 'milestone'), sheet.has('milestone'));
    const duration = durationOf(sheet.raw(r, 'duration'));
    rows.push({
      row: r,
      id: sheet.text(r, 'id'),
      phase: phase.phase,
      phaseRaw: phase.phaseRaw,
      activity: sheet.text(r, 'activity'),
      owner: ownerOf(sheet.text(r, 'owner')),
      front: sheet.text(r, 'front'),
      ...milestone,
      dependsOn: sheet.text(r, 'dependsOn'),
      ...duration,
      plannedStart: sheet.date(r, 'plannedStart'),
      plannedEnd: sheet.date(r, 'plannedEnd'),
      actualStart: sheet.date(r, 'actualStart'),
      actualEnd: sheet.date(r, 'actualEnd'),
      progressPct,
      ...(progressMark === undefined ? {} : { progressMark }),
      progressOriginal,
      baselineStart: sheet.date(r, 'baselineStart'),
      baselineEnd: sheet.date(r, 'baselineEnd'),
      notes: sheet.text(r, 'notes'),
      acceptanceCriteria: sheet.text(r, 'criteria'),
    });
  }
  return rows;
}

function readKeyDates(sheet: Sheet, headerRow: number): BookKeyDateRow[] {
  const rows: BookKeyDateRow[] = [];
  for (let r = headerRow + 1; r <= sheet.ws.rowCount; r++) {
    if (!sheet.captured(r)) continue;
    rows.push({
      row: r,
      name: sheet.text(r, 'name'),
      plannedDate: sheet.date(r, 'plannedDate'),
      actualDate: sheet.date(r, 'actualDate'),
      linkedTaskId: sheet.text(r, 'linkedTaskId'),
    });
  }
  return rows;
}

const EMPTY_PROJECT: BookProjectData = {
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

const DATE_FIELDS: ReadonlySet<string> = new Set(['startDate', 'cutoffDate', 'baselineDate']);

/**
 * Hoja Proyecto: cada dato se busca por su rótulo en las 30 primeras filas y 6 primeras columnas; el valor es la
 * primera celda no vacía a su derecha en la misma fila y, si no hay, la de debajo. Un rótulo nunca es un valor: así
 * sirve el formulario «Dato | Valor» y la tabla de una fila, también con valores vacíos.
 */
function readProject(ws: ExcelJS.Worksheet, issues: Issues): BookProjectData {
  const wanted = PROJECT_LABELS.map((d) => ({ d, keys: defKeys(d) }));
  const allLabelKeys = new Set(wanted.flatMap(({ keys }) => [...keys]));
  const isLabel = (raw: Raw): boolean => typeof raw === 'string' && matches(headerKeys(raw), allLabelKeys);
  const at = new Map<string, { row: number; column: number }>();
  for (let r = 1; r <= PROJECT_SCAN_ROWS; r++) {
    for (let c = 1; c <= PROJECT_SCAN_COLUMNS; c++) {
      const raw = rawCell(ws, r, c);
      if (typeof raw !== 'string') continue;
      const keys = headerKeys(raw);
      const hit = wanted.find(({ d, keys: k }) => !at.has(d.field) && matches(keys, k));
      if (hit !== undefined) at.set(hit.d.field, { row: r, column: c });
    }
  }
  const valueAt = (row: number, column: number): Raw => {
    for (let c = column + 1; c <= PROJECT_VALUE_COLUMNS; c++) {
      const raw = rawCell(ws, row, c);
      if (isLabel(raw)) break;
      if (!isBlank(raw)) return raw;
    }
    const below = rawCell(ws, row + 1, column);
    return isLabel(below) ? null : below;
  };
  const project: BookProjectData = { ...EMPTY_PROJECT, present: true };
  const labels = labelsOf(PROJECT_LABELS);
  for (const [field, pos] of at) {
    const raw = valueAt(pos.row, pos.column);
    const parsed = DATE_FIELDS.has(field) ? parseDate(raw) : parseText(raw);
    if (parsed.problem === 'truncated') issues.truncatedText('Proyecto');
    else if (parsed.problem !== undefined) issues.unexpectedValue('Proyecto', labels.get(field) ?? field);
    (project as unknown as Record<string, string | null | boolean>)[field] = parsed.value;
  }
  return project;
}

// ------------------------------------------------------------------------------------------------- lector

/**
 * Lee un libro de cronograma. Nunca lanza: un libro que no sirve devuelve su motivo (`unreadable`), con `code` si es
 * un libro de proyectos o de una versión más nueva de la app.
 */
export async function readScheduleBook(bytes: Uint8Array, fileName: string): Promise<ScheduleBookResult> {
  try {
    const refused = await precheck(bytes, fileName);
    if (refused !== null) return { unreadable: refused };
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength) as never);
    return readLoaded(workbook);
  } catch {
    return { unreadable: REASONS.damaged };
  }
}

function metaOf(workbook: ExcelJS.Workbook): BookMeta | null {
  const meta = readMeta(workbook);
  if (meta.get('type')?.trim().toLowerCase() !== 'pmo-cronograma') return null;
  return {
    type: 'pmo-cronograma',
    schemaVersion: (meta.get('schemaversion') ?? '').trim(),
    projectId: meta.get('projectid') ?? null,
  };
}

function readLoaded(wb: ExcelJS.Workbook): ScheduleBookResult {
  if (wb.worksheets.length === 0) return { unreadable: REASONS.empty };
  if (wb.worksheets.some((ws) => ws.rowCount > LIMITS.rows)) return { unreadable: REASONS.tooManyRows };

  const meta = metaOf(wb);
  if (meta !== null && !KNOWN_META_VERSIONS.includes(meta.schemaVersion)) {
    return { unreadable: BOOK_REJECTIONS.newerScheduleBook, code: 'NewerScheduleBook' };
  }
  const schedule = findSheet(wb, 'Cronograma');
  if (schedule === undefined) {
    return findSheet(wb, 'Proyectos') === undefined
      ? { unreadable: BOOK_REJECTIONS.noScheduleSheet }
      : { unreadable: BOOK_REJECTIONS.projectsBook, code: 'ProjectsBook' };
  }
  const headerRow = findHeaderRow(schedule, ['id', 'actividad']);
  if (headerRow === null) return { unreadable: BOOK_REJECTIONS.noHeader };
  const mapped = mapColumns(schedule, headerRow, TASK_COLUMNS, 'Cronograma');
  if (mapped.missingRequired !== null) return { unreadable: missingRequiredColumn(mapped.missingRequired) };

  const issues = new Issues();
  const warnings: string[] = [...mapped.warnings];
  const rows = readTasks(
    new Sheet('Cronograma', schedule, mapped.columns, labelsOf(TASK_COLUMNS), issues),
    headerRow,
  );

  const projectSheet = findSheet(wb, 'Proyecto');
  const project = projectSheet === undefined ? { ...EMPTY_PROJECT } : readProject(projectSheet, issues);
  if (projectSheet === undefined) warnings.push(BOOK_NOTICES.noProjectSheet);

  const keyDatesSheet = findSheet(wb, 'Fechas clave');
  let keyDateRows: BookKeyDateRow[] = [];
  if (keyDatesSheet === undefined) warnings.push(BOOK_NOTICES.noKeyDatesSheet);
  else {
    // «Fecha plan» es el nombre de los libros anteriores a la 2.3 (CR-14).
    const keyHeader =
      findHeaderRow(keyDatesSheet, ['fechaclave', 'fechaplanificada']) ??
      findHeaderRow(keyDatesSheet, ['fechaclave', 'fechaplan']);
    if (keyHeader === null) warnings.push(BOOK_NOTICES.keyDatesNoHeader);
    else {
      const keyMapped = mapColumns(keyDatesSheet, keyHeader, KEY_DATE_COLUMNS, 'Fechas clave');
      warnings.push(...keyMapped.warnings);
      keyDateRows = readKeyDates(
        new Sheet('Fechas clave', keyDatesSheet, keyMapped.columns, labelsOf(KEY_DATE_COLUMNS), issues),
        keyHeader,
      );
    }
  }

  if (meta?.projectId != null && project.bookProjectId !== null && meta.projectId !== project.bookProjectId) {
    warnings.push(metaProjectMismatch(meta.projectId));
  }
  warnings.push(...issues.warnings());
  const result: ScheduleBookRead = { meta, project, rows, keyDateRows, warnings };
  return result;
}
