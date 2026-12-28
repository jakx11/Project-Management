import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import type { PlantDocument, PlantPort } from '../../../shared/plant/types';
import { checklistFromText, checklistToText } from '../domain/tech-checklist';
import { ANCHORS, MANUAL_FACTORS, type Level, type Rating, type TeamParams } from '../domain/types';
import type { ImportWrite } from '../import/types';
import type {
  BenefitRecord,
  ClassificationData,
  ControlPointRecord,
  GeneralData,
  MilestoneRecord,
  Project,
  PublicationStatus,
  RaidRecord,
  Section,
  SectionRows,
  TestRecord,
} from '../model';
import { COPY_SECTIONS, SECTIONS } from '../model';
import type { CopyData } from './published-copy';
import { progressRecord } from '../schedule/history';
import type { IsoDay, KeyDate, PhaseNumber, ProgressRecord, ScheduleData, Task } from '../schedule/types';
import { transferSchema } from '../transfer/schema';
import type { TransferData } from '../transfer/types';

/**
 * El documento de la transferencia guardado en la base no se puede leer (plan pmo-transferencia-cierre T416). Nunca
 * se responde «vacío»: un proyecto con transferencia dañada no puede parecer uno sin transferencia, porque la
 * siguiente vez que se guardara se pisaría sin que nadie lo supiera. `message` va en español y sin texto técnico.
 */
export class TransferUnreadableError extends Error {
  readonly code = 'TransferUnreadable';
  constructor(readonly projectId: string) {
    super(
      `La transferencia de ${projectId} no se puede leer; lo demás no cambió. Recupere el proyecto desde su copia publicada o guarde la transferencia de nuevo.`,
    );
    this.name = 'TransferUnreadableError';
  }
}

/**
 * El Levantamiento guardado no se puede leer. Como la transferencia: nunca se responde «no es planta», porque el
 * siguiente guardado lo pisaría sin que nadie lo supiera.
 */
export class PlantUnreadableError extends Error {
  readonly code = 'PlantUnreadable';
  constructor(readonly projectId: string) {
    super(
      `El Levantamiento de ${projectId} no se puede leer; lo demás no cambió. Recupere el proyecto desde su copia publicada o guarde el Levantamiento de nuevo.`,
    );
    this.name = 'PlantUnreadableError';
  }
}

export type RepoResult<T> =
  { ok: true; value: T } | { ok: false; code: 'InvalidId' | 'DuplicateId' | 'NotFound' };

/** Clave del borrador de una sección: un formulario = una sección de un proyecto. */
export const draftKey = (projectId: string, section: Section): string => `${projectId}:${section}`;

/**
 * Acceso a la base local. Guarda solo lo capturado (plan §2). No valida reglas de negocio: eso lo hace el
 * servicio antes de llamar (T018). Un error inesperado de SQLite (disco, restricción) se lanza después de
 * deshacer la transacción, para que nada quede a medias.
 */
export interface ProjectRepository {
  create(id: string, general: GeneralData, plant?: PlantDocument): RepoResult<Project>;
  /** Carga el proyecto con sus documentos (`null` sin fila). Lanza `TransferUnreadableError` o
   * `PlantUnreadableError` si uno guardado no se puede leer. */
  get(id: string): Project | null;
  /** Como `get`, para todos los proyectos. */
  list(): Project[];
  listIds(): string[];
  /** El proyecto **sin leer** su transferencia (`transfer: null`) y con `plant: null` si su Levantamiento está
   * dañado: para listarlo o sobrescribir un documento dañado. No mostrar esos `null` como «sin documento». */
  getIgnoringTransfer(id: string): Project | null;
  /** ¿Es una planta? Vale aunque su documento no se pueda leer. */
  hasPlant(id: string): boolean;
  /** En **una** transacción: datos generales y cronograma derivados del Levantamiento y, si llega, el documento
   * (entonces se borra su borrador). */
  savePlant(
    id: string,
    rows: { general: GeneralData; schedule: ScheduleData; plant?: PlantDocument },
  ): RepoResult<null>;
  /** Escribe la sección y borra su borrador en **una** transacción (plan, T011). */
  updateSection<S extends Section>(id: string, section: S, rows: SectionRows[S]): RepoResult<Project>;
  /** Anota en el historial el avance del cronograma guardado, en el día `day` (uno por día: el último manda). Sin
   * tareas no anota nada. */
  recordProgress(id: string, day: IsoDay): void;
  saveSnapshot(id: string, paramsSnapshot: TeamParams, lastLevel: Level | null): RepoResult<null>;
  setPublication(id: string, status: PublicationStatus, publishedAt: string | null): RepoResult<null>;
  /** Cambia el ID (solo para resolver un choque, CA-26): cascada a las tablas hijas, mueve los borradores y
   * deja el proyecto «Pendiente de publicar». Quién puede llamarlo lo decide el servicio de IDs (T013). */
  renameId(oldId: string, newId: string): RepoResult<null>;
  /** Borra el proyecto, sus hijos y sus borradores (CA-03). `NotFound` si no existe. */
  remove(id: string): RepoResult<null>;
  /** Recuperación (CA-18): reemplaza por completo el proyecto `id` (si existe, con sus borradores) por los
   * datos de su copia publicada, en una sola transacción. Queda «Publicado» en `publishedAt`. */
  restore(
    id: string,
    data: CopyData & {
      transfer?: TransferData | null;
      plant?: PlantDocument | null;
      /** Historial de la copia; sin él (copias 1 a 5) se conserva el de la app. */
      history?: ProgressRecord[] | undefined;
      /** La copia trae un Levantamiento ilegible: se conserva el de la app o nace vacío. */
      plantUnreadable?: boolean;
    },
    paramsUsed: TeamParams,
    publishedAt: string,
    lastLevel?: string | null,
  ): RepoResult<null>;
  /**
   * Importación (plan pmo-importacion §3.3): escribe el lote en **una** transacción (`BEGIN IMMEDIATE`). `create`
   * inserta el proyecto con sus siete secciones; `complete` reescribe solo las secciones dadas (sin tocar sus
   * borradores); `remove` borra el proyecto, sus hijos y sus borradores. Sube `updated_at` y no cambia la
   * publicación (la fija `refresh`). Cualquier fallo deshace el lote entero y lanza `ImportWriteError` con el
   * índice del elemento que falló.
   */
  writeImport(writes: readonly ImportBatchItem[]): void;
  saveDraft(formKey: string, fieldValues: Record<string, unknown>): void;
  getDraft(formKey: string): Record<string, unknown> | null;
  discardDraft(formKey: string): void;
  getPreference(key: string): string | null;
  setPreference(key: string, value: string): void;
}

/** Un elemento del lote de `writeImport`: lo que compone la importación, o quitar un proyecto (deshacer). */
export type ImportBatchItem = ImportWrite | { kind: 'remove'; id: string };

/** Fallo de `writeImport`: el lote ya se deshizo entero; `index` es el elemento que falló. */
export class ImportWriteError extends Error {
  constructor(
    readonly index: number,
    cause: unknown,
  ) {
    super(`Falló el elemento ${String(index)} del lote de importación.`, { cause });
    this.name = 'ImportWriteError';
  }
}

type Row = Record<string, SQLInputValue>;

// Campo del modelo ↔ columna de la tabla, en el mismo orden.
const GENERAL_COLUMNS: readonly [keyof GeneralData, string][] = [
  ['name', 'name'],
  ['businessOwner', 'business_owner'],
  ['itBusinessPartner', 'it_business_partner'],
  ['projectManager', 'project_manager'],
  ['sponsor', 'sponsor'],
  ['location', 'location'],
  ['phase', 'phase'],
  ['status', 'status'],
  ['startDate', 'start_date'],
  ['plannedEndDate', 'planned_end_date'],
  ['approvedBudgetUsd', 'approved_budget_usd'],
  ['executedBudgetUsd', 'executed_budget_usd'],
  ['scheduleProgressPct', 'schedule_progress_pct'],
  ['pendingDecision', 'pending_decision'],
  ['statusComment', 'status_comment'],
  ['projectType', 'project_type'],
  ['scheduleMode', 'schedule_mode'],
  ['actualStartDate', 'actual_start_date'],
  ['actualEndDate', 'actual_end_date'],
];

const FACTOR_COLUMNS: Record<(typeof MANUAL_FACTORS)[number], string> = {
  businessImpact: 'business_impact',
  techComplexity: 'tech_complexity',
  implementationComplexity: 'implementation_complexity',
  dependencies: 'dependencies',
  operationalCriticality: 'operational_criticality',
  areasInvolved: 'areas_involved',
  vendorCount: 'vendor_count',
  residualRisk: 'residual_risk',
};

interface ListTable<R> {
  table: string;
  columns: readonly [keyof R, string][];
}

const MILESTONES: ListTable<MilestoneRecord> = {
  table: 'milestone',
  columns: [
    ['milestoneId', 'milestone_id'],
    ['name', 'name'],
    ['owner', 'owner'],
    ['date', 'date'],
    ['acceptanceCriteria', 'acceptance_criteria'],
    ['status', 'status'],
  ],
};
const RAID: ListTable<RaidRecord> = {
  table: 'raid_item',
  columns: [
    ['itemId', 'item_id'],
    ['type', 'type'],
    ['description', 'description'],
    ['probability', 'probability'],
    ['impact', 'impact'],
    ['affectedAnchor', 'affected_anchor'],
    ['owner', 'owner'],
    ['mitigation', 'mitigation'],
    ['triggerEvent', 'trigger_event'],
    ['contingency', 'contingency'],
    ['reviewDate', 'review_date'],
    ['status', 'status'],
  ],
};
const TESTS: ListTable<TestRecord> = {
  table: 'test_case',
  columns: [
    ['testId', 'test_id'],
    ['name', 'name'],
    ['result', 'result'],
    ['severity', 'severity'],
    ['comment', 'comment'],
    ['scheduledDate', 'scheduled_date'],
    ['executedDate', 'executed_date'],
  ],
};
const BENEFITS: ListTable<BenefitRecord> = {
  table: 'benefit',
  columns: [
    ['name', 'name'],
    ['type', 'type'],
    ['kpi', 'kpi'],
    ['baseline', 'baseline'],
    ['target', 'target'],
    ['measurementDate', 'measurement_date'],
    ['actual', 'actual'],
    ['status', 'status'],
  ],
};

const emptyControlPoint = (n: ControlPointRecord['n']): ControlPointRecord => ({
  n,
  plannedDate: null,
  actualDate: null,
  decision: 'Pendiente',
  approver: null,
  cyberOtConformity: 'No aplica',
  notes: null,
});

const fromColumns = <R>(row: Row, columns: readonly [keyof R, string][]): R =>
  Object.fromEntries(columns.map(([field, column]) => [field, row[column] ?? null])) as R;

const values = <R>(record: R, columns: readonly [keyof R, string][]): SQLInputValue[] =>
  columns.map(([field]) => (record[field] ?? null) as SQLInputValue);

/**
 * JSON guardado en la base local (borrador, instantánea de parámetros). Si el texto está dañado devuelve
 * `null` en vez de lanzar: un borrador o una instantánea ilegible no debe impedir abrir el proyecto. Perder
 * la instantánea solo hace que el siguiente cálculo no muestre el aviso de CA-27; perder el borrador, que el
 * formulario abra con lo último guardado.
 */
const parseStoredJson = <T>(text: unknown): T | null => {
  if (typeof text !== 'string' || text === '') return null;
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === 'object' && value !== null ? (value as T) : null;
  } catch {
    return null;
  }
};

const KNOWN_LEVELS: readonly string[] = ['Simple', 'Estándar', 'Estratégico'];
/** Nivel guardado al recuperar (CA-27): solo uno conocido; cualquier otra cosa queda en null. */
const knownLevel = (value: string | null | undefined): Level | null =>
  value !== null && value !== undefined && KNOWN_LEVELS.includes(value) ? (value as Level) : null;

export function createProjectRepository(
  db: DatabaseSync,
  now: () => string,
  /** Sin puerto, un Levantamiento guardado no se puede leer. */
  plantPort?: PlantPort,
): ProjectRepository {
  const inTransaction = <T>(work: () => T): T => {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      if (db.isTransaction) db.exec('ROLLBACK');
      throw error;
    }
  };

  const exists = (id: string): boolean =>
    db.prepare('SELECT 1 FROM project WHERE id = ?').get(id) !== undefined;

  const touch = (id: string): void => {
    db.prepare('UPDATE project SET updated_at = ? WHERE id = ?').run(now(), id);
  };

  const readList = <R>(id: string, spec: ListTable<R>): R[] =>
    (db.prepare(`SELECT * FROM ${spec.table} WHERE project_id = ? ORDER BY position`).all(id) as Row[]).map(
      (row) => fromColumns<R>(row, spec.columns),
    );

  const writeList = <R>(id: string, spec: ListTable<R>, rows: readonly R[]): void => {
    db.prepare(`DELETE FROM ${spec.table} WHERE project_id = ?`).run(id);
    const columns = spec.columns.map(([, column]) => column);
    const insert = db.prepare(
      `INSERT INTO ${spec.table} (project_id, position, ${columns.join(', ')})
       VALUES (?, ?, ${columns.map(() => '?').join(', ')})`,
    );
    rows.forEach((row, position) => insert.run(id, position, ...values(row, spec.columns)));
  };

  // Cronograma (T321): tres tablas que cambian juntas. Sin fila en `schedule` = sin fecha de corte ni línea base.
  const readSchedule = (id: string): ScheduleData => {
    const head = db.prepare('SELECT * FROM schedule WHERE project_id = ?').get(id) as Row | undefined;
    const tasks = (
      db.prepare('SELECT * FROM schedule_task WHERE project_id = ? ORDER BY position').all(id) as Row[]
    ).map((row): Task => ({
      id: String(row.task_id),
      phase: row.phase as PhaseNumber,
      activity: String(row.activity),
      owner: (row.owner ?? null) as string | null,
      front: (row.front ?? null) as string | null,
      isMilestone: row.is_milestone === 1,
      dependsOn: (row.depends_on ?? null) as string | null,
      durationDays: (row.duration_days ?? null) as number | null,
      plannedStart: (row.planned_start ?? null) as string | null,
      plannedEnd: (row.planned_end ?? null) as string | null,
      actualStart: (row.actual_start ?? null) as string | null,
      actualEnd: (row.actual_end ?? null) as string | null,
      baselineStart: (row.baseline_start ?? null) as string | null,
      baselineEnd: (row.baseline_end ?? null) as string | null,
      progressPct: (row.progress_pct ?? null) as number | null,
      notes: (row.notes ?? null) as string | null,
      acceptanceCriteria: (row.acceptance_criteria ?? null) as string | null,
    }));
    const keyDates = (
      db.prepare('SELECT * FROM schedule_key_date WHERE project_id = ? ORDER BY position').all(id) as Row[]
    ).map((row): KeyDate => ({
      name: String(row.name),
      plannedDate: (row.planned_date ?? null) as string | null,
      actualDate: (row.actual_date ?? null) as string | null,
      linkedTaskId: (row.linked_task_id ?? null) as string | null,
    }));
    return {
      cutoffDate: (head?.cutoff_date ?? null) as string | null,
      baseline:
        head?.has_baseline === 1
          ? {
              version: (head.baseline_version ?? null) as string | null,
              date: (head.baseline_date ?? null) as string | null,
            }
          : null,
      tasks,
      keyDates,
    };
  };

  /** Reescribe el cronograma entero: la forma en que cambia (guardar, importar, deshacer, restaurar), nunca a medias. */
  const writeSchedule = (id: string, data: ScheduleData): void => {
    db.prepare('DELETE FROM schedule_task WHERE project_id = ?').run(id);
    db.prepare('DELETE FROM schedule_key_date WHERE project_id = ?').run(id);
    db.prepare('DELETE FROM schedule WHERE project_id = ?').run(id);
    if (data.cutoffDate !== null || data.baseline !== null)
      db.prepare(
        `INSERT INTO schedule (project_id, cutoff_date, baseline_version, baseline_date, has_baseline)
         VALUES (?, ?, ?, ?, ?)`,
      ).run(
        id,
        data.cutoffDate,
        data.baseline?.version ?? null,
        data.baseline?.date ?? null,
        data.baseline === null ? 0 : 1,
      );
    const task = db.prepare(
      `INSERT INTO schedule_task
         (project_id, position, task_id, phase, activity, owner, front, is_milestone, depends_on, duration_days,
          planned_start, planned_end, actual_start, actual_end, baseline_start, baseline_end, progress_pct, notes,
          acceptance_criteria)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    data.tasks.forEach((t, position) =>
      task.run(
        id,
        position,
        t.id,
        t.phase,
        t.activity,
        t.owner,
        t.front,
        t.isMilestone ? 1 : 0,
        t.dependsOn,
        t.durationDays,
        t.plannedStart,
        t.plannedEnd,
        t.actualStart,
        t.actualEnd,
        t.baselineStart,
        t.baselineEnd,
        t.progressPct,
        t.notes,
        t.acceptanceCriteria,
      ),
    );
    const keyDate = db.prepare(
      `INSERT INTO schedule_key_date (project_id, position, name, planned_date, actual_date, linked_task_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
    );
    data.keyDates.forEach((k, position) =>
      keyDate.run(id, position, k.name, k.plannedDate, k.actualDate, k.linkedTaskId),
    );
  };

  const readClassification = (id: string): ClassificationData => {
    const row = (db.prepare('SELECT * FROM classification WHERE project_id = ?').get(id) ?? {}) as Row;
    const rating = (column: string): Rating => (row[column] ?? null) as Rating;
    return {
      factors: Object.fromEntries(
        MANUAL_FACTORS.map((f) => [f, rating(FACTOR_COLUMNS[f])]),
      ) as ClassificationData['factors'],
      techChecklist: checklistFromText(typeof row.tech_checklist === 'string' ? row.tech_checklist : null),
      techForced: row.tech_forced === 1,
      anchors: Object.fromEntries(ANCHORS.map((a) => [a, rating(a)])) as ClassificationData['anchors'],
    };
  };

  const writeClassification = (id: string, data: ClassificationData): void => {
    const columns = [
      ...MANUAL_FACTORS.map((f) => FACTOR_COLUMNS[f]),
      ...ANCHORS,
      'tech_checklist',
      'tech_forced',
    ];
    const params = [
      ...MANUAL_FACTORS.map((f) => data.factors[f]),
      ...ANCHORS.map((a) => data.anchors[a]),
      data.techChecklist === null ? null : checklistToText(data.techChecklist),
      data.techForced ? 1 : 0,
    ];
    db.prepare(
      `INSERT OR REPLACE INTO classification (project_id, ${columns.join(', ')})
       VALUES (?, ${columns.map(() => '?').join(', ')})`,
    ).run(id, ...params);
  };

  const readControlPoints = (id: string): ControlPointRecord[] => {
    const rows = db.prepare('SELECT * FROM control_point WHERE project_id = ?').all(id) as Row[];
    return ([1, 2, 3, 4, 5, 6, 7] as const).map((n) => {
      const row = rows.find((r) => r.n === n);
      if (row === undefined) return emptyControlPoint(n);
      return {
        n,
        plannedDate: (row.planned_date ?? null) as string | null,
        actualDate: (row.actual_date ?? null) as string | null,
        decision: row.decision as ControlPointRecord['decision'],
        approver: (row.approver ?? null) as string | null,
        cyberOtConformity: row.cyber_ot_conformity as ControlPointRecord['cyberOtConformity'],
        notes: (row.notes ?? null) as string | null,
      };
    });
  };

  const writeControlPoints = (id: string, points: readonly ControlPointRecord[]): void => {
    db.prepare('DELETE FROM control_point WHERE project_id = ?').run(id);
    const insert = db.prepare(
      `INSERT INTO control_point
         (project_id, n, planned_date, actual_date, decision, approver, cyber_ot_conformity, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const p of points) {
      insert.run(id, p.n, p.plannedDate, p.actualDate, p.decision, p.approver, p.cyberOtConformity, p.notes);
    }
  };

  // Transferencia y cierre: un documento JSON por proyecto (plan pmo-transferencia-cierre §4.5). Sin fila = `null`.
  const readTransfer = (id: string): TransferData | null => {
    const row = db.prepare('SELECT document FROM transfer WHERE project_id = ?').get(id) as
      { document: string } | undefined;
    if (row === undefined) return null;
    let raw: unknown;
    try {
      raw = JSON.parse(row.document);
    } catch {
      throw new TransferUnreadableError(id);
    }
    const parsed = transferSchema.safeParse(raw);
    if (!parsed.success) throw new TransferUnreadableError(id);
    return parsed.data;
  };

  const writeTransfer = (id: string, data: TransferData | null): void => {
    db.prepare('DELETE FROM transfer WHERE project_id = ?').run(id);
    if (data === null) return;
    db.prepare('INSERT INTO transfer (project_id, document, updated_at) VALUES (?, ?, ?)').run(
      id,
      JSON.stringify(data),
      now(),
    );
  };

  const readPlant = (id: string): PlantDocument | null => {
    const row = db.prepare('SELECT document FROM plant WHERE project_id = ?').get(id) as
      { document: string } | undefined;
    if (row === undefined) return null;
    let raw: unknown;
    try {
      raw = JSON.parse(row.document);
    } catch {
      throw new PlantUnreadableError(id);
    }
    const parsed = plantPort?.parse(raw);
    if (parsed?.ok !== true) throw new PlantUnreadableError(id);
    return parsed.value;
  };

  const writePlant = (id: string, data: PlantDocument | null): void => {
    db.prepare('DELETE FROM plant WHERE project_id = ?').run(id);
    if (data === null) return;
    db.prepare('INSERT INTO plant (project_id, document, updated_at) VALUES (?, ?, ?)').run(
      id,
      JSON.stringify(data),
      now(),
    );
  };

  const readablePlant = (id: string): PlantDocument | null => {
    try {
      return readPlant(id);
    } catch (error) {
      if (error instanceof PlantUnreadableError) return null;
      throw error;
    }
  };

  const readHistory = (id: string): ProgressRecord[] =>
    (
      db
        .prepare(
          'SELECT day, planned_pct, actual_pct FROM schedule_history WHERE project_id = ? ORDER BY day',
        )
        .all(id) as { day: string; planned_pct: number | null; actual_pct: number }[]
    ).map((r) => ({ day: r.day, plannedPct: r.planned_pct, actualPct: r.actual_pct }));

  const writeHistory = (id: string, records: readonly ProgressRecord[]): void => {
    const insert = db.prepare(
      `INSERT INTO schedule_history (project_id, day, planned_pct, actual_pct) VALUES (?, ?, ?, ?)
       ON CONFLICT (project_id, day) DO UPDATE SET planned_pct = excluded.planned_pct, actual_pct = excluded.actual_pct`,
    );
    for (const r of records) insert.run(id, r.day, r.plannedPct, r.actualPct);
  };

  const writeGeneral = (id: string, general: GeneralData): void => {
    const sets = GENERAL_COLUMNS.map(([, column]) => `${column} = ?`).join(', ');
    // Un registro sin modo (importación, borrador viejo) se guarda «con»: la columna no admite nulo.
    const normalized: GeneralData = {
      ...general,
      scheduleMode: general.scheduleMode === 'sin' ? 'sin' : 'con',
    };
    db.prepare(`UPDATE project SET ${sets} WHERE id = ?`).run(...values(normalized, GENERAL_COLUMNS), id);
  };

  const load = (id: string, complete: boolean): Project | null => {
    const row = db.prepare('SELECT * FROM project WHERE id = ?').get(id) as Row | undefined;
    if (row === undefined) return null;
    const history = readHistory(id);
    return {
      id,
      ...(history.length === 0 ? {} : { history }),
      general: {
        ...fromColumns<GeneralData>(row, GENERAL_COLUMNS),
        scheduleMode: row.schedule_mode === 'sin' ? 'sin' : 'con',
      },
      classification: readClassification(id),
      controlPoints: readControlPoints(id),
      milestones: readList(id, MILESTONES),
      raid: readList(id, RAID),
      tests: readList(id, TESTS),
      benefits: readList(id, BENEFITS),
      schedule: readSchedule(id),
      transfer: complete ? readTransfer(id) : null,
      plant: complete ? readPlant(id) : readablePlant(id),
      publicationStatus: row.publication_status as PublicationStatus,
      lastPublishedAt: (row.last_published_at ?? null) as string | null,
      paramsSnapshot: parseStoredJson<TeamParams>(row.params_snapshot),
      lastLevel: (row.last_level ?? null) as Level | null,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  };

  const get = (id: string): Project | null => load(id, true);

  const writers: { [S in Section]: (id: string, rows: SectionRows[S]) => void } = {
    general: writeGeneral,
    classification: writeClassification,
    controlPoints: writeControlPoints,
    milestones: (id, rows) => writeList(id, MILESTONES, rows),
    raid: (id, rows) => writeList(id, RAID, rows),
    tests: (id, rows) => writeList(id, TESTS, rows),
    benefits: (id, rows) => writeList(id, BENEFITS, rows),
    schedule: writeSchedule,
    transfer: writeTransfer,
    plant: writePlant,
  };

  /** Solo la importación de libros de portafolio escribe por aquí: la transferencia no viaja en ellos y no se toca. */
  const writeSections = (id: string, rows: Partial<SectionRows>): void => {
    for (const section of SECTIONS) {
      if (section === 'transfer' || section === 'plant') continue;
      const value = rows[section];
      if (value !== undefined)
        (writers[section] as (id: string, rows: SectionRows[Section]) => void)(id, value);
    }
  };

  const insertProject = (id: string, data: SectionRows, at: string): void => {
    if (!/^P-\d{3}$/.test(id)) throw new Error(`ID de proyecto inválido: ${id}`);
    db.prepare('INSERT INTO project (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)').run(
      id,
      data.general.name,
      at,
      at,
    );
    writeSections(id, data);
  };

  const removeProject = (id: string): void => {
    const prefix = `${id}:`;
    db.prepare('DELETE FROM project WHERE id = ?').run(id);
    db.prepare('DELETE FROM draft WHERE substr(form_key, 1, ?) = ?').run(prefix.length, prefix);
  };

  const listIds = (): string[] =>
    (db.prepare('SELECT id FROM project ORDER BY id').all() as { id: string }[]).map((r) => r.id);

  const ok = <T>(value: T): RepoResult<T> => ({ ok: true, value });
  const notFound = { ok: false, code: 'NotFound' } as const;

  return {
    create(id, general, plant) {
      if (!/^P-\d{3}$/.test(id)) return { ok: false, code: 'InvalidId' };
      if (exists(id)) return { ok: false, code: 'DuplicateId' };
      const at = now();
      inTransaction(() => {
        db.prepare('INSERT INTO project (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)').run(
          id,
          general.name,
          at,
          at,
        );
        writeGeneral(id, general);
        if (plant !== undefined) writePlant(id, plant);
      });
      return ok(get(id) as Project);
    },

    get,

    getIgnoringTransfer: (id) => load(id, false),

    list() {
      return listIds()
        .map(get)
        .filter((p): p is Project => p !== null);
    },

    listIds,

    hasPlant: (id) => db.prepare('SELECT 1 FROM plant WHERE project_id = ?').get(id) !== undefined,

    savePlant(id, rows) {
      if (!exists(id)) return notFound;
      inTransaction(() => {
        writeGeneral(id, rows.general);
        writeSchedule(id, rows.schedule);
        if (rows.plant !== undefined) {
          writePlant(id, rows.plant);
          db.prepare('DELETE FROM draft WHERE form_key = ?').run(draftKey(id, 'plant'));
        }
        touch(id);
      });
      return ok(null);
    },

    updateSection(id, section, rows) {
      if (!exists(id)) return notFound;
      inTransaction(() => {
        writers[section](id, rows);
        db.prepare('DELETE FROM draft WHERE form_key = ?').run(draftKey(id, section));
        touch(id);
      });
      return ok(get(id) as Project);
    },

    recordProgress(id, day) {
      if (!exists(id)) return;
      const record = progressRecord(readSchedule(id).tasks, day);
      if (record !== null) writeHistory(id, [record]);
    },

    saveSnapshot(id, paramsSnapshot, lastLevel) {
      if (!exists(id)) return notFound;
      db.prepare('UPDATE project SET params_snapshot = ?, last_level = ? WHERE id = ?').run(
        JSON.stringify(paramsSnapshot),
        lastLevel,
        id,
      );
      return ok(null);
    },

    setPublication(id, status, publishedAt) {
      if (!exists(id)) return notFound;
      db.prepare('UPDATE project SET publication_status = ?, last_published_at = ? WHERE id = ?').run(
        status,
        publishedAt,
        id,
      );
      return ok(null);
    },

    remove(id) {
      if (!exists(id)) return notFound;
      inTransaction(() => {
        removeProject(id);
      });
      return ok(null);
    },

    renameId(oldId, newId) {
      if (!/^P-\d{3}$/.test(newId)) return { ok: false, code: 'InvalidId' };
      if (!exists(oldId)) return notFound;
      if (exists(newId)) return { ok: false, code: 'DuplicateId' };
      const prefix = `${oldId}:`;
      const newPrefix = `${newId}:`;
      inTransaction(() => {
        db.prepare('UPDATE project SET id = ? WHERE id = ?').run(newId, oldId);
        // Borradores huérfanos del ID nuevo (no hay proyecto con ese ID): ceden su clave a los que se mueven.
        db.prepare('DELETE FROM draft WHERE substr(form_key, 1, ?) = ?').run(newPrefix.length, newPrefix);
        db.prepare(
          `UPDATE draft SET form_key = ? || substr(form_key, ?)
           WHERE substr(form_key, 1, ?) = ?`,
        ).run(newId, prefix.length, prefix.length, prefix);
        db.prepare(
          "UPDATE project SET publication_status = 'Pendiente de publicar', updated_at = ? WHERE id = ?",
        ).run(now(), newId);
      });
      return ok(null);
    },

    restore(id, data, paramsUsed, publishedAt, lastLevel = null) {
      if (!/^P-\d{3}$/.test(id)) return { ok: false, code: 'InvalidId' };
      const prefix = `${id}:`;
      const at = now();
      inTransaction(() => {
        // Antes de borrar: el borrado del proyecto se lleva su Levantamiento.
        const local = db.prepare('SELECT document, updated_at FROM plant WHERE project_id = ?').get(id) as
          { document: string; updated_at: string } | undefined;
        const history = data.history ?? readHistory(id);
        db.prepare('DELETE FROM project WHERE id = ?').run(id);
        db.prepare('DELETE FROM draft WHERE substr(form_key, 1, ?) = ?').run(prefix.length, prefix);
        db.prepare(
          `INSERT INTO project (id, name, publication_status, last_published_at, params_snapshot, last_level, created_at, updated_at)
           VALUES (?, ?, 'Publicado', ?, ?, ?, ?, ?)`,
        ).run(id, data.general.name, publishedAt, JSON.stringify(paramsUsed), knownLevel(lastLevel), at, at);
        for (const section of COPY_SECTIONS) {
          (writers[section] as (id: string, rows: SectionRows[Section]) => void)(id, data[section]);
        }
        writeHistory(id, history);
        // La novena sección: una copia v1 o v2 no la trae y el proyecto queda sin transferencia.
        writeTransfer(id, data.transfer ?? null);
        // Un Levantamiento ilegible no convierte la planta en otra cosa: queda el de la app o uno vacío.
        if (!data.plantUnreadable) writePlant(id, data.plant ?? null);
        else if (local === undefined) writePlant(id, plantPort?.empty() ?? null);
        else
          db.prepare('INSERT INTO plant (project_id, document, updated_at) VALUES (?, ?, ?)').run(
            id,
            local.document,
            local.updated_at,
          );
      });
      return ok(null);
    },

    writeImport(writes) {
      if (writes.length === 0) return;
      const at = now();
      inTransaction(() => {
        writes.forEach((write, index) => {
          try {
            if (write.kind === 'remove') removeProject(write.id);
            else if (write.kind === 'create') insertProject(write.id, write.data, at);
            else {
              if (!exists(write.id)) throw new Error(`El proyecto ${write.id} no existe.`);
              writeSections(write.id, write.sections);
              touch(write.id);
            }
          } catch (error) {
            throw new ImportWriteError(index, error);
          }
        });
      });
    },

    saveDraft(formKey, fieldValues) {
      db.prepare(
        `INSERT INTO draft (form_key, field_values, updated_at) VALUES (?, ?, ?)
         ON CONFLICT (form_key) DO UPDATE SET field_values = excluded.field_values, updated_at = excluded.updated_at`,
      ).run(formKey, JSON.stringify(fieldValues), now());
    },

    getDraft(formKey) {
      const row = db.prepare('SELECT field_values FROM draft WHERE form_key = ?').get(formKey) as
        { field_values: string } | undefined;
      return row === undefined ? null : parseStoredJson<Record<string, unknown>>(row.field_values);
    },

    discardDraft(formKey) {
      db.prepare('DELETE FROM draft WHERE form_key = ?').run(formKey);
    },

    getPreference(key) {
      const row = db.prepare('SELECT value FROM preference WHERE key = ?').get(key) as
        { value: string } | undefined;
      return row?.value ?? null;
    },

    setPreference(key, value) {
      db.prepare(
        'INSERT INTO preference (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
      ).run(key, value);
    },
  };
}
