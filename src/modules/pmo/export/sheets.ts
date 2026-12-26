import type { PlantPort } from '../../../shared/plant/types';
import { benefitProgress } from '../domain/benefits';
import { classify } from '../domain/classify';
import { ALL_APPROVED_MESSAGE, MODE_LABELS, controlPoints, nextControlPoint } from '../domain/control-points';
import { formatDecimal } from '../domain/format';
import { checklistToText, effectiveTechScore } from '../domain/tech-checklist';
import { riskLevel } from '../domain/risk';
import {
  ANCHOR_LABELS,
  ANNEX_A_PARAMS,
  FACTOR_LABELS,
  WEIGHTED_FACTORS,
  type TeamParams,
} from '../domain/types';
import { DEFAULT_SOURCE, sameParams, type ParamsSource } from '../main/params';
import type { Project } from '../model';
import { cutoffOf } from '../schedule/compute';
import { digest, of as vigentesOf, withPlant, type VigenteSource } from '../schedule/vigentes';
import {
  LISTS_SHEET,
  LISTS_TITLE,
  LIST_COLUMNS,
  META_HEADERS,
  META_SCHEMA_VERSION,
  META_SHEET,
  META_TYPE,
  PARAMS_HEADERS,
  PARAMS_SHEET,
  SHEET_HEADERS,
  SHEET_ORDER,
  SHEET_TEXTS,
  type DataSheet,
} from './format';

// Contenido de cada hoja, sin E/S: lo calculado sale del dominio con los parámetros con que se calculó el
// proyecto. `xlsx.ts` solo lo escribe.

/** Una celda: vacía, texto, número entero, o un valor con su formato de Excel. */
export type Cell =
  null | string | number | { date: string } | { usd: number } | { fraction: number } | { decimal2: number };

/**
 * `data`: título (fila 1), subtítulo (2), fila 3, encabezado (4) y datos desde la 5. `params`, `lists` y `meta`
 * tienen su propia disposición (ver la página del formato).
 */
export type SheetKind = 'data' | 'params' | 'lists' | 'meta';

export interface SheetContent {
  name: string;
  kind: SheetKind;
  /** La hoja completa desde la fila 1; las filas vacías son `[]`. */
  rows: Cell[][];
  hidden: boolean;
}

export interface ExportContext {
  /**
   * Parámetros actuales del equipo. Solo se usan si el proyecto nunca se calculó: si no, mandan los de su
   * instantánea (`paramsSnapshot`), que son los mismos que su copia publicada guarda en `paramsUsed` (CA-33).
   */
  currentParams: TeamParams;
  paramsSource: ParamsSource;
  /** Usuario de Windows de la sesión. */
  author: string;
  /** Fecha y hora ISO de la exportación. */
  generatedAt: string;
  /** Módulo de plantas: con él, una planta sin avance en su cronograma sale con el % del Checklist. */
  plantPort?: PlantPort;
}

const date = (iso: string | null): Cell => (iso === null ? null : { date: iso });
const usd = (n: number | null): Cell => (n === null ? null : { usd: n });
const percent = (pct: number | null): Cell => (pct === null ? null : { fraction: pct / 100 });

const UNCLASSIFIED = 'Sin clasificar';

const ORIGIN_TEXT: Record<VigenteSource, string> = {
  cronograma: 'Del cronograma',
  referencia: 'Referencia (capturado a mano)',
  fechas: 'Estimado por las fechas del proyecto',
  levantamiento: 'Del Levantamiento',
};

export function buildSheets(project: Project, context: ExportContext): SheetContent[] {
  const { general: g, classification: c } = project;
  const ident: Cell[] = [project.id, g.name];
  const params = project.paramsSnapshot ?? context.currentParams;

  // Hitos y % vigentes: los del cronograma si lo hay y, si no, los de referencia (capturados a mano). El estado de
  // un hito es el de su tarea con el corte del cronograma; vacío, la fecha de exportación.
  const own = vigentesOf(
    project.schedule,
    { milestones: project.milestones, progressPct: g.scheduleProgressPct },
    cutoffOf(project.schedule, context.generatedAt.slice(0, 10)),
  );
  // De la regla de una planta aquí solo entra el avance: la hoja de hitos sigue siendo la del cronograma.
  const plant =
    project.plant === null || context.plantPort === undefined
      ? null
      : context.plantPort.digest(project.plant, { location: g.location });
  const { progressPct, progressSource } = withPlant(own, plant, digest(project.schedule).started);
  const vigentes = { ...own, progressPct, progressSource };
  // Con cronograma, por fin planificado y, a igual fecha, por ID (los sin fecha al final); la referencia, como se capturó.
  const milestones =
    vigentes.milestonesSource === 'cronograma'
      ? [...vigentes.milestones].sort(
          (a, b) =>
            (a.date ?? '9999-12-31').localeCompare(b.date ?? '9999-12-31') ||
            (a.milestoneId ?? '').localeCompare(b.milestoneId ?? ''),
        )
      : vigentes.milestones;

  const result = classify(
    {
      factors: c.factors,
      techChecklist: c.techChecklist,
      techForced: c.techForced,
      anchors: c.anchors,
      approvedBudgetUsd: g.approvedBudgetUsd,
      startDate: g.startDate,
      plannedEndDate: g.plannedEndDate,
    },
    params,
  );
  const classified = result.kind === 'classified' ? result : null;
  const level = classified?.level ?? null;

  // Sin nivel la matriz de PC no se calcula (spec, *Casos borde*): no hay próximo PC, modo ni aprobadores. Los
  // nombres de las 7 filas no dependen del nivel; se toman de la tabla Estratégica (todos aplican).
  const points = controlPoints(level ?? 'Estratégico', c.anchors, project.benefits.filter(hasType));
  const next = level === null ? null : nextControlPoint(points, project.controlPoints);

  const data: Record<DataSheet, Cell[][]> = {
    Proyectos: [
      [
        ...ident,
        g.businessOwner,
        g.itBusinessPartner,
        g.projectManager,
        g.phase,
        g.status,
        date(g.startDate),
        date(g.plannedEndDate),
        usd(g.approvedBudgetUsd),
        usd(g.executedBudgetUsd),
        percent(vigentes.progressPct),
        next === null ? null : next.kind === 'next' ? next.name : ALL_APPROVED_MESSAGE,
        next?.kind === 'next' ? date(next.plannedDate) : null,
        g.pendingDecision,
        g.statusComment,
        g.projectType,
        level ?? UNCLASSIFIED,
        g.sponsor,
        g.location,
        vigentes.progressSource === null ? null : ORIGIN_TEXT[vigentes.progressSource],
      ],
    ],

    Clasificación: [
      [
        ...ident,
        c.factors.businessImpact,
        classified?.budgetScore ?? null,
        effectiveTechScore({
          techChecklist: c.techChecklist,
          techForced: c.techForced,
          techComplexity: c.factors.techComplexity,
        }),
        classified?.durationScore ?? null,
        c.factors.implementationComplexity,
        c.factors.dependencies,
        c.factors.operationalCriticality,
        c.factors.areasInvolved,
        c.factors.vendorCount,
        c.factors.residualRisk,
        c.anchors.cyber,
        c.anchors.ot,
        c.anchors.regulatory,
        c.anchors.continuity,
        classified === null ? null : { decimal2: classified.weightedScore },
        classified?.levelByScore ?? null,
        classified?.levelByAnchors ?? null,
        level ?? UNCLASSIFIED,
        g.projectType,
        // Columna 22 (al final, como las demás columnas nuevas de la app): la lista como seis 0/1.
        c.techChecklist === null ? null : checklistToText(c.techChecklist),
      ],
    ],

    'Puntos de Control': points.map((point) => {
      const record = project.controlPoints.find((r) => r.n === point.n);
      const mode = !point.applies ? 'No aplica' : level === null ? null : MODE_LABELS[point.mode];
      const approver = record?.approver ?? (level === null ? null : point.approvers);
      return [
        ...ident,
        point.name,
        date(record?.plannedDate ?? null),
        date(record?.actualDate ?? null),
        mode,
        record?.decision ?? null,
        approver,
        record?.cyberOtConformity ?? null,
        record?.notes ?? null,
      ];
    }),

    Hitos: milestones.map((m) => [
      ...ident,
      m.milestoneId,
      m.name,
      m.owner,
      date(m.date),
      m.acceptanceCriteria,
      m.status,
      ORIGIN_TEXT[m.source],
    ]),

    RAID: project.raid.map((r) => {
      const risk = riskLevel(r, level);
      return [
        ...ident,
        r.itemId,
        r.type,
        r.description,
        r.probability,
        r.impact,
        risk.score,
        risk.level,
        r.owner,
        r.mitigation,
        r.triggerEvent,
        r.contingency,
        date(r.reviewDate),
        r.status,
        r.affectedAnchor === null ? null : ANCHOR_LABELS[r.affectedAnchor],
      ];
    }),

    Pruebas: project.tests.map((t) => [
      ...ident,
      t.testId,
      t.name,
      t.result,
      t.severity,
      t.comment,
      date(t.scheduledDate),
      date(t.executedDate),
    ]),

    Beneficios: project.benefits.map((b) => [
      ...ident,
      b.name,
      b.type,
      b.kpi,
      b.baseline,
      b.target,
      date(b.measurementDate),
      b.actual,
      percent(benefitProgress(b.baseline, b.target, b.actual)),
      b.status,
    ]),
  };

  const dataSheets = (Object.keys(SHEET_HEADERS) as DataSheet[]).map((name): SheetContent => ({
    name,
    kind: 'data',
    rows: [
      [SHEET_TEXTS[name].title],
      [SHEET_TEXTS[name].subtitle],
      name === 'Clasificación' ? weightsRow(params) : [],
      [...SHEET_HEADERS[name]],
      ...data[name],
    ],
    hidden: false,
  }));
  const byName = new Map<string, SheetContent>([
    [
      PARAMS_SHEET,
      {
        name: PARAMS_SHEET,
        kind: 'params',
        rows: paramsRows(params, sourceOf(project, context)),
        hidden: false,
      },
    ],
    ...dataSheets.map((sheet): [string, SheetContent] => [sheet.name, sheet]),
    [LISTS_SHEET, { name: LISTS_SHEET, kind: 'lists', rows: listsRows(), hidden: false }],
  ]);

  return [
    ...SHEET_ORDER.map((name) => {
      const sheet = byName.get(name);
      if (sheet === undefined) throw new Error(`falta la hoja ${name}`);
      return sheet;
    }),
    {
      name: META_SHEET,
      kind: 'meta',
      rows: [
        [...META_HEADERS],
        ['schemaVersion', META_SCHEMA_VERSION],
        ['type', META_TYPE],
        ['projectId', project.id],
        ['author', context.author],
        ['generatedAt', context.generatedAt],
      ],
      hidden: true,
    },
  ];
}

const hasType = <T extends { type: unknown }>(b: T): b is T & { type: NonNullable<T['type']> } =>
  b.type !== null;

/**
 * Origen de los parámetros que muestra la hoja. Con instantánea se deduce de sus valores (la instantánea no
 * guarda el origen): iguales al Anexo A → «por defecto (Anexo A)», si no → «equipo». Sin instantánea, el actual.
 */
const sourceOf = (project: Project, context: ExportContext): ParamsSource =>
  project.paramsSnapshot === null
    ? context.paramsSource
    : sameParams(project.paramsSnapshot, ANNEX_A_PARAMS)
      ? DEFAULT_SOURCE
      : 'equipo';

/** Número para un texto: sin decimales si es entero, con dos si no. */
const plain = (n: number): string => formatDecimal(n, Number.isInteger(n) ? 0 : 2);

/** Fila 3 de Clasificación: pesos de los 10 factores (columnas C a L), su suma y el aviso del libro original. */
function weightsRow(params: TeamParams): Cell[] {
  const total = WEIGHTED_FACTORS.reduce((sum, factor) => sum + params.weights[factor], 0);
  return [
    null,
    'Peso del factor →',
    ...WEIGHTED_FACTORS.map((factor) => percent(params.weights[factor])),
    percent(total),
    '← la suma debe ser 100%',
  ];
}

/** Hoja Listas: título en A1, una columna por lista con su encabezado en la fila 3 y los valores desde la 4. */
function listsRows(): Cell[][] {
  const height = Math.max(...LIST_COLUMNS.map((c) => c.values.length));
  return [
    [LISTS_TITLE],
    [],
    LIST_COLUMNS.map((c) => c.header),
    ...Array.from({ length: height }, (_, i): Cell[] => LIST_COLUMNS.map((c) => c.values[i] ?? null)),
  ];
}

/** Texto de un rango de la tabla de Parámetros: «Hasta 50.000 USD», «Más de 50.000 hasta 150.000 USD»… */
function rangeText(limits: readonly number[], i: number, unit: string): string {
  const upTo = limits[i];
  const above = limits[i - 1];
  if (i === 0 && upTo !== undefined) return `Hasta ${plain(upTo)} ${unit}`;
  if (above !== undefined && upTo !== undefined) return `Más de ${plain(above)} hasta ${plain(upTo)} ${unit}`;
  return `Más de ${plain(limits[limits.length - 1] ?? 0)} ${unit}`;
}

/** Posiciones de la hoja Parámetros (filas 1-based, columnas B a H como en el libro original). */
export const PARAMS_LAYOUT = {
  bandRow: 4,
  headerRow: 5,
  firstRow: 6,
  weightsBandRow: 12,
  weightsHeaderRow: 13,
  firstWeightRow: 14,
  sourceRow: 25,
} as const;

/** Hoja Parámetros (CA-33): tablas de rangos (B-D y F-H), pesos (B-D) y origen, desde la fila 4. */
function paramsRows(params: TeamParams, paramsSource: ParamsSource): Cell[][] {
  const { budgetRanges: budget, durationRanges: duration } = params;
  const bands = PARAMS_HEADERS.bands;
  const score = (i: number): Cell[] => [
    null,
    i + 1,
    i < 4 ? usd(budget[i] ?? null) : 'sin tope',
    rangeText(budget, i, 'USD'),
    null,
    i + 1,
    i < 4 ? (duration[i] ?? null) : 'sin tope',
    rangeText(duration, i, 'meses'),
  ];
  return [
    [PARAMS_HEADERS.title],
    [PARAMS_HEADERS.subtitle],
    [],
    [null, bands[0], null, null, null, bands[1]],
    [null, ...PARAMS_HEADERS.budget, null, ...PARAMS_HEADERS.duration],
    ...[0, 1, 2, 3, 4].map(score),
    [],
    [null, bands[2]],
    [null, PARAMS_HEADERS.weights[0], null, PARAMS_HEADERS.weights[1]],
    ...WEIGHTED_FACTORS.map((factor): Cell[] => [
      null,
      FACTOR_LABELS[factor],
      null,
      percent(params.weights[factor]),
    ]),
    [],
    [null, PARAMS_HEADERS.source, null, paramsSource],
  ];
}
