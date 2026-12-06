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
import {
  META_HEADERS,
  META_SCHEMA_VERSION,
  META_SHEET,
  META_TYPE,
  PARAMS_HEADERS,
  PARAMS_SHEET,
  SHEET_HEADERS,
  type DataSheet,
} from './format';

// Contenido de cada hoja, sin E/S: lo calculado sale del dominio con los parámetros con que se calculó el
// proyecto. `xlsx.ts` solo lo escribe.

/** Una celda: vacía, texto, número entero, o un valor con su formato de Excel. */
export type Cell =
  null | string | number | { date: string } | { usd: number } | { fraction: number } | { decimal2: number };

export interface SheetContent {
  name: string;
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
}

const date = (iso: string | null): Cell => (iso === null ? null : { date: iso });
const usd = (n: number | null): Cell => (n === null ? null : { usd: n });
const percent = (pct: number | null): Cell => (pct === null ? null : { fraction: pct / 100 });

const UNCLASSIFIED = 'Sin clasificar';

export function buildSheets(project: Project, context: ExportContext): SheetContent[] {
  const { general: g, classification: c } = project;
  const ident: Cell[] = [project.id, g.name];
  const params = project.paramsSnapshot ?? context.currentParams;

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
        percent(g.scheduleProgressPct),
        next === null ? null : next.kind === 'next' ? next.name : ALL_APPROVED_MESSAGE,
        next?.kind === 'next' ? date(next.plannedDate) : null,
        g.pendingDecision,
        g.statusComment,
        g.projectType,
        level ?? UNCLASSIFIED,
        g.sponsor,
        g.location,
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

    Hitos: project.milestones.map((m) => [
      ...ident,
      m.milestoneId,
      m.name,
      m.owner,
      date(m.date),
      m.acceptanceCriteria,
      m.status,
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

    Pruebas: project.tests.map((t) => [...ident, t.testId, t.name, t.result, t.severity, t.comment]),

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

  const dataSheets = (Object.keys(SHEET_HEADERS) as DataSheet[]).map((name) => ({
    name,
    rows: [[...SHEET_HEADERS[name]], ...data[name]],
    hidden: false,
  }));

  return [
    ...dataSheets,
    { name: PARAMS_SHEET, rows: paramsRows(params, sourceOf(project, context)), hidden: false },
    {
      name: META_SHEET,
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

/** Hoja Parámetros (CA-33): rangos en las filas 1-6, fila 7 vacía, pesos en 8-18, origen en la fila 20. */
function paramsRows(params: TeamParams, paramsSource: ParamsSource): Cell[][] {
  const { budgetRanges: budget, durationRanges: duration } = params;
  return [
    [...PARAMS_HEADERS.ranges],
    ...budget.map((limit, i): Cell[] => [i + 1, usd(limit), duration[i] ?? null]),
    [5, `más de ${plain(budget[3])}`, `más de ${plain(duration[3])}`],
    [],
    [...PARAMS_HEADERS.weights],
    ...WEIGHTED_FACTORS.map((factor): Cell[] => [FACTOR_LABELS[factor], percent(params.weights[factor])]),
    [],
    [PARAMS_HEADERS.source, paramsSource],
  ];
}
