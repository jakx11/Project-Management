import { z, type ZodType } from 'zod';
import type { PlantDocument, PlantPort } from '../../../shared/plant/types';
import { BENEFIT_TYPES } from '../domain/benefits';
import { ANCHORS, MANUAL_FACTORS, PHASES, WEIGHTED_FACTORS, type TeamParams } from '../domain/types';
import type { GeneralData, Project, SectionRows } from '../model';
import type { VigenteSource } from '../schedule/vigentes';
import { taskKey } from '../schedule/compute';
import { emptySchedule, type ProgressRecord } from '../schedule/types';
import { MAX_KEY_DATES, MAX_TASKS, scheduleIssues } from '../schedule/validate';
import { transferSchema } from '../transfer/schema';
import type { TransferData } from '../transfer/types';
import { transferIssues } from '../transfer/validate';
import { parseCopyText } from '../../../shared/team-folder/read';
import { PROJECT_ID_PATTERN } from './ids';

// Copia publicada (plan §3.3 y pmo-cronograma §4.2). `data` es la fuente para recuperar (CA-18); `computed` es
// informativo para lectores como el Portafolio y nunca se lee de vuelta como verdad. La v1 trae siete secciones; la
// v2 agrega el cronograma; la v3 (pmo-transferencia-cierre) suma la transferencia y cierre; la v4 (plantas-levantamiento)
// el Levantamiento de una planta. La app escribe la v2 para un proyecto sin transferencia (byte a byte como antes), la
// v3 para uno con ella y la v4 solo para una planta, y lee las cuatro.

export const COPY_MODULE = 'pmo-proyecto';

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
  // Agregados en la 1.2 (modo sin cronograma): opcionales con defecto, así se siguen leyendo las copias anteriores.
  scheduleMode: z.enum(['con', 'sin']).default('con'),
  actualStartDate: isoDate.default(null),
  actualEndDate: isoDate.default(null),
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
      // Agregadas en la 2.4: con defecto, así se siguen leyendo las copias 1 a 4.
      scheduledDate: isoDate.default(null),
      executedDate: isoDate.default(null),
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
export type CopyData = Omit<SectionRows, 'transfer' | 'plant'>;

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
  progressSource: z.enum(['cronograma', 'referencia', 'fechas']).nullable(),
  milestonesSource: z.enum(['cronograma', 'referencia']),
});

/** Lo informativo de la copia v3: lo de la v2 y el resumen de la transferencia (T419). */
const computedV3Schema = computedSchema.extend({
  transfer: z
    .strictObject({
      started: z.boolean(),
      packagePct: z.number().finite(),
      criticalPending: z.number().finite(),
      openHigh: z.number().finite(),
      contractsDueSoon: z.number().finite(),
      contractsExpired: z.number().finite(),
      verdictTransfer: z.string(),
      verdictFinal: z.string(),
    })
    .optional(),
});

/**
 * Los datos de la v3: las secciones de la v2 y `transfer` **opaco** (nulo u objeto). Su contenido no se valida aquí:
 * una transferencia ilegible no debe volver ilegible el proyecto entero (CT-25). Se lee en un segundo paso
 * (`resolveCopyTransfer`). Todo lo demás sigue siendo estricto.
 */
const dataV3Schema = z
  .strictObject({
    ...SECTION_SCHEMAS,
    transfer: z.union([z.null(), z.record(z.string(), z.unknown())]),
  })
  .superRefine((data, ctx) => copyScheduleLimits(data.schedule as CopyData['schedule'], ctx));

/** Lo informativo de la copia v4: lo de la v3, con el origen «levantamiento» y el resumen de la planta. */
const computedV4Schema = computedV3Schema.extend({
  progressSource: z.enum(['cronograma', 'referencia', 'fechas', 'levantamiento']).nullable(),
  plant: z.record(z.string(), z.unknown()).optional(),
});

/**
 * Los datos de la v4: los de la v3 (con `transfer` opcional) y `plant`, **opaco** como ella: su forma la pone el
 * módulo de plantas en un segundo paso (`resolveCopyPlant`).
 */
const dataV4Schema = z
  .strictObject({
    ...SECTION_SCHEMAS,
    transfer: z.union([z.null(), z.record(z.string(), z.unknown())]).optional(),
    plant: z.record(z.string(), z.unknown()),
  })
  .superRefine((data, ctx) => copyScheduleLimits(data.schedule as CopyData['schedule'], ctx));

const metaOf = <V extends 1 | 2 | 3 | 4 | 5 | 6>(version: V) =>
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
  meta: metaOf(2),
  paramsUsed: paramsUsedSchema,
  computed: computedSchema,
  data: z.preprocess(withLegacyTechFields, dataSchema) as unknown as typeof dataSchema,
});
export type PublishedCopyV2 = z.infer<typeof publishedCopyV2Schema>;

export const publishedCopyV3Schema = z.strictObject({
  meta: metaOf(3),
  paramsUsed: paramsUsedSchema,
  computed: computedV3Schema,
  data: dataV3Schema,
});

export const publishedCopyV4Schema = z.strictObject({
  meta: metaOf(4),
  paramsUsed: paramsUsedSchema,
  computed: computedV4Schema,
  data: dataV4Schema,
});

/** La v5 (fechas de pruebas): la forma de la v4 con `transfer` y `plant` opcionales. */
const dataV5Schema = z
  .strictObject({
    ...SECTION_SCHEMAS,
    transfer: z.union([z.null(), z.record(z.string(), z.unknown())]).optional(),
    plant: z.record(z.string(), z.unknown()).optional(),
  })
  .superRefine((data, ctx) => copyScheduleLimits(data.schedule as CopyData['schedule'], ctx));

export const publishedCopyV5Schema = z.strictObject({
  meta: metaOf(5),
  paramsUsed: paramsUsedSchema,
  computed: computedV4Schema,
  data: dataV5Schema,
});

/** Tope del historial: más de diez años de guardados diarios. */
export const MAX_HISTORY = 4000;
const historySchema = z
  .array(
    z.strictObject({
      day: z.iso.date(),
      plannedPct: z.number().min(0).max(100).nullable(),
      actualPct: z.number().min(0).max(100),
    }),
  )
  .max(MAX_HISTORY);

/** La v6 (historial del avance): la v5 con `history`. */
const dataV6Schema = z
  .strictObject({
    ...SECTION_SCHEMAS,
    transfer: z.union([z.null(), z.record(z.string(), z.unknown())]).optional(),
    plant: z.record(z.string(), z.unknown()).optional(),
    history: historySchema,
  })
  .superRefine((data, ctx) => copyScheduleLimits(data.schedule as CopyData['schedule'], ctx));

export const publishedCopyV6Schema = z.strictObject({
  meta: metaOf(6),
  paramsUsed: paramsUsedSchema,
  computed: computedV4Schema,
  data: dataV6Schema,
});

/** La copia v6 tal como la escribe la app: un proyecto o planta con historial. */
export interface PublishedCopyV6 {
  meta: Omit<PublishedCopyV2['meta'], 'schemaVersion'> & { schemaVersion: 6 };
  paramsUsed: PublishedCopyV2['paramsUsed'];
  computed: CopyComputed;
  data: CopyData & { transfer: TransferData | null; plant?: PlantDocument; history: ProgressRecord[] };
}

/** La copia v5 tal como la escribe la app: un proyecto, o una planta, con alguna prueba fechada. */
export interface PublishedCopyV5 {
  meta: Omit<PublishedCopyV2['meta'], 'schemaVersion'> & { schemaVersion: 5 };
  paramsUsed: PublishedCopyV2['paramsUsed'];
  computed: CopyComputed;
  data: CopyData & { transfer: TransferData | null; plant?: PlantDocument };
}

/** La copia v4 tal como la escribe la app: una planta, con o sin transferencia. */
export interface PublishedCopyV4 {
  meta: Omit<PublishedCopyV2['meta'], 'schemaVersion'> & { schemaVersion: 4 };
  paramsUsed: PublishedCopyV2['paramsUsed'];
  computed: CopyComputed;
  data: CopyData & { transfer: TransferData | null; plant: PlantDocument };
}

/** La copia v3 tal como la escribe la app: `data.transfer` es el documento (o `null`). */
export interface PublishedCopyV3 {
  meta: Omit<PublishedCopyV2['meta'], 'schemaVersion'> & { schemaVersion: 3 };
  paramsUsed: PublishedCopyV2['paramsUsed'];
  computed: CopyComputed;
  data: CopyData & { transfer: TransferData | null };
}
/** Lo que la app escribe: la v2 (proyecto sin transferencia), la v3 (con ella) o la v4 (una planta). */
export type PublishedCopyFile =
  PublishedCopyV2 | PublishedCopyV3 | PublishedCopyV4 | PublishedCopyV5 | PublishedCopyV6;

const hasTestDates = (project: Project): boolean =>
  project.tests.some((t) => t.scheduledDate !== null || t.executedDate !== null);

/** La versión que se publica: la 6 con historial; si no, la 5 con alguna prueba fechada; si no, la 4 para una planta, la 3 con transferencia y
 * la v2 de siempre. */
export const versionFor = (project: Project): 2 | 3 | 4 | 5 | 6 => {
  if ((project.history?.length ?? 0) > 0) return 6;
  if (hasTestDates(project)) return 5;
  if (project.plant !== null) return 4;
  return project.transfer === null ? 2 : 3;
};

/**
 * La copia tal como la usan los lectores, sea cual sea su versión: la forma de la v2 (con cronograma) y, de la v3, la
 * transferencia ya leída. Una v1 se lee con el cronograma vacío y su `meta.schemaVersion` sigue diciendo 1 (qué había
 * en el archivo). `transfer` es `null` sin transferencia **o** con una ilegible; en ese caso `transferIssue` trae el
 * motivo en español y el proyecto se lee igual.
 */
export type PublishedCopy = Omit<PublishedCopyV2, 'meta' | 'computed'> & {
  meta: Omit<PublishedCopyV2['meta'], 'schemaVersion'> & { schemaVersion: 1 | 2 | 3 | 4 | 5 | 6 };
  computed: CopyComputed;
  transfer: TransferData | null;
  transferIssue: string | null;
  /** El Levantamiento ya leído; `null` si no es planta o si es ilegible (motivo en `plantIssue`). */
  plant: PlantDocument | null;
  plantIssue: string | null;
  /** Solo en la v6. */
  history?: ProgressRecord[];
};

/** Una v1 con la forma de la v2: cronograma vacío, y los hitos y el % que traía quedan como referencia (CR-47). */
export function upgradeV1(copy: PublishedCopyV1): PublishedCopy {
  const reference = copy.data.general.scheduleProgressPct;
  return {
    ...copy,
    data: { ...copy.data, schedule: emptySchedule() },
    transfer: null,
    transferIssue: null,
    plant: null,
    plantIssue: null,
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
/** Segundo paso de la lectura de una v3: la transferencia, con su esquema y las reglas de `transferIssues` (T409). */
export function resolveCopyTransfer(raw: unknown): { transfer: TransferData | null; issue: string | null } {
  if (raw === null || raw === undefined) return { transfer: null, issue: null };
  const parsed = transferSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue === undefined ? '' : issue.path.map(String).join('.');
    const why =
      issue?.code === 'custom'
        ? issue.message
        : issue?.code === 'unrecognized_keys'
          ? `tiene campos desconocidos (${issue.keys.slice(0, 5).join(', ').slice(0, 200)}).`
          : `el campo «${field === '' ? 'raíz' : field}» no es válido.`;
    return {
      transfer: null,
      issue: `La transferencia de esta copia no se puede leer: ${why} El resto del proyecto sí se lee.`,
    };
  }
  const [first] = transferIssues(parsed.data);
  if (first !== undefined)
    return {
      transfer: null,
      issue: `La transferencia de esta copia no cumple las reglas: ${first.message} El resto del proyecto sí se lee.`,
    };
  return { transfer: parsed.data, issue: null };
}

const readyV2 = (copy: PublishedCopyV2): PublishedCopy => ({
  ...copy,
  transfer: null,
  transferIssue: null,
  plant: null,
  plantIssue: null,
});

/** Segundo paso de la lectura de una v4: el Levantamiento, con la forma y las reglas de su módulo. */
export function resolveCopyPlant(
  raw: unknown,
  port: PlantPort | undefined,
): { plant: PlantDocument | null; issue: string | null } {
  const parsed = port?.parse(raw);
  if (parsed?.ok === true) return { plant: parsed.value, issue: null };
  const why = parsed?.issues[0]?.message ?? 'el módulo de Plantas Nuevas no está disponible.';
  return {
    plant: null,
    issue: `El Levantamiento de esta copia no se puede leer: ${why} El resto del proyecto sí se lee.`,
  };
}

/**
 * Tabla única de versiones de la copia que la app lee (T305, T420): publicador, recuperación, cargador del Tablero y
 * `problemsOf` la usan, así una versión nueva entra en un solo sitio. Los IDs ocupados (`ids.ts`) leen solo la
 * identidad y tienen su propia tabla. La v3 y la v4 se leen en dos pasos: las secciones (estrictas) y después la transferencia
 * (`resolveCopyTransfer`), que si es ilegible deja `transfer: null` y su motivo en `transferIssue`.
 */
export function createCopySchemas(
  /** Sin puerto, el Levantamiento de una v4 no se lee (sirve para quien solo necesita identificar la copia). */
  plantPort?: PlantPort,
): Readonly<Record<number, ZodType<PublishedCopy>>> {
  /** Las v4 y v5 se leen igual: transferencia y Levantamiento en un segundo paso. */
  const withPlant = (copy: z.infer<typeof publishedCopyV5Schema>): PublishedCopy => {
    const { transfer: rawTransfer, plant: rawPlant, ...data } = copy.data;
    const { transfer, issue } = resolveCopyTransfer(rawTransfer);
    const resolved =
      rawPlant === undefined ? { plant: null, issue: null } : resolveCopyPlant(rawPlant, plantPort);
    return {
      ...copy,
      data: data as unknown as CopyData,
      computed: copy.computed as CopyComputed,
      transfer,
      transferIssue: issue,
      plant: resolved.plant,
      plantIssue: resolved.issue,
    };
  };
  const withHistory = (copy: z.infer<typeof publishedCopyV6Schema>): PublishedCopy => {
    const { history, ...data } = copy.data;
    return { ...withPlant({ ...copy, data } as unknown as z.infer<typeof publishedCopyV5Schema>), history };
  };
  return {
    1: publishedCopyV1Schema.transform(upgradeV1) as unknown as ZodType<PublishedCopy>,
    2: publishedCopyV2Schema.transform(readyV2) as unknown as ZodType<PublishedCopy>,
    3: publishedCopyV3Schema.transform((copy): PublishedCopy => {
      const { transfer: raw, ...data } = copy.data;
      const { transfer, issue } = resolveCopyTransfer(raw);
      return {
        ...copy,
        data: data as unknown as CopyData,
        computed: copy.computed as CopyComputed,
        transfer,
        transferIssue: issue,
        plant: null,
        plantIssue: null,
      };
    }) as unknown as ZodType<PublishedCopy>,
    4: publishedCopyV4Schema.transform((copy) =>
      withPlant(copy as unknown as z.infer<typeof publishedCopyV5Schema>),
    ) as unknown as ZodType<PublishedCopy>,
    5: publishedCopyV5Schema.transform(withPlant) as unknown as ZodType<PublishedCopy>,
    6: publishedCopyV6Schema.transform(withHistory) as unknown as ZodType<PublishedCopy>,
  };
}

export const COPY_SCHEMAS = createCopySchemas();

/** Lee una copia ya convertida en JSON, de cualquier versión: `{ copy, transferIssue }` o el motivo en español. */
export function readCopy(
  raw: unknown,
  plantPort?: PlantPort,
): { ok: true; copy: PublishedCopy; transferIssue: string | null } | { ok: false; reason: string } {
  const projectId =
    typeof raw === 'object' &&
    raw !== null &&
    'meta' in raw &&
    typeof raw.meta === 'object' &&
    raw.meta !== null
      ? (raw.meta as { projectId?: unknown }).projectId
      : undefined;
  const read = parseCopyText(
    JSON.stringify(raw) ?? 'null',
    `${typeof projectId === 'string' ? projectId : ''}.json`,
    {
      module: COPY_MODULE,
      schemas: createCopySchemas(plantPort),
    },
  );
  return 'copy' in read
    ? { ok: true, copy: read.copy, transferIssue: read.copy.transferIssue }
    : { ok: false, reason: read.reason };
}
/** Resumen informativo de la transferencia en la copia v3 (plan pmo-transferencia-cierre T419); nunca se lee de vuelta. */
export interface CopyTransferComputed {
  started: boolean;
  packagePct: number;
  criticalPending: number;
  openHigh: number;
  contractsDueSoon: number;
  contractsExpired: number;
  verdictTransfer: string;
  verdictFinal: string;
}
export type CopyComputed = Omit<z.infer<typeof computedSchema>, 'progressSource'> & {
  progressSource: VigenteSource | null;
  transfer?: CopyTransferComputed;
  plant?: Record<string, unknown>;
};

export interface CopyContext {
  computed: CopyComputed;
  paramsUsed: TeamParams;
  author: string;
  publishedAt: string;
  appVersion: string;
}

/**
 * Los campos del modo sin cronograma solo viajan cuando dicen algo distinto del defecto: la copia de un proyecto «con»
 * cronograma y sin fechas reales (todo proyecto anterior a la 1.2) queda byte a byte como antes y la leen también las
 * versiones anteriores de la app. Al leer, los ausentes valen el defecto, así que no se pierde nada.
 */
function copyGeneral(general: GeneralData): CopyData['general'] {
  const { scheduleMode, actualStartDate, actualEndDate, ...rest } = general;
  return {
    ...rest,
    ...(scheduleMode === 'con' ? {} : { scheduleMode }),
    ...(actualStartDate === null ? {} : { actualStartDate }),
    ...(actualEndDate === null ? {} : { actualEndDate }),
  } as CopyData['general'];
}

/** Las fechas solo viajan cuando dicen algo: sin ellas la copia queda como antes y la leen las versiones 2.3. */
function copyTests(tests: Project['tests']): CopyData['tests'] {
  return tests.map(({ scheduledDate, executedDate, ...rest }) => ({
    ...rest,
    ...(scheduledDate === null ? {} : { scheduledDate }),
    ...(executedDate === null ? {} : { executedDate }),
  })) as CopyData['tests'];
}

/** Arma la copia de un proyecto, en la versión de `versionFor`. Solo lo capturado va en `data`. */
export function buildPublishedCopy(project: Project, context: CopyContext): PublishedCopyFile {
  // El orden de las claves es el de siempre: la copia v2 de un proyecto sin transferencia queda byte a byte igual.
  const meta = (schemaVersion: 2 | 3 | 4 | 5 | 6) => ({
    module: COPY_MODULE as typeof COPY_MODULE,
    schemaVersion,
    projectId: project.id,
    author: context.author,
    publishedAt: context.publishedAt,
    appVersion: context.appVersion,
  });
  const paramsUsed = {
    weights: { ...context.paramsUsed.weights },
    budgetRanges: [...context.paramsUsed.budgetRanges] as [number, number, number, number],
    durationRanges: [...context.paramsUsed.durationRanges] as [number, number, number, number],
  };
  const data: CopyData = {
    general: copyGeneral(project.general),
    classification: project.classification,
    controlPoints: project.controlPoints,
    milestones: project.milestones,
    raid: project.raid,
    tests: copyTests(project.tests),
    benefits: project.benefits,
    schedule: project.schedule,
  };
  if (versionFor(project) === 6)
    return {
      meta: { ...meta(6), schemaVersion: 6 as const },
      paramsUsed,
      computed: context.computed,
      data: {
        ...data,
        transfer: project.transfer,
        ...(project.plant === null ? {} : { plant: project.plant }),
        history: (project.history ?? []).slice(-MAX_HISTORY),
      },
    };
  if (versionFor(project) === 5)
    return {
      meta: { ...meta(5), schemaVersion: 5 as const },
      paramsUsed,
      computed: context.computed,
      data: {
        ...data,
        transfer: project.transfer,
        ...(project.plant === null ? {} : { plant: project.plant }),
      },
    };
  if (project.plant !== null)
    return {
      meta: { ...meta(4), schemaVersion: 4 as const },
      paramsUsed,
      computed: context.computed,
      data: { ...data, transfer: project.transfer, plant: project.plant },
    };
  if (versionFor(project) === 3)
    return {
      meta: { ...meta(3), schemaVersion: 3 as const },
      paramsUsed,
      computed: context.computed,
      data: { ...data, transfer: project.transfer },
    };
  return {
    meta: { ...meta(2), schemaVersion: 2 as const },
    paramsUsed,
    computed: context.computed as PublishedCopyV2['computed'],
    data,
  };
}
