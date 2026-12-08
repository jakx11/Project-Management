import { z, type ZodType } from 'zod';
import { BENEFIT_TYPES } from '../domain/benefits';
import { ANCHORS, MANUAL_FACTORS, PHASES, WEIGHTED_FACTORS, type TeamParams } from '../domain/types';
import type { Project, SectionRows } from '../model';
import { PROJECT_ID_PATTERN } from './ids';

// Copia publicada, formato v1 (plan §3.3). `data` es la fuente para recuperar (CA-18); `computed` es
// informativo para lectores como el futuro Portafolio y nunca se lee de vuelta como verdad.

export const COPY_MODULE = 'pmo-proyecto';
export const COPY_SCHEMA_VERSION = 1;

const text = z.string().nullable();
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .nullable();
const amount = z.number().finite().nullable();
const rating = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.null()]);
const ratings = <K extends string>(keys: readonly K[]) =>
  z.strictObject(Object.fromEntries(keys.map((k) => [k, rating])) as Record<K, typeof rating>);

const generalSchema = z.strictObject({
  name: z.string().min(1),
  businessOwner: text,
  itBusinessPartner: text,
  projectManager: text,
  sponsor: text,
  location: text,
  phase: z.enum(PHASES).nullable(),
  status: z.enum(['Activo', 'En pausa', 'Cerrado']).nullable(),
  startDate: isoDate,
  plannedEndDate: isoDate,
  approvedBudgetUsd: amount,
  executedBudgetUsd: amount,
  scheduleProgressPct: amount,
  pendingDecision: text,
  statusComment: text,
  projectType: text,
});

const controlPointSchema = z.strictObject({
  n: z.union([1, 2, 3, 4, 5, 6, 7].map((n) => z.literal(n)) as [z.ZodLiteral<1>, ...z.ZodLiteral<2>[]]),
  plannedDate: isoDate,
  actualDate: isoDate,
  decision: z.enum(['Pendiente', 'Aprobar', 'Aprobar con condiciones', 'En espera', 'No aprobar']),
  approver: text,
  cyberOtConformity: z.enum(['No aplica', 'Pendiente', 'Conforme', 'Con observaciones', 'Veto']),
  notes: text,
});

/** Esquema de forma de cada sección: lo usan la copia v1 y la validación del servicio (T018). */
export const SECTION_SCHEMAS = {
  general: generalSchema,
  classification: z.strictObject({
    factors: ratings(MANUAL_FACTORS),
    // Seis casillas (sí/no) o `null` = sin evaluar. Cualquier otra longitud o valor se rechaza.
    techChecklist: z
      .tuple([z.boolean(), z.boolean(), z.boolean(), z.boolean(), z.boolean(), z.boolean()])
      .nullable(),
    techForced: z.boolean(),
    anchors: ratings(ANCHORS),
  }),
  controlPoints: z
    .array(controlPointSchema)
    .max(7)
    .refine((points) => new Set(points.map((p) => p.n)).size === points.length, 'Punto de Control repetido'),
  milestones: z.array(
    z.strictObject({
      milestoneId: text,
      name: z.string(),
      owner: text,
      date: isoDate,
      acceptanceCriteria: text,
      status: z.enum(['Saludable', 'Atención', 'En riesgo', 'Crítico', 'Completado']).nullable(),
    }),
  ),
  raid: z.array(
    z.strictObject({
      itemId: text,
      type: z.enum(['Riesgo', 'Incidencia', 'Dependencia', 'Supuesto']),
      description: text,
      probability: rating,
      impact: rating,
      affectedAnchor: z.enum(ANCHORS).nullable(),
      owner: text,
      mitigation: text,
      triggerEvent: text,
      contingency: text,
      reviewDate: isoDate,
      status: z.enum(['Abierto', 'En mitigación', 'Cerrado', 'Materializado']).nullable(),
    }),
  ),
  tests: z.array(
    z.strictObject({
      testId: text,
      name: z.string(),
      result: z.enum(['Pasa', 'No pasa', 'Pendiente']).nullable(),
      severity: z.enum(['Crítica', 'Alta', 'Media', 'Baja', 'N-A']).nullable(),
      comment: text,
    }),
  ),
  benefits: z.array(
    z.strictObject({
      name: z.string(),
      type: z.enum(BENEFIT_TYPES).nullable(),
      kpi: text,
      baseline: amount,
      target: amount,
      measurementDate: isoDate,
      actual: amount,
      status: text,
    }),
  ),
} as const;

const dataSchema: z.ZodType<SectionRows> = z.strictObject(
  SECTION_SCHEMAS,
) as unknown as z.ZodType<SectionRows>;

/**
 * Copias publicadas antes de la lista de verificación no traen `techChecklist` ni `techForced`. Se leen como
 * migró la base: con valor manual → «forzado» (el mismo nivel de siempre); sin valor → automático, sin evaluar.
 */
const withLegacyTechFields = (raw: unknown): unknown => {
  if (typeof raw !== 'object' || raw === null || !('classification' in raw)) return raw;
  const { classification } = raw as { classification: unknown };
  if (typeof classification !== 'object' || classification === null) return raw;
  const c = classification as {
    factors?: { techComplexity?: unknown };
    techChecklist?: unknown;
    techForced?: unknown;
  };
  if ('techChecklist' in c || 'techForced' in c) return raw;
  const manual = c.factors?.techComplexity;
  return {
    ...raw,
    classification: { ...c, techChecklist: null, techForced: manual !== null && manual !== undefined },
  };
};

const limits = z.tuple([z.number(), z.number(), z.number(), z.number()]);
const paramsUsedSchema = z.strictObject({
  weights: z.strictObject(
    Object.fromEntries(WEIGHTED_FACTORS.map((f) => [f, z.number().finite()])) as Record<
      (typeof WEIGHTED_FACTORS)[number],
      z.ZodNumber
    >,
  ),
  budgetRanges: limits,
  durationRanges: limits,
});

const computedSchema = z.strictObject({
  level: z.string().nullable(),
  weightedScore: z.number().nullable(),
  health: z.string().nullable(),
  nextControlPoint: z.string().nullable(),
});

export const publishedCopyV1Schema = z.strictObject({
  meta: z.strictObject({
    module: z.literal(COPY_MODULE),
    schemaVersion: z.literal(COPY_SCHEMA_VERSION),
    projectId: z.string().regex(PROJECT_ID_PATTERN),
    author: z.string().min(1),
    publishedAt: z.iso.datetime(),
    appVersion: z.string().min(1),
  }),
  paramsUsed: paramsUsedSchema,
  computed: computedSchema,
  data: z.preprocess(withLegacyTechFields, dataSchema) as unknown as typeof dataSchema,
});

export type PublishedCopyV1 = z.infer<typeof publishedCopyV1Schema>;
/** La copia tal como la usan los lectores, sea cual sea su versión (hoy solo la v1). */
export type PublishedCopy = PublishedCopyV1;

/**
 * Tabla única de versiones de la copia que la app lee (T305): publicador, recuperación, cargador del Tablero y
 * `problemsOf` la usan, así una versión nueva entra en un solo sitio (T326 la amplía a `{1, 2}`). Los IDs ocupados
 * (`ids.ts`) leen solo la identidad y tienen su propia tabla.
 */
export const COPY_SCHEMAS: Readonly<Record<number, ZodType<PublishedCopy>>> = { 1: publishedCopyV1Schema };
export type CopyComputed = z.infer<typeof computedSchema>;

export interface CopyContext {
  computed: CopyComputed;
  paramsUsed: TeamParams;
  author: string;
  publishedAt: string;
  appVersion: string;
}

/** Arma la copia v1 de un proyecto. Solo los datos capturados van en `data`. */
export function buildPublishedCopy(project: Project, context: CopyContext): PublishedCopyV1 {
  return {
    meta: {
      module: COPY_MODULE,
      schemaVersion: COPY_SCHEMA_VERSION,
      projectId: project.id,
      author: context.author,
      publishedAt: context.publishedAt,
      appVersion: context.appVersion,
    },
    paramsUsed: {
      weights: { ...context.paramsUsed.weights },
      budgetRanges: [...context.paramsUsed.budgetRanges],
      durationRanges: [...context.paramsUsed.durationRanges],
    },
    computed: context.computed,
    data: {
      general: project.general,
      classification: project.classification,
      controlPoints: project.controlPoints,
      milestones: project.milestones,
      raid: project.raid,
      tests: project.tests,
      benefits: project.benefits,
    },
  };
}
