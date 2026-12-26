import { DEFAULT_SCHEDULE_FIELDS } from '../model';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { classify } from '../domain/classify';
import { ANCHORS, FACTOR_LABELS, MANUAL_FACTORS, PHASES, WEIGHTED_FACTORS } from '../domain/types';
import type { AnchorName, ManualFactor, Phase, Rating } from '../domain/types';
import type { BenefitType } from '../domain/benefits';
import { BENEFIT_TYPES } from '../domain/benefits';
import type { ControlPointNumber, CyberOtConformity, Decision } from '../domain/control-points';
import type { MilestoneStatus, Severity, TestResult } from '../domain/health';
import type { RaidStatus, RaidType } from '../domain/risk';
import { checklistFromText, countMarked, techScoreFor } from '../domain/tech-checklist';
import { cellValue, findHeaderRow } from '../export/read';
import type {
  BenefitRecord,
  ClassificationData,
  ControlPointRecord,
  GeneralData,
  MilestoneRecord,
  ProjectStatus,
  RaidRecord,
  TestRecord,
} from '../model';
import {
  ERROR_CELL,
  isBlank,
  matchList,
  parseDate,
  parseNumber,
  parsePercent,
  parseRating,
  parseText,
  parseUsd,
  tolerantKey,
  type Parsed,
  type Problem,
  type Raw,
} from './cells';
import type { ProjectContent, Ranges, RangesSource, WeightsSource } from './model';
import { findSheet, normalizeName } from './tolerant';
import {
  classificationInputOf,
  standardRanges,
  standardWeights,
  teamParamsOf,
  validLimits,
  validWeights,
} from './team-params';

// Lector de libros PULSE (originales y exportados por la app) para el Portafolio. Fuente de verdad:
// `02-DOCS/wiki/pmo/formato-lectura-portafolio.md`. Solo lectura y entrada no confiable: nada se evalúa (de una
// fórmula solo se lee el resultado guardado), todo texto es texto y nunca lanza.

export type RawProject = ProjectContent;

export interface WorkbookRead {
  projects: RawProject[];
  author: string | null;
  /** Rango de IDs de la hoja «Archivo» (solo libros originales): `['P-700', 'P-799']`. */
  idRange: [string, string] | null;
  /** Fecha-hora ISO de `_meta` › `generatedAt` (solo libros exportados), si es válida. */
  generatedAt: string | null;
  /** Avisos de calidad del archivo. */
  warnings: string[];
  /**
   * Solo en un libro de cronograma (heredado o exportado; CR-31): se reconoce y no aporta proyectos (`projects` va
   * vacío y sin avisos). Lo usa el Tablero (T355) y `import.inspect` (código `ScheduleBook`).
   */
  scheduleBook?: { author: string | null; generatedAt: string | null };
  /**
   * Solo en un libro de transferencia exportado por la app (`_meta` › `type` = `pmo-transferencia`, o con hoja «Entrega»
   * y sin «Proyectos»; T440): se reconoce, no aporta proyectos ni avisos y la importación lo rechaza (`TransferBook`).
   */
  transferBook?: { author: string | null; generatedAt: string | null };
}

export type ReadResult = WorkbookRead | { unreadable: string };

/** Topes del formato de lectura (§1, aprobados): un libro es entrada no confiable. */
export const LIMITS = {
  /** Tamaño del archivo `.xlsx`. */
  bytes: 10 * 1024 * 1024,
  /** Suma de los bytes REALES de las partes del zip al descomprimirlas (nunca el tamaño que el zip declara). */
  unzippedBytes: 50 * 1024 * 1024,
  /** Bytes reales de una hoja (`xl/worksheets/*.xml`) o de `xl/sharedStrings.xml`. */
  sheetPartBytes: 16 * 1024 * 1024,
  /** Bytes reales de cualquier otra parte XML del libro. */
  otherPartBytes: 2 * 1024 * 1024,
  /** Partes (archivos) dentro del zip. */
  parts: 500,
  /** Filas físicas por hoja leída. */
  rows: 2000,
  projects: 200,
  sheets: 50,
} as const;

/** Motivos aprobados de rechazo del libro; los reutiliza el lector del cronograma (T343). */
export const REASONS = {
  damaged: 'El archivo está dañado y no se puede abrir como libro de Excel (.xlsx).',
  empty: 'El archivo está vacío.',
  otherContent: 'El archivo no es un libro de Excel: su contenido es de otro tipo.',
  encrypted: 'El archivo está protegido con contraseña y no se puede leer. Guárdelo sin contraseña.',
  tooBig: 'El archivo es demasiado grande para ser un libro PULSE (más de 10 MB).',
  tooManyRows: 'Una hoja tiene demasiadas filas para ser un libro PULSE (más de 2 000).',
  tooManyProjects: 'El libro trae demasiados proyectos para ser un libro PULSE (más de 200).',
  tooManySheets: 'El libro tiene demasiadas hojas para ser un libro PULSE (más de 50).',
  tooBigOpen: 'El libro es demasiado grande una vez abierto para ser un libro PULSE.',
  tooManyParts: 'El libro tiene demasiadas partes internas para ser un libro PULSE (más de 500).',
  foreignParts:
    'El libro contiene elementos que un libro PULSE no lleva (imágenes, macros u otros archivos incrustados). Guárdelo sin ellos.',
  noProjectsSheet: 'No es un libro PULSE: no tiene la hoja «Proyectos».',
  plantBook: 'Es un Levantamiento de Plantas Nuevas; el Tablero usa la copia publicada.',
  noHeader:
    'No es un libro PULSE: en la hoja «Proyectos» falta la fila de encabezados (la primera columna debe llamarse «ID proyecto»).',
  xlsm: 'Este formato (.xlsm, con macros) no se admite. Guarde el libro como .xlsx.',
  xls: 'Este formato (.xls, Excel antiguo) no se admite. Guarde el libro como .xlsx.',
  notXlsx: 'Solo se leen libros .xlsx; este archivo no es un .xlsx.',
} as const;

// ------------------------------------------------------------------------------------------------ vocabularios
// Listas literales de la hoja Listas (`export/format.ts`, `LIST_COLUMNS`); `vocab.test.ts` comprueba que no se
// separen.

const PROJECT_STATUSES = ['Activo', 'En pausa', 'Cerrado'] as const satisfies readonly ProjectStatus[];
const DECISIONS = [
  'Pendiente',
  'Aprobar',
  'Aprobar con condiciones',
  'En espera',
  'No aprobar',
] as const satisfies readonly Decision[];
const CONFORMITIES = [
  'No aplica',
  'Pendiente',
  'Conforme',
  'Con observaciones',
  'Veto',
] as const satisfies readonly CyberOtConformity[];
const MILESTONE_STATUSES = [
  'Saludable',
  'Atención',
  'En riesgo',
  'Crítico',
  'Completado',
] as const satisfies readonly MilestoneStatus[];
const RAID_TYPES = ['Riesgo', 'Incidencia', 'Dependencia', 'Supuesto'] as const satisfies readonly RaidType[];
const RAID_STATUSES = [
  'Abierto',
  'En mitigación',
  'Cerrado',
  'Materializado',
] as const satisfies readonly RaidStatus[];
const TEST_RESULTS = ['Pasa', 'No pasa', 'Pendiente'] as const satisfies readonly TestResult[];
const SEVERITIES = ['Crítica', 'Alta', 'Media', 'Baja', 'N-A'] as const satisfies readonly Severity[];
const PROJECT_TYPES = [
  'Analítica',
  'Redes OT',
  'Tecnología e innovación',
  'Aplicaciones',
  'Telecomunicaciones',
  'Oficina de proyectos',
  'Infraestructura',
  'Servicios TI',
  'Ciberseguridad',
  'Presupuesto',
  'Gerencia de sistemas',
  'Otros',
] as const;
const ANCHOR_NAMES = {
  cyber: 'Ciberseguridad',
  ot: 'Impacto OT',
  regulatory: 'Impacto regulatorio',
  continuity: 'Continuidad de negocio',
} as const satisfies Record<AnchorName, string>;

/** Las listas por el encabezado que llevan en la hoja Listas; `vocab.test.ts` comprueba que no se separen de ella. */
export const VOCABULARIES: Record<string, readonly string[]> = {
  Fases: PHASES,
  'Estado del proyecto': PROJECT_STATUSES,
  'Decisión del Punto de Control': DECISIONS,
  'Conformidad Ciber/OT': CONFORMITIES,
  'Estado del hito': MILESTONE_STATUSES,
  'Tipo RAID': RAID_TYPES,
  'Estado RAID': RAID_STATUSES,
  'Resultado de prueba': TEST_RESULTS,
  Severidad: SEVERITIES,
  'Tipo de beneficio': BENEFIT_TYPES,
  'Tipo de proyecto': PROJECT_TYPES,
};

// -------------------------------------------------------------------------------------------------- columnas

interface ColumnDef {
  field: string;
  /** Nombre canónico de la columna. */
  name: string;
  aliases?: readonly string[];
  /** Si falta la columna no se avisa (calculada o nueva de la app). */
  silent?: boolean;
}

const col = (field: string, name: string, extra: Partial<ColumnDef> = {}): ColumnDef => ({
  field,
  name,
  ...extra,
});

const ID_COLUMN = col('id', 'ID proyecto', { silent: true });

const PROJECT_COLUMNS: readonly ColumnDef[] = [
  ID_COLUMN,
  col('name', 'Proyecto'),
  col('businessOwner', 'Dueño del negocio'),
  col('itBusinessPartner', 'Socio de negocio de TI'),
  col('projectManager', 'Gerente de proyecto'),
  col('phase', 'Fase actual'),
  col('status', 'Estado del proyecto'),
  col('startDate', 'Inicio planificado del proyecto', { aliases: ['Fecha de inicio'] }),
  col('plannedEndDate', 'Fin planificado del proyecto', { aliases: ['Fecha fin planificada'] }),
  col('approvedBudgetUsd', 'Presupuesto aprobado (USD)'),
  col('executedBudgetUsd', 'Presupuesto ejecutado (USD)'),
  col('scheduleProgressPct', '% avance del cronograma'),
  col('pendingDecision', 'Decisión pendiente', { silent: true }),
  col('statusComment', 'Comentario de estado', { silent: true, aliases: ['Comentario de estatus'] }),
  col('projectType', 'Tipo de proyecto'),
  col('sponsor', 'Patrocinador', { silent: true }),
  col('location', 'Ubicación', { silent: true }),
];

const FACTOR_COLUMN_NAMES: Record<ManualFactor | 'budget' | 'duration', string> = {
  businessImpact: 'Impacto al negocio',
  budget: 'Presupuesto',
  techComplexity: 'Complejidad tecnológica',
  duration: 'Duración',
  implementationComplexity: 'Complejidad de implementación',
  dependencies: 'Dependencias',
  operationalCriticality: 'Criticidad operacional',
  areasInvolved: 'Número de áreas involucradas',
  vendorCount: 'Número de proveedores',
  residualRisk: 'Riesgo residual general',
};

const CLASSIFICATION_COLUMNS: readonly ColumnDef[] = [
  ID_COLUMN,
  ...WEIGHTED_FACTORS.map((f) =>
    col(f, FACTOR_COLUMN_NAMES[f], { silent: f === 'budget' || f === 'duration' }),
  ),
  ...ANCHORS.map((a) => col(`anchor:${a}`, ANCHOR_NAMES[a], { aliases: [`Ancla: ${ANCHOR_NAMES[a]}`] })),
  col('techChecklist', 'Lista de complejidad tecnológica', { silent: true }),
];

const CONTROL_POINT_COLUMNS: readonly ColumnDef[] = [
  ID_COLUMN,
  col('point', 'Punto de Control'),
  col('plannedDate', 'Fecha planificada'),
  col('actualDate', 'Fecha real'),
  col('decision', 'Decisión'),
  col('approver', 'Quién aprueba', { silent: true }),
  col('conformity', 'Conformidad Ciber/OT'),
  col('notes', 'Condiciones u observaciones', { silent: true }),
];

const MILESTONE_COLUMNS: readonly ColumnDef[] = [
  ID_COLUMN,
  col('milestoneId', 'ID hito', { silent: true }),
  col('name', 'Hito'),
  col('owner', 'Responsable', { silent: true }),
  col('date', 'Fecha'),
  col('acceptanceCriteria', 'Criterio de aceptación', { silent: true }),
  col('status', 'Estado'),
];

const RAID_COLUMNS: readonly ColumnDef[] = [
  ID_COLUMN,
  col('itemId', 'ID', { silent: true }),
  col('type', 'Tipo'),
  col('description', 'Descripción'),
  col('probability', 'Probabilidad (1-5)', { aliases: ['Probabilidad'] }),
  col('impact', 'Impacto (1-5)', { aliases: ['Impacto'] }),
  col('owner', 'Responsable', { silent: true }),
  col('mitigation', 'Mitigación', { silent: true }),
  col('triggerEvent', 'Disparador', { silent: true }),
  col('contingency', 'Contingencia', { silent: true }),
  col('reviewDate', 'Fecha de revisión', { silent: true }),
  col('status', 'Estado'),
  col('affectedAnchor', 'Ancla afectada', { silent: true }),
];

const TEST_COLUMNS: readonly ColumnDef[] = [
  ID_COLUMN,
  col('testId', 'ID', { silent: true }),
  col('name', 'Caso de prueba'),
  col('result', 'Resultado'),
  col('severity', 'Severidad si falla', { aliases: ['Severidad'] }),
  col('comment', 'Comentario', { silent: true }),
  // Los libros de antes de la 2.4 no las traen: sin aviso.
  col('scheduledDate', 'Fecha programada', { silent: true }),
  col('executedDate', 'Fecha de ejecución', { silent: true }),
];

const BENEFIT_COLUMNS: readonly ColumnDef[] = [
  ID_COLUMN,
  col('name', 'Beneficio'),
  col('type', 'Tipo de beneficio'),
  col('kpi', 'KPI', { silent: true }),
  col('baseline', 'Línea base'),
  col('target', 'Meta'),
  col('measurementDate', 'Fecha de medición', { silent: true }),
  col('actual', 'Valor real medido'),
  col('status', 'Estado', { silent: true }),
];

// ------------------------------------------------------------------------------------------------- celdas

/** Valor crudo de una celda: de una fórmula solo el resultado guardado; un error de Excel es `ERROR_CELL`. La
 * reutiliza el lector del cronograma (T343). */
export function rawCell(ws: ExcelJS.Worksheet, row: number, column: number): Raw {
  const cell = ws.getRow(row).getCell(column);
  const value = cell.value;
  if (typeof value === 'object' && value !== null && !(value instanceof Date)) {
    if ('error' in value) return ERROR_CELL;
    if ('result' in value && typeof value.result === 'object' && value.result !== null) {
      if (!(value.result instanceof Date) && 'error' in value.result) return ERROR_CELL;
    }
  }
  return cellValue(cell);
}

const MAX_COLUMNS = 60;
/** Campos de un PC que cuentan como «captura»: sin ninguno la fila no es un registro. */
const CAPTURED = ['plannedDate', 'actualDate', 'decision', 'conformity', 'notes'] as const;
const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);

type IssueKind = Problem | 'riskType';

/** Cuenta los valores inesperados por hoja y columna: un aviso por grupo, no uno por celda. */
class Issues {
  private readonly groups = new Map<
    string,
    { sheet: string; column: string; kind: IssueKind; rows: number }
  >();

  add(sheet: string, column: string, kind: IssueKind): void {
    const key = `${sheet}|${kind === 'truncated' ? '' : column}|${kind}`;
    const group = this.groups.get(key) ?? { sheet, column, kind, rows: 0 };
    group.rows++;
    this.groups.set(key, group);
  }

  warnings(): string[] {
    return [...this.groups.values()].map(({ sheet, column, kind, rows }) => {
      const one = rows === 1;
      const where = `En la hoja «${sheet}», `;
      switch (kind) {
        case 'unexpected':
          return `${where}${one ? '1 fila tiene' : `${String(rows)} filas tienen`} un valor de «${column}» que no se reconoce; se ${one ? 'lee como vacía' : 'leen como vacías'}.`;
        case 'unknown':
          return `${where}${one ? '1 fila tiene' : `${String(rows)} filas tienen`} un «${column}» desconocido; se ${one ? 'lee' : 'leen'} como sin dato.`;
        case 'truncated':
          return `${where}${one ? '1 texto era demasiado largo y se recortó' : `${String(rows)} textos eran demasiado largos y se recortaron`}.`;
        case 'riskType':
          return `${where}${one ? '1 fila tiene' : `${String(rows)} filas tienen`} un «${column}» desconocido o vacío; se ${one ? 'lee' : 'leen'} como «Riesgo».`;
      }
    });
  }
}

/** Lo que comparten todas las hojas de un archivo mientras se lee. */
interface Context {
  warnings: string[];
  issues: Issues;
}

class Table {
  private constructor(
    readonly label: string,
    readonly ws: ExcelJS.Worksheet,
    readonly headerRow: number,
    private readonly columns: ReadonlyMap<string, number>,
    private readonly names: ReadonlyMap<string, string>,
    private readonly issues: Issues,
  ) {}

  /**
   * Abre una hoja de datos: la hoja por nombre, su encabezado y sus columnas por nombre. `null` si no hay hoja o
   * no tiene la fila de encabezados (esta última con aviso). Avisa de las columnas que faltan y de las repetidas.
   */
  static open(
    wb: ExcelJS.Workbook,
    label: string,
    defs: readonly ColumnDef[],
    { warnings, issues }: Context,
  ): Table | null {
    const ws = findSheet(wb, label);
    if (ws === undefined) return null;
    const headerRow = findHeaderRow(ws);
    if (headerRow === null) {
      warnings.push(`La hoja «${label}» no tiene la fila de encabezados; se ignora.`);
      return null;
    }
    const keyed = new Map<string, number>();
    const counts = new Map<string, number>();
    for (let c = 1; c <= Math.min(ws.columnCount, MAX_COLUMNS); c++) {
      const text = rawCell(ws, headerRow, c);
      if (typeof text !== 'string') continue;
      const key = tolerantKey(text);
      if (key === '') continue;
      counts.set(key, (counts.get(key) ?? 0) + 1);
      if (!keyed.has(key)) keyed.set(key, c);
    }
    const columns = new Map<string, number>();
    for (const def of defs) {
      const keys = [def.name, ...(def.aliases ?? [])].map(tolerantKey);
      const found = keys.map((k) => keyed.get(k)).filter((c): c is number => c !== undefined);
      if (found.length > 0) columns.set(def.field, Math.min(...found));
      else if (def.silent !== true) warnings.push(`La hoja «${label}» no tiene la columna «${def.name}».`);
      if (keys.reduce((sum, k) => sum + (counts.get(k) ?? 0), 0) > 1) {
        warnings.push(`La hoja «${label}» tiene dos columnas «${def.name}»; se usa la primera.`);
      }
    }
    return new Table(label, ws, headerRow, columns, new Map(defs.map((d) => [d.field, d.name])), issues);
  }

  /** Filas de datos (1-based) desde debajo del encabezado. */
  rows(): number[] {
    const out: number[] = [];
    for (let r = this.headerRow + 1; r <= this.ws.rowCount; r++) out.push(r);
    return out;
  }

  raw(row: number, field: string): Raw {
    const column = this.columns.get(field);
    return column === undefined ? null : rawCell(this.ws, row, column);
  }

  has(row: number, field: string): boolean {
    return !isBlank(this.raw(row, field));
  }

  private read<T>(row: number, field: string, parse: (raw: Raw) => Parsed<T>): T | null {
    const parsed = this.parse(row, field, parse);
    if (parsed.problem !== undefined)
      this.issues.add(this.label, this.names.get(field) ?? field, parsed.problem);
    return parsed.value;
  }

  /** Lee sin anotar el problema: para los campos con un aviso propio. */
  parse<T>(row: number, field: string, parse: (raw: Raw) => Parsed<T>): Parsed<T> {
    return parse(this.raw(row, field));
  }

  note(kind: IssueKind, field: string): void {
    this.issues.add(this.label, this.names.get(field) ?? field, kind);
  }

  text = (row: number, field: string): string | null => this.read(row, field, parseText);
  rating = (row: number, field: string): Rating => this.read(row, field, parseRating);
  usd = (row: number, field: string): number | null => this.read(row, field, parseUsd);
  number = (row: number, field: string): number | null => this.read(row, field, parseNumber);
  percent = (row: number, field: string): number | null => this.read(row, field, parsePercent);
  date = (row: number, field: string): string | null => this.read(row, field, parseDate);
  list<T extends string>(row: number, field: string, vocabulary: readonly T[]): T | null {
    return this.read(row, field, (raw) => matchList(raw, vocabulary));
  }
}

// ------------------------------------------------------------------------------------------- por proyecto

function generalOf(t: Table, r: number): GeneralData {
  const type = t.text(r, 'projectType');
  return {
    ...DEFAULT_SCHEDULE_FIELDS,
    name: t.text(r, 'name') ?? '',
    businessOwner: t.text(r, 'businessOwner'),
    itBusinessPartner: t.text(r, 'itBusinessPartner'),
    projectManager: t.text(r, 'projectManager'),
    sponsor: t.text(r, 'sponsor'),
    location: t.text(r, 'location'),
    phase: t.list<Phase>(r, 'phase', PHASES),
    status: t.list(r, 'status', PROJECT_STATUSES),
    startDate: t.date(r, 'startDate'),
    plannedEndDate: t.date(r, 'plannedEndDate'),
    approvedBudgetUsd: t.usd(r, 'approvedBudgetUsd'),
    executedBudgetUsd: t.usd(r, 'executedBudgetUsd'),
    scheduleProgressPct: t.percent(r, 'scheduleProgressPct'),
    pendingDecision: t.text(r, 'pendingDecision'),
    statusComment: t.text(r, 'statusComment'),
    projectType:
      type === null ? null : (PROJECT_TYPES.find((p) => tolerantKey(p) === tolerantKey(type)) ?? type),
  };
}

const EMPTY_FACTORS: Record<ManualFactor, Rating> = {
  businessImpact: null,
  techComplexity: null,
  implementationComplexity: null,
  dependencies: null,
  operationalCriticality: null,
  areasInvolved: null,
  vendorCount: null,
  residualRisk: null,
};

/** Sin fila de Clasificación (o sin la hoja): todo vacío, el proyecto queda sin clasificar. */
const emptyClassification = (): ClassificationData => ({
  factors: { ...EMPTY_FACTORS },
  techChecklist: null,
  techForced: false,
  anchors: { cyber: null, ot: null, regulatory: null, continuity: null },
});

function classificationOf(t: Table, r: number): ClassificationData {
  const factors = { ...EMPTY_FACTORS };
  for (const f of MANUAL_FACTORS) factors[f] = t.rating(r, f);
  const score = factors.techComplexity;
  const listText = t.text(r, 'techChecklist');
  const list = checklistFromText(listText);
  // Con texto que no son seis 0/1 la lista queda sin evaluar, pero no en silencio (§4.2).
  if (listText !== null && list === null) t.note('unexpected', 'techChecklist');
  // La columna trae el puntaje efectivo (§4.2). Con lista y un puntaje distinto del derivado, o sin lista y con
  // puntaje, el valor se forzó a mano; con lista y puntaje igual o vacío, el puntaje sale de la lista.
  const forced = list === null ? score !== null : score !== null && score !== techScoreFor(countMarked(list));
  factors.techComplexity = forced ? score : null;
  return {
    factors,
    techChecklist: list,
    techForced: forced,
    anchors: {
      cyber: t.rating(r, 'anchor:cyber'),
      ot: t.rating(r, 'anchor:ot'),
      regulatory: t.rating(r, 'anchor:regulatory'),
      continuity: t.rating(r, 'anchor:continuity'),
    },
  };
}

/** Número 1 a 7 del texto «PCn…» (con o sin raya, con cualquier nombre detrás). */
const controlPointNumber = (text: string | null): ControlPointNumber | null => {
  const match = text === null ? null : /^\s*PC\s*([1-7])\b/i.exec(text);
  return match === null ? null : (Number(match[1]) as ControlPointNumber);
};

const anchorFrom = (text: string | null): AnchorName | null => {
  if (text === null) return null;
  const key = tolerantKey(text.replace(/^\s*ancla\s*:/i, ''));
  return ANCHORS.find((a) => tolerantKey(ANCHOR_NAMES[a]) === key) ?? null;
};

// ----------------------------------------------------------------------------------------- pesos y rangos

const SCAN_ROWS = 100;

type Found<T> = { kind: 'ok'; value: T } | { kind: 'absent' } | { kind: 'invalid' };

/** Fila inmediatamente superior al encabezado de Clasificación, en la columna de cada uno de los 10 factores. */
function weightsFromRow(t: Table): Found<number[]> {
  if (t.headerRow < 2) return { kind: 'absent' };
  const values = WEIGHTED_FACTORS.map((f) => t.parse(t.headerRow - 1, f, parseNumber).value);
  if (values.every((v) => v === null)) return { kind: 'absent' };
  const valid = validWeights(values);
  return valid === null ? { kind: 'invalid' } : { kind: 'ok', value: valid };
}

/** Primera celda (filas y columnas acotadas) cuyo texto normalizado es `wanted`. */
function findCell(ws: ExcelJS.Worksheet, wanted: string): { row: number; column: number } | null {
  for (let r = 1; r <= Math.min(ws.rowCount, SCAN_ROWS); r++) {
    for (let c = 1; c <= Math.min(ws.columnCount, MAX_COLUMNS); c++) {
      const value = rawCell(ws, r, c);
      if (typeof value === 'string' && normalizeName(value) === wanted) return { row: r, column: c };
    }
  }
  return null;
}

/** Tabla «Factor / Peso» de Parámetros (solo en los libros exportados): los 10 pesos por nombre de factor. */
function weightsFromParams(ws: ExcelJS.Worksheet): number[] | null {
  const factor = findCell(ws, 'factor');
  if (factor === null) return null;
  let weightColumn = -1;
  for (let c = factor.column + 1; c <= Math.min(ws.columnCount, MAX_COLUMNS); c++) {
    const value = rawCell(ws, factor.row, c);
    if (typeof value === 'string' && normalizeName(value) === 'peso') weightColumn = c;
    if (weightColumn !== -1) break;
  }
  if (weightColumn === -1) return null;
  const byLabel = new Map<string, number | null>();
  for (let r = factor.row + 1; r <= factor.row + WEIGHTED_FACTORS.length; r++) {
    const label = parseText(rawCell(ws, r, factor.column)).value;
    if (label !== null) byLabel.set(tolerantKey(label), parseNumber(rawCell(ws, r, weightColumn)).value);
  }
  return validWeights(WEIGHTED_FACTORS.map((f) => byLabel.get(tolerantKey(FACTOR_LABELS[f])) ?? null));
}

/** Cuatro límites bajo el rótulo, estrictamente crecientes; `null` si no se pueden leer. */
function limitsBelow(ws: ExcelJS.Worksheet, label: string): [number, number, number, number] | null {
  const at = findCell(ws, label);
  if (at === null) return null;
  const values: number[] = [];
  for (let r = at.row + 1; r <= at.row + 4; r++) {
    const n = parseNumber(rawCell(ws, r, at.column)).value;
    if (n === null || n < 0) return null;
    values.push(n);
  }
  return validLimits(values);
}

/** Rangos del libro si las dos tablas son válidas; si no, los dos estándar. */
function rangesFromParams(ws: ExcelJS.Worksheet): Ranges | null {
  const budget = limitsBelow(ws, 'hasta (usd, incluido)');
  const duration = limitsBelow(ws, 'hasta (meses, incluido)');
  return budget === null || duration === null ? null : { budget, duration };
}

const WEIGHTS_INVALID =
  'Los pesos de los factores no suman 100 %; se usaron los pesos estándar de la metodología.';
const WEIGHTS_ABSENT =
  'No se encontraron los pesos de los factores; se usaron los estándar de la metodología.';
const RANGES_INVALID =
  'No se pudieron leer los rangos de Presupuesto o Duración de la hoja Parámetros; se usaron los estándar.';

/** Pesos y rangos del archivo (iguales para todos sus proyectos); avisa de lo que no se pudo leer. */
function readParams(
  wb: ExcelJS.Workbook,
  classification: Table | null,
  warnings: string[],
): { weights: number[]; weightsSource: WeightsSource; ranges: Ranges; rangesSource: RangesSource } {
  const params = findSheet(wb, 'Parámetros');
  let weights = standardWeights();
  let weightsSource: WeightsSource = 'estándar';
  if (classification !== null) {
    const row = weightsFromRow(classification);
    const fromParams = row.kind === 'ok' || params === undefined ? null : weightsFromParams(params);
    if (row.kind === 'ok') weights = row.value;
    else if (fromParams !== null) weights = fromParams;
    else warnings.push(row.kind === 'absent' ? WEIGHTS_ABSENT : WEIGHTS_INVALID);
    if (row.kind === 'ok' || fromParams !== null) weightsSource = 'libro';
  }
  const fromBook = params === undefined ? null : rangesFromParams(params);
  if (params !== undefined && fromBook === null) warnings.push(RANGES_INVALID);
  return fromBook === null
    ? { weights, weightsSource, ranges: standardRanges(), rangesSource: 'estándar' }
    : { weights, weightsSource, ranges: fromBook, rangesSource: 'libro' };
}

// --------------------------------------------------------------------------------------------- autor, rango

/** Valor de la hoja `_meta` (hoja oculta de dos columnas, `clave` y `valor`) por su clave tolerante. La
 * reutiliza el lector del cronograma (T308). */
export function readMeta(wb: ExcelJS.Workbook): Map<string, string> {
  const meta = new Map<string, string>();
  const ws = findSheet(wb, '_meta');
  if (ws === undefined) return meta;
  for (let r = 1; r <= Math.min(ws.rowCount, 50); r++) {
    const key = parseText(rawCell(ws, r, 1)).value;
    const value = parseText(rawCell(ws, r, 2)).value;
    if (key !== null && value !== null && !meta.has(tolerantKey(key))) meta.set(tolerantKey(key), value);
  }
  return meta;
}

const positiveInteger = (raw: Raw): number | null => {
  const text = parseText(raw).value;
  return text !== null && /^\d{1,9}$/.test(text) && Number(text) >= 1 ? Number(text) : null;
};

/** Hoja «Archivo» (original): columna B de las filas 4 a 6, por posición. */
function readArchive(wb: ExcelJS.Workbook): { author: string | null; idRange: [string, string] | null } {
  const ws = findSheet(wb, 'Archivo');
  if (ws === undefined) return { author: null, idRange: null };
  const first = positiveInteger(rawCell(ws, 5, 2));
  const last = positiveInteger(rawCell(ws, 6, 2));
  const valid = first !== null && last !== null && last >= first;
  return {
    author: parseText(rawCell(ws, 4, 2)).value,
    idRange: valid ? [`P-${String(first)}`, `P-${String(last)}`] : null,
  };
}

const isoOrNull = (text: string | undefined): string | null => {
  if (text === undefined) return null;
  const t = Date.parse(text);
  return Number.isNaN(t) ? null : new Date(t).toISOString();
};

// --------------------------------------------------------------------------------------------------- lector

/** Un ID tal como se muestra en un aviso: viene del libro (hasta 5 000 caracteres), así que se recorta. */
const clipId = (id: string): string => (id.length > 40 ? `${id.slice(0, 40)}…` : id);

/** Lista de IDs para un aviso: como mucho 6, cada uno recortado, y «y N más». */
const idList = (ids: readonly string[]): string => {
  const more = ids.length > 6 ? ` y ${String(ids.length - 6)} más` : '';
  return `${ids.slice(0, 6).map(clipId).join(', ')}${more}`;
};

const READ_SHEETS = [
  'Proyectos',
  'Clasificación',
  'Puntos de Control',
  'Hitos',
  'RAID',
  'Pruebas',
  'Beneficios',
  'Parámetros',
  'Archivo',
  '_meta',
] as const;

const OLE_SIGNATURE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
const startsWith = (bytes: Uint8Array, signature: readonly number[]): boolean =>
  signature.every((b, i) => bytes[i] === b);

/** Motivo por el que el nombre no es el de un libro `.xlsx`, o `null`. La extensión nunca se copia sin revisar. */
function extensionReason(fileName: string): string | null {
  const extension = /\.([^./\\]*)$/.exec(fileName.toLowerCase())?.[1];
  if (extension === 'xlsx') return null;
  if (extension === 'xlsm') return REASONS.xlsm;
  if (extension === 'xls') return REASONS.xls;
  if (extension !== undefined && /^[a-z0-9]{1,10}$/.test(extension)) {
    return `Solo se leen libros .xlsx; la extensión «.${extension}» no se admite.`;
  }
  return REASONS.notXlsx;
}

/** Partes que un libro PULSE puede llevar; cualquier otra (imágenes, macros, binarios) se rechaza. */
const KNOWN_PARTS: readonly RegExp[] = [
  /^\[Content_Types\]\.xml$/,
  /^_rels\/\.rels$/,
  /^docProps\/[^/]+\.xml$/,
  /^xl\/(workbook|styles|sharedStrings|calcChain|metadata)\.xml$/,
  /^xl\/_rels\/[^/]+\.rels$/,
  /^xl\/theme\/[^/]+\.xml$/,
  /^xl\/worksheets\/[^/]+\.xml$/,
  /^xl\/worksheets\/_rels\/[^/]+\.rels$/,
  /^xl\/comments[^/]*\.xml$/,
  /^xl\/(tables|drawings|charts|threadedComments|persons)\/[^/]+\.(xml|vml)$/,
  /^xl\/(drawings|charts)\/_rels\/[^/]+\.rels$/,
  /^customXml\/[^/]+\.xml$/,
  /^customXml\/_rels\/[^/]+\.rels$/,
];
const SHEET_PART = /^xl\/worksheets\/[^/]+\.xml$/;
const BIG_PART = /^xl\/(worksheets\/[^/]+|sharedStrings)\.xml$/;

/** Flujo interno de jszip (existe en 3.10.2 pero no está en sus tipos): permite pausar y así no descomprimir de más. */
interface InternalStream {
  on(event: 'data', handler: (chunk: Uint8Array) => void): InternalStream;
  on(event: 'error', handler: (error: unknown) => void): InternalStream;
  on(event: 'end', handler: () => void): InternalStream;
  pause(): void;
  resume(): InternalStream;
}
interface InternalStreamOwner {
  internalStream(type: 'uint8array'): InternalStream;
}

interface Measured {
  bytes: number;
  /** `null` si la parte se leyó entera dentro del tope. */
  stop: 'size' | 'rows' | null;
}

/**
 * Descomprime UNA parte en flujo contando los bytes reales (y, en las hojas, las filas `<row`), y se detiene en
 * cuanto pasa el tope: no confía en el tamaño declarado y nunca guarda la parte en memoria.
 */
function measure(entry: JSZip.JSZipObject, limit: number, countRows: boolean): Promise<Measured> {
  return new Promise((resolve, reject) => {
    const stream = (entry as unknown as InternalStreamOwner).internalStream('uint8array');
    const result: Measured = { bytes: 0, stop: null };
    let rows = 0;
    let tail = '';
    let done = false;
    const finish = (stop: Measured['stop']) => {
      if (done) return;
      done = true;
      result.stop = stop;
      stream.pause(); // el trabajador de jszip no sigue descomprimiendo
      resolve(result);
    };
    stream
      .on('data', (chunk: Uint8Array) => {
        if (done) return;
        result.bytes += chunk.length;
        if (result.bytes > limit) return finish('size');
        if (countRows) {
          const text = tail + Buffer.from(chunk.buffer, chunk.byteOffset, chunk.length).toString('latin1');
          // La cola (4 caracteres) no puede contener una etiqueta entera, así que no se cuenta dos veces.
          rows += text.match(/<row[\s/>]/g)?.length ?? 0;
          tail = text.slice(-4);
          if (rows > LIMITS.rows) return finish('rows');
        }
      })
      .on('error', (error: unknown) => {
        if (done) return;
        done = true;
        reject(error instanceof Error ? error : new Error('zip'));
      })
      .on('end', () => finish(null))
      .resume();
  });
}

export interface ZipScan {
  /** Motivo de rechazo, o `null` si el zip se puede entregar a `exceljs`. */
  refused: string | null;
  /** Bytes reales descomprimidos durante el examen (evidencia de que el examen se corta pronto). */
  bytesRead: number;
}

/**
 * Examen del zip antes de `exceljs`: nombres permitidos y número de partes sin descomprimir nada; luego cada parte
 * en flujo con conteo propio de bytes reales y de filas. Un libro es entrada no confiable: los tamaños que declara
 * el zip se ignoran.
 */
export async function scanZip(bytes: Uint8Array): Promise<ZipScan> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(bytes);
  } catch {
    return { refused: REASONS.damaged, bytesRead: 0 };
  }
  const files = Object.entries(zip.files).filter(([, entry]) => !entry.dir); // las carpetas no pesan
  if (files.length > LIMITS.parts) return { refused: REASONS.tooManyParts, bytesRead: 0 };
  if (files.some(([name]) => !KNOWN_PARTS.some((known) => known.test(name)))) {
    return { refused: REASONS.foreignParts, bytesRead: 0 };
  }
  if (files.filter(([name]) => SHEET_PART.test(name)).length > LIMITS.sheets) {
    return { refused: REASONS.tooManySheets, bytesRead: 0 };
  }
  let total = 0;
  for (const [name, entry] of files) {
    const cap = BIG_PART.test(name) ? LIMITS.sheetPartBytes : LIMITS.otherPartBytes;
    let measured: Measured;
    try {
      measured = await measure(entry, Math.min(cap, LIMITS.unzippedBytes - total), SHEET_PART.test(name));
    } catch {
      return { refused: REASONS.damaged, bytesRead: total };
    }
    total += measured.bytes;
    if (measured.stop === 'rows') return { refused: REASONS.tooManyRows, bytesRead: total };
    if (measured.stop === 'size') return { refused: REASONS.tooBigOpen, bytesRead: total };
  }
  return { refused: null, bytesRead: total };
}

/** Hojas que identifican un Levantamiento de Plantas Nuevas, exportado o llevado a mano (CA-19). */
const PLANT_SHEETS = ['Proyecto', 'Fechas', 'Cuestionario', 'Checklist'];

const isPlantBook = (names: readonly string[]): boolean => {
  const found = new Set(names.map(tolerantKey));
  return PLANT_SHEETS.every((name) => found.has(tolerantKey(name))) && !found.has(tolerantKey('Proyectos'));
};

/**
 * Excel añade a un libro llevado a mano partes que el examen rechaza (ajustes de impresora). Solo para dar el motivo
 * correcto se leen los nombres de hoja de `xl/workbook.xml`, con el mismo tope de bytes; el libro no se abre.
 */
async function refusedPlantBook(bytes: Uint8Array): Promise<boolean> {
  try {
    const entry = (await JSZip.loadAsync(bytes)).file('xl/workbook.xml');
    if (entry === null || (await measure(entry, LIMITS.otherPartBytes, false)).stop !== null) return false;
    const xml = await entry.async('string');
    return isPlantBook([...xml.matchAll(/<(?:\w+:)?sheet\s[^<>]*?name="([^<"]*)"/g)].map((m) => m[1] ?? ''));
  } catch {
    return false;
  }
}

/** Comprobaciones antes de abrir el libro con `exceljs`: nombre, tamaño, firma y examen del zip. Devuelve el
 * motivo aprobado del rechazo o `null`. La reutiliza el lector del cronograma (T308). */
export async function precheck(bytes: Uint8Array, fileName: string): Promise<string | null> {
  const byName = extensionReason(fileName);
  if (byName !== null) return byName;
  if (bytes.length === 0) return REASONS.empty;
  if (bytes.length > LIMITS.bytes) return REASONS.tooBig;
  if (startsWith(bytes, OLE_SIGNATURE)) return REASONS.encrypted;
  if (!startsWith(bytes, [0x50, 0x4b, 0x03, 0x04]) && !startsWith(bytes, [0x50, 0x4b, 0x05, 0x06])) {
    return REASONS.otherContent;
  }
  return (await scanZip(bytes)).refused;
}

export async function readWorkbook(bytes: Uint8Array, fileName: string): Promise<ReadResult> {
  try {
    const refused = await precheck(bytes, fileName);
    if (refused === REASONS.foreignParts && (await refusedPlantBook(bytes))) {
      return { unreadable: REASONS.plantBook };
    }
    if (refused !== null) return { unreadable: refused };
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength) as never);
    return readLoaded(workbook);
  } catch {
    return { unreadable: REASONS.damaged };
  }
}

function readLoaded(wb: ExcelJS.Workbook): ReadResult {
  if (wb.worksheets.length === 0) return { unreadable: REASONS.empty };
  for (const name of READ_SHEETS) {
    if ((findSheet(wb, name)?.rowCount ?? 0) > LIMITS.rows) return { unreadable: REASONS.tooManyRows };
  }
  if (findSheet(wb, 'Proyectos') === undefined) {
    // Antes del rechazo: un libro de cronograma no es un libro roto (cambios-excel-proyecto-y-copia §4.1).
    const meta = readMeta(wb);
    if (findSheet(wb, 'Cronograma') !== undefined || meta.get('type') === 'pmo-cronograma') {
      const author = meta.get('author') ?? null;
      const generatedAt = isoOrNull(meta.get('generatedat'));
      return {
        projects: [],
        author,
        idRange: null,
        generatedAt,
        warnings: [],
        scheduleBook: { author, generatedAt },
      };
    }
    if (findSheet(wb, 'Entrega') !== undefined || meta.get('type') === 'pmo-transferencia') {
      const author = meta.get('author') ?? null;
      const generatedAt = isoOrNull(meta.get('generatedat'));
      return {
        projects: [],
        author,
        idRange: null,
        generatedAt,
        warnings: [],
        transferBook: { author, generatedAt },
      };
    }
    if (isPlantBook(wb.worksheets.map((ws) => ws.name))) return { unreadable: REASONS.plantBook };
    return { unreadable: REASONS.noProjectsSheet };
  }
  const warnings: string[] = [];
  const ctx: Context = { warnings, issues: new Issues() };
  const orphans: Orphans = new Map();
  const projectsTable = Table.open(wb, 'Proyectos', PROJECT_COLUMNS, ctx);
  if (projectsTable === null) return { unreadable: REASONS.noHeader };

  const missing = (label: string, detail?: string, sep = ';'): string | null =>
    findSheet(wb, label) === undefined
      ? `El archivo no trae la hoja «${label}»${detail === undefined ? '.' : `${sep} ${detail}.`}`
      : null;
  const open = (label: string, defs: readonly ColumnDef[], absent: string | null): Table | null => {
    if (absent !== null) warnings.push(absent);
    return Table.open(wb, label, defs, ctx);
  };

  const byId = new Map<string, RawProject>();
  const repeated = new Set<string>();
  let rowsWithId = 0;
  for (const r of projectsTable.rows()) {
    const id = projectsTable.text(r, 'id');
    if (id === null) continue;
    if (++rowsWithId > LIMITS.projects) return { unreadable: REASONS.tooManyProjects };
    if (byId.has(id)) {
      repeated.add(id);
      continue;
    }
    byId.set(id, {
      sourceId: id,
      general: generalOf(projectsTable, r),
      classification: emptyClassification(),
      weights: standardWeights(),
      weightsSource: 'estándar',
      ranges: standardRanges(),
      rangesSource: 'estándar',
      controlPoints: [],
      milestones: [],
      raid: [],
      tests: [],
      benefits: [],
      scheduleDigest: null,
      warnings: [],
    });
  }

  if (repeated.size > 0) {
    warnings.push(
      `IDs de proyecto repetidos en la hoja Proyectos: ${idList([...repeated])}; se usa la primera fila.`,
    );
  }

  const classification = open(
    'Clasificación',
    CLASSIFICATION_COLUMNS,
    missing('Clasificación', 'los proyectos quedan sin clasificar y con los pesos estándar'),
  );
  if (classification !== null) {
    const done = new Set<string>();
    for (const r of classification.rows()) {
      const project = projectOf(classification, r, byId, orphans);
      if (project === undefined || done.has(project.sourceId)) continue;
      done.add(project.sourceId);
      project.classification = classificationOf(classification, r);
    }
  }

  const controlPoints = open(
    'Puntos de Control',
    CONTROL_POINT_COLUMNS,
    missing('Puntos de Control', 'no se muestran sus Puntos de Control', ':'),
  );
  if (controlPoints !== null) {
    let unnumbered = 0;
    const duplicated = new Set<string>();
    for (const r of controlPoints.rows()) {
      if (!controlPoints.has(r, 'point')) continue;
      const project = projectOf(controlPoints, r, byId, orphans);
      if (project === undefined) continue;
      const n = controlPointNumber(controlPoints.text(r, 'point'));
      if (n === null) {
        unnumbered++;
        continue;
      }
      // Una fila sin fechas, decisión, conformidad ni notas no es un registro (el exportador escribe siete).
      if (!CAPTURED.some((f) => controlPoints.has(r, f))) continue;
      if (project.controlPoints.some((c) => c.n === n)) {
        duplicated.add(
          `El proyecto ${clipId(project.sourceId)} tiene el PC${String(n)} repetido; se usa la primera fila.`,
        );
        continue;
      }
      project.controlPoints.push(controlPointOf(controlPoints, r, n));
    }
    warnings.push(...duplicated);
    if (unnumbered > 0) {
      warnings.push(
        `En «Puntos de Control», ${
          unnumbered === 1
            ? '1 fila no indica a qué Punto de Control corresponde (PC1 a PC7); se ignora'
            : `${String(unnumbered)} filas no indican a qué Punto de Control corresponden (PC1 a PC7); se ignoran`
        }.`,
      );
    }
    for (const p of byId.values()) p.controlPoints.sort((a, b) => a.n - b.n);
  }

  const milestones = open('Hitos', MILESTONE_COLUMNS, missing('Hitos'));
  if (milestones !== null) {
    for (const r of milestones.rows()) {
      if (!(milestones.has(r, 'name') || milestones.has(r, 'date'))) continue;
      const project = projectOf(milestones, r, byId, orphans);
      if (project === undefined) continue;
      project.milestones.push(milestoneOf(milestones, r));
    }
  }

  const raid = open('RAID', RAID_COLUMNS, missing('RAID'));
  if (raid !== null) {
    for (const r of raid.rows()) {
      if (!(raid.has(r, 'description') || raid.has(r, 'probability'))) continue;
      const project = projectOf(raid, r, byId, orphans);
      if (project === undefined) continue;
      project.raid.push(raidOf(raid, r));
    }
  }

  const tests = open('Pruebas', TEST_COLUMNS, missing('Pruebas'));
  if (tests !== null) {
    for (const r of tests.rows()) {
      if (!tests.has(r, 'name')) continue;
      const project = projectOf(tests, r, byId, orphans);
      if (project === undefined) continue;
      project.tests.push(testOf(tests, r));
    }
  }

  const benefits = open('Beneficios', BENEFIT_COLUMNS, missing('Beneficios'));
  if (benefits !== null) {
    for (const r of benefits.rows()) {
      if (!benefits.has(r, 'name')) continue;
      const project = projectOf(benefits, r, byId, orphans);
      if (project === undefined) continue;
      project.benefits.push(benefitOf(benefits, r));
    }
  }

  if (findSheet(wb, 'Parámetros') === undefined) {
    warnings.push(
      'El archivo no trae la hoja «Parámetros»; se usaron los rangos estándar de la metodología.',
    );
  }

  const meta = readMeta(wb);
  const archive = readArchive(wb);
  const author = meta.get('author') ?? archive.author;
  warnings.push(...authorWarnings(meta, archive, author, [...byId.keys()]));
  const params = readParams(wb, classification, warnings);
  warnings.push(...orphanWarnings(orphans), ...ctx.issues.warnings());
  for (const project of byId.values()) {
    Object.assign(project, params);
    project.warnings.push(...projectWarnings(project));
  }
  return {
    projects: [...byId.values()],
    author,
    idRange: archive.idRange,
    generatedAt: isoOrNull(meta.get('generatedat')),
    warnings,
  };
}

/** Versiones de `_meta` del Excel del proyecto que se leen sin aviso (v2: cronograma; C-1). */
const PROJECT_BOOK_VERSIONS: readonly string[] = ['1', '2'];

/** Avisos de autor, de `_meta` y del rango de IDs del archivo. */
function authorWarnings(
  meta: ReadonlyMap<string, string>,
  archive: { idRange: [string, string] | null },
  author: string | null,
  ids: readonly string[],
): string[] {
  const out: string[] = [];
  if (author === null) {
    out.push('No se pudo identificar al responsable del archivo (sin hoja «Archivo» ni «_meta»).');
  }
  const type = meta.get('type');
  const version = meta.get('schemaversion');
  if (
    (type !== undefined && type !== 'pmo-proyecto') ||
    (version !== undefined && !PROJECT_BOOK_VERSIONS.includes(version))
  ) {
    out.push('La hoja «_meta» no es de este formato (versión o tipo distintos); se leyó igual.');
  }
  const declared = meta.get('projectid');
  if (declared !== undefined && !ids.includes(declared)) {
    out.push(
      `La hoja «_meta» indica el proyecto ${clipId(declared)}, pero la hoja «Proyectos» trae otro; se usa el de la hoja.`,
    );
  }
  if (archive.idRange !== null) {
    const [first, last] = archive.idRange;
    const [lo, hi] = [Number(first.slice(2)), Number(last.slice(2))];
    const outside = ids.filter((id) => {
      const n = /(\d+)\s*$/.exec(id);
      return n === null || Number(n[1]) < lo || Number(n[1]) > hi;
    });
    if (outside.length > 0) {
      out.push(
        `${plural(outside.length, '1 proyecto tiene', `${String(outside.length)} proyectos tienen`)} un ID fuera de su rango ${first} a ${last}: ${idList(outside)}.`,
      );
    }
  }
  return out;
}

/** Filas hijas cuyo ID de proyecto no existe en Proyectos: cuántas y qué IDs, por hoja. */
type Orphans = Map<string, { rows: number; ids: Set<string> }>;

/** El proyecto de una fila hija. Sin ID: se ignora sin aviso. ID inexistente: se ignora y se cuenta. */
function projectOf(
  t: Table,
  r: number,
  byId: ReadonlyMap<string, RawProject>,
  orphans: Orphans,
): RawProject | undefined {
  const id = t.text(r, 'id');
  if (id === null) return undefined;
  const project = byId.get(id);
  if (project === undefined) {
    const entry = orphans.get(t.label) ?? { rows: 0, ids: new Set<string>() };
    entry.rows++;
    entry.ids.add(id);
    orphans.set(t.label, entry);
  }
  return project;
}

const orphanWarnings = (orphans: Orphans): string[] =>
  [...orphans].map(([sheet, { rows, ids }]) => {
    const all = [...ids];
    const subject = rows === 1 ? `1 fila de ${sheet} tiene` : `${String(rows)} filas de ${sheet} tienen`;
    return `${subject} un ID de proyecto que no existe en la hoja Proyectos (se ${rows === 1 ? 'ignora' : 'ignoran'}): ${idList(all)}.`;
  });

/** Avisos de calidad de un proyecto ya leído (formato §10.2, ámbito «Proyecto»). */
function projectWarnings(p: RawProject): string[] {
  const out: string[] = [];
  if (p.general.name === '') out.push(`El proyecto ${p.sourceId} no tiene nombre.`);
  if (p.general.startDate === null || p.general.plannedEndDate === null) {
    out.push(
      `El proyecto ${p.sourceId} no tiene inicio planificado o fin planificado válidos; no aparecerá en el calendario.`,
    );
  }
  const type = p.general.projectType;
  if (type !== null && !(PROJECT_TYPES as readonly string[]).includes(type)) {
    out.push(`Tipo de proyecto fuera de la lista: ${p.sourceId} («${type}»).`);
  }
  const untyped = p.benefits.filter((b) => b.type === null).length;
  if (untyped > 0) {
    out.push(
      `${String(untyped)} ${untyped === 1 ? 'beneficio sin tipo' : 'beneficios sin tipo'} (se agrupa como Sin tipo).`,
    );
  }
  const level = classify(classificationInputOf(p), teamParamsOf(p));
  if (level.kind === 'unclassified') {
    out.push(
      `El proyecto ${p.sourceId} está sin clasificar (${level.reason.replace(/^Sin clasificar: /, '')}); no tiene nivel de gobierno.`,
    );
  }
  const incomplete = p.raid.filter((x) => x.probability === null || x.impact === null).length;
  if (incomplete > 0) {
    out.push(
      `${String(incomplete)} ${incomplete === 1 ? 'registro del RAID sin probabilidad o impacto' : 'registros del RAID sin probabilidad o impacto'} (no se calcula su puntaje).`,
    );
  }
  return out;
}

function controlPointOf(t: Table, r: number, n: ControlPointNumber): ControlPointRecord {
  return {
    n,
    plannedDate: t.date(r, 'plannedDate'),
    actualDate: t.date(r, 'actualDate'),
    decision: t.list(r, 'decision', DECISIONS) ?? 'Pendiente',
    approver: t.text(r, 'approver'),
    cyberOtConformity: t.list(r, 'conformity', CONFORMITIES) ?? 'No aplica',
    notes: t.text(r, 'notes'),
  };
}

function milestoneOf(t: Table, r: number): MilestoneRecord {
  return {
    milestoneId: t.text(r, 'milestoneId'),
    name: t.text(r, 'name') ?? '',
    owner: t.text(r, 'owner'),
    date: t.date(r, 'date'),
    acceptanceCriteria: t.text(r, 'acceptanceCriteria'),
    status: t.list(r, 'status', MILESTONE_STATUSES),
  };
}

function raidOf(t: Table, r: number): RaidRecord {
  const type = t.parse(r, 'type', (raw) => matchList(raw, RAID_TYPES)).value;
  if (type === null) t.note('riskType', 'type');
  return {
    itemId: t.text(r, 'itemId'),
    type: type ?? 'Riesgo',
    description: t.text(r, 'description'),
    probability: t.rating(r, 'probability'),
    impact: t.rating(r, 'impact'),
    affectedAnchor: anchorFrom(t.text(r, 'affectedAnchor')),
    owner: t.text(r, 'owner'),
    mitigation: t.text(r, 'mitigation'),
    triggerEvent: t.text(r, 'triggerEvent'),
    contingency: t.text(r, 'contingency'),
    reviewDate: t.date(r, 'reviewDate'),
    status: t.list(r, 'status', RAID_STATUSES),
  };
}

function testOf(t: Table, r: number): TestRecord {
  return {
    testId: t.text(r, 'testId'),
    name: t.text(r, 'name') ?? '',
    result: t.list(r, 'result', TEST_RESULTS),
    severity: t.list(r, 'severity', SEVERITIES),
    comment: t.text(r, 'comment'),
    scheduledDate: t.date(r, 'scheduledDate'),
    executedDate: t.date(r, 'executedDate'),
  };
}

function benefitOf(t: Table, r: number): BenefitRecord {
  return {
    name: t.text(r, 'name') ?? '',
    type: t.list<BenefitType>(r, 'type', BENEFIT_TYPES),
    kpi: t.text(r, 'kpi'),
    baseline: t.number(r, 'baseline'),
    target: t.number(r, 'target'),
    measurementDate: t.date(r, 'measurementDate'),
    actual: t.number(r, 'actual'),
    status: t.text(r, 'status'),
  };
}

export { normalizeName };
