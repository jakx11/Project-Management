import { z, type ZodType } from 'zod';
import { BENEFIT_TYPES } from '../domain/benefits';
import { ANCHORS, MANUAL_FACTORS, PHASES, WEIGHTED_FACTORS, type TeamParams } from '../domain/types';
import type { Project, SectionRows } from '../model';
import { taskKey } from '../schedule/compute';
import { emptySchedule } from '../schedule/types';
import { MAX_KEY_DATES, MAX_TASKS, scheduleIssues } from '../schedule/validate';
import { PROJECT_ID_PATTERN } from './ids';

// Copia publicada (plan §3.3 y pmo-cronograma §4.2). `data` es la fuente para recuperar (CA-18); `computed` es
// informativo para lectores como el Portafolio y nunca se lee de vuelta como verdad. La v1 trae siete secciones; la
// v2 agrega el cronograma. La app escribe la v2 y lee las dos (una v1 se lee con el cronograma vacío).

export const COPY_MODULE = 'pmo-proyecto';
export const COPY_SCHEMA_VERSION = 2;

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

/** Esquema de forma de las siete secciones de siempre (la copia v1 y el libro de portafolio). */
const BOOK_SECTION_SCHEMAS = {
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

const phaseNumber = z.union(
  [1, 2, 3, 4, 5, 6, 7].map((n) => z.literal(n)) as [z.ZodLiteral<1>, ...z.ZodLiteral<2>[]],
);

/**
 * Forma del cronograma (T322). Solo la forma: los topes, los IDs repetidos, las fechas que existen y el resto de las
 * reglas las dice `scheduleIssues` (`schedule/validate.ts`) con su mensaje en español, al guardar; la copia v2 repite
 * los topes y los IDs únicos (`copyScheduleLimits`).
 */
const scheduleSchema = z.strictObject({
  cutoffDate: isoDate,
  baseline: z.strictObject({ version: text, date: isoDate }).nullable(),
  tasks: z.array(
    z.strictObject({
      id: z.string(),
      phase: phaseNumber,
      activity: z.string(),
      owner: text,
      front: text,
      isMilestone: z.boolean(),
      dependsOn: text,
      durationDays: z.number().finite().nullable(),
      plannedStart: isoDate,
      plannedEnd: isoDate,
      actualStart: isoDate,
      actualEnd: isoDate,
      baselineStart: isoDate,
      baselineEnd: isoDate,
      progressPct: z.number().finite().nullable(),
      notes: text,
      acceptanceCriteria: text,
    }),
  ),
  keyDates: z.array(
    z.strictObject({ name: z.string(), plannedDate: isoDate, actualDate: isoDate, linkedTaskId: text }),
  ),
});

/** Esquema de forma de cada sección: lo usa la validación del servicio (T018, T322) y, por versión, la copia. */
export const SECTION_SCHEMAS = { ...BOOK_SECTION_SCHEMAS, schedule: scheduleSchema } as const;

/** Topes del cronograma (250 tareas, 12 fechas clave) e IDs únicos, con motivo en español (CR-21, CR-28). */
function copyScheduleLimits(schedule: CopyData['schedule'], ctx: z.RefinementCtx): void {
  const add = (message: string, path: (string | number)[]) =>
    ctx.addIssue({ code: 'custom', message, path: ['schedule', ...path] });
  if (schedule.tasks.length > MAX_TASKS)
    add(`El cronograma trae ${String(schedule.tasks.length)} tareas; el máximo es ${String(MAX_TASKS)}.`, [
      'tasks',
    ]);
  if (schedule.keyDates.length > MAX_KEY_DATES)
    add(
      `El cronograma trae ${String(schedule.keyDates.length)} fechas clave; el máximo es ${String(MAX_KEY_DATES)}.`,
      ['keyDates'],
    );
  const seen = new Set<string>();
  schedule.tasks.forEach((t, i) => {
    const key = taskKey(t.id);
    if (key === '') return;
    if (seen.has(key)) add(`El ID de tarea ${t.id.trim()} está repetido.`, ['tasks', i, 'id']);
    seen.add(key);
  });
  // Un archivo de la carpeta compartida no es de fiar: las mismas reglas de valor que al guardar (rangos, fechas que
  // existen, dependencias, topes de texto), para que lo que se lee o se recupera cumpla lo que la base exige.
  for (const issue of scheduleIssues(schedule)) add(issue.message, [issue.path.replace(/^schedule\.?/, '')]);
}

const dataV1Schema: z.ZodType<Omit<CopyData, 'schedule'>> = z.strictObject(
  BOOK_SECTION_SCHEMAS,
) as unknown as z.ZodType<Omit<CopyData, 'schedule'>>;

/** La copia v2 no lleva `transfer`: la v3 de `pmo-transferencia-cierre` lo suma (T420). */
export type CopyData = Omit<SectionRows, 'transfer'>;

const dataSchema: z.ZodType<CopyData> = z
  .strictObject(SECTION_SCHEMAS)
  .superRefine((data, ctx) => copyScheduleLimits(data.schedule, ctx)) as unknown as z.ZodType<CopyData>;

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

const computedV1Schema = z.strictObject({
  level: z.string().nullable(),
  weightedScore: z.number().nullable(),
  health: z.string().nullable(),
  nextControlPoint: z.string().nullable(),
});

/** Informativo (`computed`): de dónde salen el % de avance y los hitos que la copia declara (CR-19, plan §4.2). */
const computedSchema = computedV1Schema.extend({
  scheduleProgressPct: z.number().nullable(),
  progressSource: z.enum(['cronograma', 'referencia']).nullable(),
  milestonesSource: z.enum(['cronograma', 'referencia']),
});

const metaOf = <V extends number>(version: V) =>
  z.strictObject({
    module: z.literal(COPY_MODULE),
    schemaVersion: z.literal(version),
    projectId: z.string().regex(PROJECT_ID_PATTERN),
    author: z.string().min(1),
    publishedAt: z.iso.datetime(),
    appVersion: z.string().min(1),
  });

export const publishedCopyV1Schema = z.strictObject({
  meta: metaOf(1),
  paramsUsed: paramsUsedSchema,
  computed: computedV1Schema,
  data: z.preprocess(withLegacyTechFields, dataV1Schema) as unknown as typeof dataV1Schema,
});
export type PublishedCopyV1 = z.infer<typeof publishedCopyV1Schema>;

export const publishedCopyV2Schema = z.strictObject({
  meta: metaOf(COPY_SCHEMA_VERSION),
  paramsUsed: paramsUsedSchema,
  computed: computedSchema,
  data: z.preprocess(withLegacyTechFields, dataSchema) as unknown as typeof dataSchema,
});
export type PublishedCopyV2 = z.infer<typeof publishedCopyV2Schema>;

/**
 * La copia tal como la usan los lectores, sea cual sea su versión: la forma de la v2 (con cronograma). Una v1 se lee
 * con el cronograma vacío y su `meta.schemaVersion` sigue diciendo 1 (qué había en el archivo).
 */
export type PublishedCopy = Omit<PublishedCopyV2, 'meta'> & {
  meta: Omit<PublishedCopyV2['meta'], 'schemaVersion'> & { schemaVersion: 1 | 2 };
};

/** Una v1 con la forma de la v2: cronograma vacío, y los hitos y el % que traía quedan como referencia (CR-47). */
export function upgradeV1(copy: PublishedCopyV1): PublishedCopy {
  const reference = copy.data.general.scheduleProgressPct;
  return {
    ...copy,
    data: { ...copy.data, schedule: emptySchedule() },
    computed: {
      ...copy.computed,
      scheduleProgressPct: reference,
      progressSource: reference === null ? null : 'referencia',
      milestonesSource: 'referencia',
    },
  };
}

/**
 * Tabla única de versiones de la copia que la app lee (T305): publicador, recuperación, cargador del Tablero y
 * `problemsOf` la usan, así una versión nueva entra en un solo sitio. Los IDs ocupados (`ids.ts`) leen solo la
 * identidad y tienen su propia tabla.
 */
export const COPY_SCHEMAS: Readonly<Record<number, ZodType<PublishedCopy>>> = {
  1: publishedCopyV1Schema.transform(upgradeV1) as unknown as ZodType<PublishedCopy>,
  2: publishedCopyV2Schema as unknown as ZodType<PublishedCopy>,
};
export type CopyComputed = z.infer<typeof computedSchema>;

export interface CopyContext {
  computed: CopyComputed;
  paramsUsed: TeamParams;
  author: string;
  publishedAt: string;
  appVersion: string;
}

/** Arma la copia v2 de un proyecto. Solo los datos capturados van en `data`. */
export function buildPublishedCopy(project: Project, context: CopyContext): PublishedCopyV2 {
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
      schedule: project.schedule,
    },
  };
}
