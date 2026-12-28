import { randomUUID } from 'node:crypto';
import { existsSync, renameSync, statSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { boardFiltersText } from '../modules/pmo/report/filters-text';
import { buildExecutiveData } from '../modules/pmo/report/executive-data';
import { buildExecutivePrint } from './executive-print';
import { buildExecutiveReport } from './executive-report';
import { createExecutivePublisher, EXECUTIVE_REPORT_FILE, reportStamp } from './executive-publisher';
import { buildHtmlReport } from './html-report';
import { buildProjectReport } from './project-report';
import { buildRisksReport } from './risks-report';
import { buildMilestonesReport } from './milestones-report';
import { buildMilestonesReportData } from '../modules/pmo/report/milestones-data';
import { buildRisksReportData } from '../modules/pmo/report/risks-data';
import { buildProjectReportData } from '../modules/pmo/report/project-data';
import { buildScheduleReport } from './schedule-report';
import { WEIGHTED_FACTORS, type TeamParams } from '../modules/pmo/domain/types';
import { exportScheduleToXlsx } from '../modules/pmo/export/schedule-xlsx';
import { buildTransferWorkbook } from '../modules/pmo/export/transfer-xlsx';
import { exportProjectToXlsx } from '../modules/pmo/export/xlsx';
import { createIdService, PROJECT_ID_PATTERN, readPublishedIds } from '../modules/pmo/main/ids';
import { readTeamParams, saveTeamParams } from '../modules/pmo/main/params';
import { PLANT_STATUSES, plantsView } from '../modules/pmo/portfolio/plants';
import { buildPlantsReport } from './plants-report';
import { energyPlantPort } from '../modules/energy-plants/domain/port';
import { buildPlantWorkbook } from '../modules/energy-plants/export/plant-xlsx';
import { COPY_MODULE, COPY_SCHEMAS, createCopySchemas } from '../modules/pmo/main/published-copy';
import { createPublisher, type Publisher } from '../modules/pmo/main/publisher';
import { createRecovery, findOwnSubfolder } from '../modules/pmo/main/recovery';
import {
  createProjectRepository,
  PlantUnreadableError,
  TransferUnreadableError,
  type ProjectRepository,
} from '../modules/pmo/main/repository';
import { pmoMigrations } from '../modules/pmo/main/schema';
import { createProjectService, makeBuildCopy, type ProjectService } from '../modules/pmo/main/service';
import { readBook } from '../modules/pmo/import/read-book';
import { ERROR_TEXTS } from '../modules/pmo/import/reasons';
import { createImportService, type ImportService } from '../modules/pmo/import/service';
import { createImportSession } from '../modules/pmo/import/session';
import { createUndoStore } from '../modules/pmo/import/undo-store';
import type { ImportOutcome } from '../modules/pmo/import/types';
import { createLoaderState, loadPortfolio } from '../modules/pmo/portfolio/loader';
import type { HealthStatus } from '../modules/pmo/domain/types';
import type { LevelFilter } from '../modules/pmo/portfolio/aggregate-types';
import type { LoadResult } from '../modules/pmo/portfolio/model';
import { SECTIONS } from '../modules/pmo/model';
import { buildScheduleReportData } from '../modules/pmo/report/schedule-data';
import { cutoffOf } from '../modules/pmo/schedule/compute';
import { scheduleErrorText } from '../modules/pmo/schedule-import/reasons';
import {
  createScheduleImportService,
  type ScheduleImportOutcome,
  type ScheduleImportService,
  type ScheduleSlot,
} from '../modules/pmo/schedule-import/service';
import { backupBeforeMigration } from '../shared/db/backup';
import { openDatabase } from '../shared/db/connection';
import { causeOfError, migrate, type DbFailureCause, type Migration } from '../shared/db/migrations';
import { subfolderProblem } from '../shared/ipc/subfolder';
import { localDay } from '../shared/day';
import { DATA_CHANGING_OPERATIONS, OPERATIONS, type IpcResult, type Operation } from '../shared/ipc/channels';
import { readTeamFolder, type TeamFolderProblem } from '../shared/team-folder/read';

// Manejadores de `window.pulse` (T019, plan §3.2). Cada operación valida sus argumentos antes de actuar
// (constitución 16) y responde `Ok | Err { code, message }` con el mensaje en español. Sin Electron: los
// diálogos llegan inyectados, para probar todo con Vitest.

export interface Dialogs {
  /** Carpeta elegida, o `null` si la persona canceló. */
  chooseFolder(): Promise<string | null>;
  /**
   * Ruta donde guardar, o `null` si la persona canceló. `startFolder` es la carpeta donde abre el diálogo
   * (la del equipo con su subcarpeta); sin ella, el diálogo abre donde siempre.
   */
  chooseSavePath(defaultName: string, startFolder?: string | undefined): Promise<string | null>;
  /** Ruta donde guardar el PDF del Tablero (T119), o `null` si la persona canceló. */
  choosePdfPath(defaultName: string): Promise<string | null>;
  /** Ruta donde guardar el reporte HTML (spec cambios-2-4), o `null` si la persona canceló. */
  chooseHtmlPath(defaultName: string): Promise<string | null>;
  /**
   * Libro `.xlsx` que importar (plan pmo-importacion §3.1), o `null` si la persona canceló. El cuadro es del
   * principal: el renderer nunca manda una ruta.
   */
  chooseWorkbook(): Promise<string | null>;
}

export interface AppOptions {
  /** Carpeta de datos de la app. Solo se abre `<userDataDir>/pulse.db` (nota T010 → T019). */
  userDataDir: string;
  author: string;
  appVersion: string;
  now(): string;
  dialogs: Dialogs;
  /**
   * PDF de lo que la ventana muestra ahora (T119): en la app real, `webContents.printToPDF` en horizontal sobre la
   * maquetación `@media print` del Tablero. El renderer nunca toca el disco: el principal pide el PDF y lo escribe.
   */
  printPdf(opts: { landscape: boolean }): Promise<Uint8Array>;
  /** PDF de un reporte HTML, en una ventana oculta y aislada (reportes-gerencia, D-2). */
  renderPdf(html: string, opts: { landscape: boolean }): Promise<Uint8Array>;
  /** Solo para pruebas: forzar una migración que falla. */
  migrations?: readonly Migration[];
  /** Solo para pruebas: forzar que apartar un archivo falle (por defecto, `fs.renameSync`). */
  rename?: (from: string, to: string) => void;
  /** Solo para pruebas: forzar que la copia previa a migrar falle (por defecto, copia sin pisar nada). */
  copyFile?: (from: string, to: string) => void;
  /** Solo para pruebas: sustituir la carga del Portafolio (por defecto, `loadPortfolio` con caché propia). */
  loadPortfolio?: (root: string) => Promise<LoadResult>;
}

export interface App {
  handle(operation: string, args: unknown[]): Promise<IpcResult<unknown>>;
  /** Publica lo pendiente si la carpeta volvió (al enfocar la app y cada 60 s, CA-17). */
  retryPending(): { published: string[]; pending: string[] };
  close(): void;
}

export const MESSAGES: Readonly<Record<string, string>> = {
  InvalidId: 'El ID debe tener la forma P-### (por ejemplo, P-018).',
  DuplicateId: 'Ese ID ya lo usa otro proyecto, en la app o en la carpeta del equipo.',
  NotFound: 'El proyecto no existe.',
  NoTeamFolder: 'La carpeta del equipo no está disponible. Elíjala o vuelva a conectar OneDrive.',
  NoConflict: 'Ese ID no tiene un choque que resolver.',
  NotOwnConflict:
    'El choque es entre copias de otras personas: no se resuelve cambiando el ID de su proyecto. Avise a quienes lo publicaron.',
  NoIdsLeft: 'No quedan IDs libres: se llegó a P-999.',
  Validation: 'Corrija los datos para guardar.',
  WeightsNot100: 'Ajuste los pesos para que sumen 100 %.',
  OutOfRange: 'Corrija los parámetros: los pesos van de 0 a 100 y los rangos deben crecer.',
  CannotWrite: 'No se pudo guardar el archivo. Si está abierto en Excel, ciérrelo y vuelva a intentarlo.',
  NotAFolder: 'La ruta elegida no es una carpeta.',
  DatabaseOk: 'La base de datos local funciona: no hay nada que reconstruir.',
  RebuildFailed:
    'Se apartó la base dañada, pero no se pudo crear una nueva. Sus datos no se borraron: la base dañada quedó guardada con la fecha en su nombre.',
  ArchiveFailed:
    'No se pudo apartar la base dañada; no se movió ni se borró nada. Cierre el programa que la tenga abierta y vuelva a intentarlo.',
  NewerDatabase:
    'Su base de datos es de una versión más nueva de PULSE PMO; no se movió ni se borró nada. Actualice la app para abrirla.',
  TransientDatabase:
    'La base no se pudo abrir por un problema pasajero; no se movió ni se borró nada. Cierre otros programas que la usen y vuelva a intentarlo.',
  Unavailable:
    'La carpeta del equipo no está disponible ahora. Revise que OneDrive esté conectado y vuelva a intentarlo.',
  Cancelled: 'Cancelado.',
  PdfFailed: 'No se pudo preparar el PDF. Vuelva a intentarlo.',
  PdfNotSaved:
    'No se pudo guardar el PDF. Compruebe que la carpeta existe y que el archivo no está abierto en otro programa, y vuelva a intentarlo.',
  ReportNotSaved:
    'No se pudo guardar el reporte. Compruebe que la carpeta existe y que el archivo no está abierto en otro programa, y vuelva a intentarlo.',
  PdfGone: 'Esta vista previa ya no está disponible. Ciérrela y vuelva a generar el PDF.',
  NotAPlant: 'Este proyecto no es una planta nueva.',
  NotStarted: 'Guarde la transferencia para exportarla o imprimirla.',
  DraftTooLarge: 'El borrador es demasiado grande para guardarse (más de 256 KB).',
  // Importar el cronograma (plan pmo-cronograma §3.2; textos de la página G1 `formato-libro-cronograma` §8.1). Los
  // topes llevan sus cifras cuando las arma el servicio; este es el texto sin cifras.
  ProjectsBook:
    'Este es un libro de proyectos, no de cronograma. Impórtelo desde Mis proyectos con «Importar desde Excel».',
  NewerScheduleBook:
    'Este libro de cronograma es de una versión más nueva de PULSE PMO. Actualice la app para importarlo.',
  TooManyTasks: 'Para importar, deje en el libro 250 tareas como máximo por cronograma. No cambió nada.',
  TooManyKeyDates:
    'Para importar, deje en el libro 12 fechas clave como máximo por cronograma. No cambió nada.',
  DraftPending: 'Guarde o descarte los cambios del cronograma y vuelva a importar.',
  ConfirmationRequired: 'Confirme la importación para continuar.',
  // Las operaciones `import.*` no usan esta tabla: sus textos son los de la página G1 (`ERROR_TEXTS`, `fromImport`),
  // también el `Unexpected` del `catch` de `handle`.
  Unexpected: 'Ocurrió un error inesperado. Lo ya guardado no se perdió.',
};

type Result = IpcResult<unknown>;
const success = (value: unknown): Result => ({ ok: true, value });
const failure = (code: string, message = MESSAGES[code] ?? MESSAGES.Unexpected ?? ''): Result => ({
  ok: false,
  code,
  message,
});

// --- Esquemas de los argumentos -----------------------------------------------------------------------------

/** Nombre de una sola carpeta dentro de la del equipo (`subfolderProblem`); vacío = la raíz. */
const subfolderName = z.string().refine((name) => subfolderProblem(name) === null);

/** Pestañas del Tablero y cómo se llaman en el nombre del PDF. */
const PDF_TABS = {
  portafolio: 'Portafolio',
  proyecto: 'Proyecto',
  riesgos: 'Riesgos',
  hitos: 'Hitos-y-beneficios',
  plantas: 'Plantas',
  datos: 'Datos',
} as const;
const LEVELS = [
  'Simple',
  'Estándar',
  'Estratégico',
  'Sin clasificar',
] as const satisfies readonly LevelFilter[];
const HEALTHS = ['Crítico', 'Atención', 'Saludable'] as const satisfies readonly HealthStatus[];
const filterText = z.string().max(500).nullable();
/** Lo que el Tablero imprime (T119): pestaña visible, filtros activos y fecha de corte `AAAA-MM-DD` real. */
const isoCutoff = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((day) => {
    const at = new Date(`${day}T00:00:00Z`);
    return !Number.isNaN(at.getTime()) && at.toISOString().startsWith(day);
  });

const boardFilters = z.strictObject({
  file: filterText,
  manager: filterText,
  projectType: filterText,
  level: z.enum(LEVELS).nullable(),
  health: z.enum(HEALTHS).nullable(),
  includeClosed: z.boolean(),
});

const pdfRequest = z.strictObject({
  tab: z.enum(Object.keys(PDF_TABS) as [keyof typeof PDF_TABS, ...(keyof typeof PDF_TABS)[]]),
  filters: boardFilters,
  // El tipo sale de la copia publicada, que admite textos más largos que los demás filtros.
  plants: z
    .strictObject({ type: z.string().max(2000).nullable(), status: z.enum(PLANT_STATUSES).nullable() })
    .optional(),
  cutoff: isoCutoff,
});
type PdfRequest = z.infer<typeof pdfRequest>;

/** El reporte de un proyecto del Tablero: su clave en la lectura, el corte de la pestaña y el formato. */
const projectReportRequest = z.strictObject({
  key: z.string().min(1).max(200),
  cutoff: isoCutoff,
  format: z.enum(['html', 'pdf']),
});

/** El reporte del Portafolio: el corte y los filtros del Tablero (CR-17). */
const portfolioReportRequest = z.strictObject({
  cutoff: isoCutoff,
  format: z.enum(['html', 'pdf']),
  filters: boardFilters,
});

/** El reporte de Riesgos: los filtros del Tablero y los dos de la pestaña (CR-17). */
const risksReportRequest = z.strictObject({
  cutoff: isoCutoff,
  format: z.enum(['html', 'pdf']),
  filters: boardFilters,
  status: z.enum(['vigentes', 'cerrados', 'todos']),
  level: z.enum(['Alto', 'Medio', 'Bajo']).nullable(),
});

/** El reporte de Hitos y beneficios: los filtros del Tablero y el tipo de beneficio de la pestaña. */
const milestonesReportRequest = z.strictObject({
  cutoff: isoCutoff,
  format: z.enum(['html', 'pdf']),
  filters: boardFilters,
  benefitType: z.string().max(80).nullable(),
});

/** El reporte de Plantas: los filtros del Tablero y los dos de la pestaña. */
const plantsReportRequest = z.strictObject({
  cutoff: isoCutoff,
  format: z.enum(['html', 'pdf']),
  filters: boardFilters,
  plants: z.strictObject({
    type: z.string().max(2000).nullable(),
    status: z.enum(PLANT_STATUSES).nullable(),
  }),
});

/** El reporte HTML llega como texto (spec cambios-2-4, D-3), con topes de sobra para 250 filas por tabla. */
const reportText = z.string().max(20_000);
const reportRow = z.array(reportText).max(100);
const reportRequest = z.strictObject({
  // Solo el nombre del archivo, sin carpetas.
  name: z.string().regex(/^[\p{L}\p{N}-]{1,120}$/u),
  content: z.strictObject({
    title: reportText,
    meta: z.array(z.tuple([reportText, reportText])).max(50),
    figures: z.array(z.tuple([reportText, reportText, reportText])).max(200),
    blocks: z
      .array(
        z.discriminatedUnion('kind', [
          z.strictObject({ kind: z.literal('heading'), text: reportText }),
          z.strictObject({ kind: z.literal('text'), text: reportText }),
          z.strictObject({
            kind: z.literal('table'),
            headers: reportRow,
            rows: z.array(reportRow).max(10_000),
            keys: z.array(reportRow).max(10_000).optional(),
          }),
        ]),
      )
      .max(5_000),
  }),
});

const projectId = z.string().regex(PROJECT_ID_PATTERN);
const section = z.enum(SECTIONS as readonly [string, ...string[]]);
/** Borrador de un formulario: `<ID>:<sección>` (CA-16). «Nuevo proyecto» no guarda borrador (decisión 2026-12-10). */
const formKey = z.string().regex(new RegExp(`^P-\\d{3}:(${SECTIONS.join('|')})$`));
const fieldValues = z.record(z.string(), z.unknown());
/** Lo que la interfaz manda para una sección: un objeto o una lista de filas. El servicio valida el detalle. */
const rows = z.union([fieldValues, z.array(z.unknown())]);
/** `import.inspect`: `null` = «Nuevo proyecto»; un ID = completar ese proyecto. Nunca una ruta (plan §3.1). */
const importTarget = z.strictObject({ target: projectId.nullable() });
/** `import.apply`: token de la ranura y qué hacer con cada proyecto del libro; nunca contenido del libro. */
const importApply = z.strictObject({
  token: z.string().min(1).max(100),
  selections: z
    .array(
      z.strictObject({
        sourceId: z.string().min(1).max(50),
        action: z.enum(['create', 'complete', 'newId']),
      }),
    )
    .min(1)
    .max(200),
  continueOnFailure: z.boolean(),
});
const limits = z.tuple([z.number(), z.number(), z.number(), z.number()]);
const teamParams = z.strictObject({
  weights: z.strictObject(
    Object.fromEntries(WEIGHTED_FACTORS.map((f) => [f, z.number()])) as Record<
      (typeof WEIGHTED_FACTORS)[number],
      z.ZodNumber
    >,
  ),
  budgetRanges: limits,
  durationRanges: limits,
});

/** Tope del comentario para el comité (reportes-gerencia, D-6). */
export const MAX_COMMENT = 2000;

/** Preferencia por equipo: este equipo publica el reporte ejecutivo (apagada al instalar). */
const EXECUTIVE_PREFERENCE = 'executiveReport';

const ARGS: Record<Operation, z.ZodType<unknown[]>> = {
  'setup.getState': z.tuple([]),
  'setup.chooseTeamFolder': z.tuple([]),
  'setup.setTheme': z.tuple([z.enum(['dark', 'light'])]),
  'setup.setSidebar': z.tuple([z.boolean()]),
  'setup.setSubfolder': z.tuple([subfolderName]),
  'setup.setExecutiveReport': z.tuple([z.boolean()]),
  'projects.list': z.tuple([]),
  'projects.proposeId': z.tuple([]),
  // El tercer argumento crea la planta (proyecto con Levantamiento).
  'projects.create': z.tuple([projectId, fieldValues, z.boolean().optional()]),
  'projects.get': z.tuple([projectId]),
  'projects.update': z.tuple([projectId, section, rows]),
  'projects.reassignId': z.tuple([projectId, projectId]),
  'projects.delete': z.tuple([projectId]),
  'drafts.save': z.tuple([formKey, fieldValues]),
  'drafts.get': z.tuple([formKey]),
  'drafts.discard': z.tuple([formKey]),
  'params.get': z.tuple([]),
  'params.save': z.tuple([teamParams]),
  'export.toExcel': z.tuple([projectId]),
  'recovery.scan': z.tuple([]),
  'recovery.apply': z.tuple([z.array(projectId), z.array(projectId)]),
  'recovery.rebuild': z.tuple([]),
  'teamFolder.problems': z.tuple([]),
  'portfolio.load': z.tuple([]),
  'portfolio.exportPdf': z.tuple([pdfRequest]),
  'import.inspect': z.tuple([importTarget]),
  'import.apply': z.tuple([importApply]),
  'import.undo': z.tuple([]),
  'import.status': z.tuple([]),
  'scheduleImport.inspect': z.tuple([z.strictObject({ projectId })]),
  'scheduleImport.apply': z.tuple([
    z.strictObject({ token: z.string().min(1).max(100), confirmed: z.boolean() }),
  ]),
  'schedule.exportExcel': z.tuple([projectId]),
  'plant.exportExcel': z.tuple([projectId]),
  'schedule.report': z.tuple([
    z.strictObject({ projectId, format: z.enum(['html', 'pdf']), comment: z.string().max(MAX_COMMENT) }),
  ]),
  'transfer.exportExcel': z.tuple([projectId]),
  'transfer.exportPdf': z.tuple([z.strictObject({ projectId, act: z.enum(['transferencia', 'final']) })]),
  'pdf.save': z.tuple([z.strictObject({ id: z.string().min(1).max(100) })]),
  'pdf.discard': z.tuple([z.strictObject({ id: z.string().min(1).max(100) })]),
  'report.saveHtml': z.tuple([reportRequest]),
  'report.portfolio': z.tuple([portfolioReportRequest]),
  'report.project': z.tuple([projectReportRequest]),
  'report.risks': z.tuple([risksReportRequest]),
  'report.milestones': z.tuple([milestonesReportRequest]),
  'report.plants': z.tuple([plantsReportRequest]),
} as Record<Operation, z.ZodType<unknown[]>>;

/** Tope de un borrador: un formulario de una sección cabe de sobra; evita llenar memoria o disco. */
const MAX_DRAFT_CHARS = 256 * 1024;
/** El borrador del cronograma (250 tareas con todos sus campos) es el único que necesita más (D-5). */
const MAX_SCHEDULE_DRAFT_CHARS = 2 * 1024 * 1024;
const isScheduleDraft = (key: string): boolean => key.endsWith(':schedule');
/** El borrador de la transferencia (44 puntos, pendientes y contratos con sus textos) tiene tope propio de 1 MiB (D-8). */
const MAX_TRANSFER_DRAFT_CHARS = 1024 * 1024;
const isTransferDraft = (key: string): boolean => key.endsWith(':transfer');
/** El borrador del Levantamiento (141 ítems, 87 requisitos y equipos) comparte ese tope de 1 MiB. */
const isPlantDraft = (key: string): boolean => key.endsWith(':plant');

const isOperation = (value: string): value is Operation => (OPERATIONS as readonly string[]).includes(value);

const two = (n: number): string => String(n).padStart(2, '0');

/**
 * Instante ISO → `AAAA-MM-DD-HHMMSS` en hora local (como `when()` de la interfaz): la fecha que lleva el nombre
 * de la base apartada, la que la persona reconoce en su reloj.
 */
const stampOf = (iso: string): string => {
  const at = new Date(iso);
  const day = `${String(at.getFullYear())}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
  return `${day}-${two(at.getHours())}${two(at.getMinutes())}${two(at.getSeconds())}`;
};

/**
 * Preferencia que marca que, al reconstruir la base, no se pudo saber la subcarpeta propia (T032). Mientras exista
 * no se publica: publicar en otro sitio que antes dejaría IDs repetidos en la carpeta del equipo.
 */
const SUBFOLDER_MISSING = 'subfolderMissing';

/** La base y sus acompañantes de SQLite: se apartan siempre juntos y con el mismo nombre. */
const DB_FILES = ['', '-wal', '-shm'] as const;

const isDirectory = (dir: string): boolean => {
  try {
    return statSync(dir).isDirectory();
  } catch {
    return false;
  }
};

// --- La app -------------------------------------------------------------------------------------------------

interface Ready {
  db: DatabaseSync;
  repo: ProjectRepository;
  service: ProjectService;
  publisher: Publisher;
  /** Por base (plan pmo-importacion §3.4): la ranura y el deshacer mueren con ella. */
  importer: ImportService;
  /** Importación del cronograma (T348): su ranura es propia; el registro de deshacer es el de `importer`. */
  scheduleImporter: ScheduleImportService;
}

export function createApp(options: AppOptions): App {
  const { author, now, dialogs } = options;
  // «Hoy» es la fecha local del equipo, la misma que usa la interfaz (D-12); no el día UTC del instante.
  const today = () => localDay(new Date(now()));

  let ready: Ready | null = null;
  /**
   * Revisión de datos (plan pmo-importacion §3.1): sube una vez por operación de `DATA_CHANGING_OPERATIONS` que
   * respondió `ok` (`import.apply`, solo si aplicó algo) o que lanzó (`Unexpected` del `catch`: pudo escribir antes
   * de lanzar). **Solo `handle` la escribe**; la importación la lee. Vive
   * fuera de `wire`: sobrevive a un cambio de base.
   */
  let dataRevision = 0;
  let dbError: string | null = null;
  /** Por qué no se abrió la base (T031): solo `corrupt` deja apartarla y crear otra. */
  let dbCause: DbFailureCause | null = null;

  /** Abre y actualiza `pulse.db`. Sin éxito, deja el motivo y la causa; nunca aparta ni borra nada. */
  function open(): void {
    try {
      const dbFile = path.join(options.userDataDir, 'pulse.db');
      const db = openDatabase(dbFile);
      const migrations = options.migrations ?? pmoMigrations;
      // Una base anterior a la v4 se copia entera antes de tocarla (D-7). Si no se puede, no se migra.
      const backup = backupBeforeMigration(db, {
        dbFile,
        at: new Date(now()),
        latest: migrations.length,
        ...(options.copyFile === undefined ? {} : { copy: options.copyFile }),
      });
      if (!backup.ok) {
        db.close();
        dbError = backup.message;
        dbCause = 'transient';
        return;
      }
      const migrated = migrate(db, migrations);
      if (migrated.ok) {
        ready = wire(db);
        dbError = null;
        dbCause = null;
      } else {
        db.close();
        // Solo `message` (español); `detail` es texto técnico del motor (nota T010 → T019).
        dbError = migrated.message;
        dbCause = migrated.cause;
      }
    } catch (error) {
      dbError = 'No se pudo abrir el archivo de la base de datos.';
      dbCause = causeOfError(error);
    }
  }
  open();

  function wire(db: DatabaseSync): Ready {
    // El núcleo recibe el módulo de plantas por este puerto: `modules/pmo` nunca lo importa (constitución 10).
    const plant = energyPlantPort;
    const repo = createProjectRepository(db, now, plant);
    const teamFolder = (): string | null => {
      const folder = repo.getPreference('teamFolder');
      return folder !== null && isDirectory(folder) ? folder : null;
    };
    const currentParams = (): TeamParams => readTeamParams(teamFolder()).params;
    const publisher = createPublisher({
      repo,
      destination: () => {
        const folder = teamFolder();
        if (folder === null || repo.getPreference(SUBFOLDER_MISSING) === '1') return null;
        return { teamFolder: folder, subfolder: repo.getPreference('subfolder') };
      },
      buildCopy: makeBuildCopy({ currentParams, author, appVersion: options.appVersion, now, today, plant }),
      schemas: createCopySchemas(plant),
      now,
      author,
    });
    const ids = createIdService({
      repo,
      readCopies: () => {
        const folder = teamFolder();
        return folder === null ? null : readPublishedIds(folder);
      },
      author,
    });
    const service = createProjectService({
      repo,
      ids,
      publisher,
      teamParams: () => readTeamParams(teamFolder()),
      author,
      today,
      plant,
    });
    // UN registro de deshacer para toda la app (T340): lo comparten la importación de portafolio y la del cronograma.
    const undoStore = createUndoStore();
    const importer = createImportService({
      repo,
      ids,
      refresh: (id) => service.refresh(id),
      unpublish: (id) => publisher.unpublish(id),
      teamParams: currentParams,
      hasTeamFolder: () => teamFolder() !== null,
      readBook,
      chooseWorkbook: () => dialogs.chooseWorkbook(),
      revision: () => dataRevision,
      now: () => Date.parse(now()),
      newToken: randomUUID,
      undo: undoStore,
      today,
    });
    const scheduleImporter = createScheduleImportService({
      repo,
      refresh: (id) => service.refresh(id),
      readBook,
      chooseWorkbook: () => dialogs.chooseWorkbook(),
      session: createImportSession<ScheduleSlot>({ now: () => Date.parse(now()), newToken: randomUUID }),
      undo: undoStore,
      revision: () => dataRevision,
      today,
    });
    return { db, repo, service, publisher, importer, scheduleImporter };
  }

  /** Caché, carga en vuelo y última lectura buena del Tablero: viven mientras viva la app (plan §4). */
  const loaderState = createLoaderState();
  const loadTeamPortfolio =
    options.loadPortfolio ??
    ((root: string) => loadPortfolio(root, { state: loaderState, plant: energyPlantPort }));

  const teamFolderOf = (r: Ready): string | null => {
    const folder = r.repo.getPreference('teamFolder');
    return folder !== null && isDirectory(folder) ? folder : null;
  };

  /** Reporte ejecutivo de la carpeta del equipo (spec reporte-ejecutivo): solo si este equipo lo publica. */
  const executive = createExecutivePublisher({
    enabled: () => ready?.repo.getPreference(EXECUTIVE_PREFERENCE) === '1',
    folder: () => (ready === null ? null : teamFolderOf(ready)),
    load: loadTeamPortfolio,
    now: () => new Date(now()),
  });

  /**
   * Copias ilegibles, de otro módulo o de otra versión, e IDs repetidos (principio 11). También es un choque una
   * sola copia de otra persona con el ID de un proyecto de la app: su copia no se publicó para no pisarla
   * (hallazgo (a), decisión 2026-12-11).
   */
  const problemsOf = (
    folder: string,
    localIds: readonly string[],
  ): (TeamFolderProblem & { duplicateId?: string })[] => {
    const content = readTeamFolder(folder, { module: COPY_MODULE, schemas: COPY_SCHEMAS });
    const byId = new Map<string, { files: string[]; authors: Set<string> }>();
    for (const { file, copy } of content.copies) {
      const entry = byId.get(copy.meta.projectId) ?? { files: [], authors: new Set<string>() };
      entry.files.push(file);
      entry.authors.add(copy.meta.author);
      byId.set(copy.meta.projectId, entry);
    }
    const duplicates = [...byId.entries()]
      .filter(([, e]) => e.files.length > 1)
      .flatMap(([id, e]) =>
        e.files.map((file) => ({
          file,
          reason: `El ID ${id} está repetido en la carpeta del equipo (${[...e.authors].sort().join(', ')}).`,
          duplicateId: id,
        })),
      );
    const blocked = [...byId.entries()]
      .filter(([id, e]) => e.files.length === 1 && !e.authors.has(author) && localIds.includes(id))
      .flatMap(([id, e]) =>
        e.files.map((file) => ({
          file,
          reason: `El ID ${id} ya lo usa una copia publicada de ${[...e.authors].join(', ')}. Su proyecto ${id} queda pendiente de publicar para no reemplazarla: reasigne su ID.`,
          duplicateId: id,
        })),
      );
    return [...content.problems, ...duplicates, ...blocked].sort((a, b) =>
      a.file < b.file ? -1 : a.file > b.file ? 1 : 0,
    );
  };

  // Los argumentos ya pasaron por el esquema de `ARGS`: cada manejador declara su tupla exacta.
  type Handler = (r: Ready, args: never) => Promise<Result> | Result;

  const fromService = (result: { ok: boolean; value?: unknown; code?: string; issues?: unknown }): Result => {
    if (result.ok) return success(result.value);
    const code = result.code ?? 'Unexpected';
    return code === 'Validation'
      ? { ok: false, code, message: MESSAGES.Validation ?? '', issues: result.issues as never }
      : failure(code);
  };

  /** Respuesta de la importación: el texto armado por el servicio (lleva el ID o el motivo) o el de la página G1. */
  const fromImport = (outcome: ImportOutcome<unknown>): Result =>
    outcome.ok ? success(outcome.value) : failure(outcome.code, outcome.message ?? ERROR_TEXTS[outcome.code]);

  /** Igual para el cronograma: el texto armado por el servicio (con cifras) o el de la tabla de la página G1. */
  const fromScheduleImport = (outcome: ScheduleImportOutcome<unknown>): Result =>
    outcome.ok
      ? success(outcome.value)
      : failure(outcome.code, outcome.message ?? scheduleErrorText(outcome.code));

  /**
   * ¿Esta respuesta cambió datos de proyectos? Solo las operaciones de `DATA_CHANGING_OPERATIONS` con `ok`; un
   * `import.apply` que no aplicó nada no cambió datos (así sigue viva la ranura para «Importar los demás»).
   */
  const changedData = (operation: Operation, result: Result): boolean => {
    if (!result.ok || !DATA_CHANGING_OPERATIONS.includes(operation)) return false;
    if (operation === 'scheduleImport.apply')
      return (result.value as { applied?: unknown } | null)?.applied === true;
    if (operation !== 'import.apply') return true;
    const applied = (result.value as { applied?: unknown[] } | null)?.applied;
    return Array.isArray(applied) && applied.length > 0;
  };

  // El PDF que se está viendo (spec cambios-2-4, D-2): solo en memoria y solo el último; su ID sirve una vez.
  let pendingPdf: { id: string; name: string; pdf: Uint8Array } | null = null;

  const preview = async (name: string, render: () => Promise<Uint8Array>): Promise<Result> => {
    try {
      const pdf = await render();
      if (pdf.byteLength === 0) return failure('PdfFailed');
      pendingPdf = { id: randomUUID(), name, pdf };
      return success(pendingPdf);
    } catch {
      // Nunca el error crudo: trae rutas y pila de llamadas.
      return failure('PdfFailed');
    }
  };

  /** Entrega un reporte ya armado: el HTML donde la persona elija, o el mismo en PDF a la vista previa. */
  const deliverReport = async (format: 'html' | 'pdf', name: string, html: string): Promise<Result> => {
    if (format === 'pdf') return preview(`${name}.pdf`, () => options.renderPdf(html, { landscape: true }));
    const destination = await dialogs.chooseHtmlPath(`${name}.html`);
    if (destination === null) return success({ saved: false });
    try {
      await writeFile(destination, html, 'utf8');
    } catch {
      return failure('ReportNotSaved');
    }
    return success({ saved: true });
  };

  const handlers: Record<Exclude<Operation, 'setup.getState' | 'recovery.rebuild'>, Handler> = {
    'setup.chooseTeamFolder': async (r) => {
      const chosen = await dialogs.chooseFolder();
      if (chosen === null) return failure('Cancelled');
      if (!isDirectory(chosen)) return failure('NotAFolder');
      r.repo.setPreference('teamFolder', chosen);
      r.publisher.retryPending();
      void executive.run();
      return success(chosen);
    },
    'setup.setExecutiveReport': async (r, [on]: [boolean]) => {
      r.repo.setPreference(EXECUTIVE_PREFERENCE, on ? '1' : '');
      await executive.run();
      return success(null);
    },
    'setup.setTheme': (r, [theme]: [string]) => {
      r.repo.setPreference('theme', theme);
      return success(null);
    },
    'setup.setSidebar': (r, [collapsed]: [boolean]) => {
      r.repo.setPreference('sidebarCollapsed', collapsed ? '1' : '0');
      return success(null);
    },
    'setup.setSubfolder': (r, [name]: [string]) => {
      if (r.repo.getPreference('teamFolder') === null) return failure('NoTeamFolder');
      // Hallazgo (b), decisión 2026-12-11: las copias ya publicadas se mueven a la subcarpeta nueva. Si no se sabe
      // dónde estaban (subcarpeta que falta tras reconstruir, T032), no se mueven: publicarlas en otro sitio
      // dejaría un choque consigo mismas; solo se publica lo pendiente, como antes.
      const previous =
        r.repo.getPreference(SUBFOLDER_MISSING) === '1' ? undefined : r.repo.getPreference('subfolder');
      r.repo.setPreference('subfolder', name);
      r.repo.setPreference(SUBFOLDER_MISSING, '');
      if (previous === undefined) r.publisher.retryPending();
      else
        r.publisher.moveFrom({ teamFolder: r.repo.getPreference('teamFolder') ?? '', subfolder: previous });
      return success(null);
    },
    'projects.list': (r) => success(r.service.list()),
    'projects.proposeId': (r) => {
      const folder = teamFolderOf(r);
      if (folder === null) return failure('NoTeamFolder');
      const ids = createIdService({ repo: r.repo, readCopies: () => readPublishedIds(folder) });
      return fromService(ids.proposeId());
    },
    'projects.create': (r, [id, general, plant]: [string, unknown, boolean?]) =>
      fromService(r.service.create(id, general, plant)),
    'projects.get': (r, [id]: [string]) => {
      const project = r.service.get(id);
      return project === null ? failure('NotFound') : success(project);
    },
    'projects.update': (r, [id, sec, rows]: [string, never, unknown]) =>
      fromService(r.service.update(id, sec, rows)),
    'projects.reassignId': (r, [oldId, newId]: [string, string]) =>
      fromService(r.service.reassignId(oldId, newId)),
    'projects.delete': (r, [id]: [string]) => {
      const result = r.service.delete(id);
      return !result.ok && result.code === 'CannotWrite'
        ? failure(
            'CannotWrite',
            'No se pudo retirar la copia publicada del proyecto. Revise que la carpeta del equipo esté disponible y vuelva a intentarlo; no se eliminó nada.',
          )
        : fromService(result);
    },
    'drafts.save': (r, [key, values]: [string, Record<string, unknown>]) => {
      const size = JSON.stringify(values).length;
      if (isScheduleDraft(key)) {
        if (size > MAX_SCHEDULE_DRAFT_CHARS)
          return failure('DraftTooLarge', 'El borrador es demasiado grande para guardarse (más de 2 MB).');
      } else if (isTransferDraft(key) || isPlantDraft(key)) {
        if (size > MAX_TRANSFER_DRAFT_CHARS)
          return failure('DraftTooLarge', 'El borrador es demasiado grande para guardarse (más de 1 MB).');
      } else if (size > MAX_DRAFT_CHARS) return failure('DraftTooLarge');
      r.repo.saveDraft(key, values);
      return success(null);
    },
    'drafts.get': (r, [key]: [string]) => success(r.repo.getDraft(key)),
    'drafts.discard': (r, [key]: [string]) => {
      r.repo.discardDraft(key);
      return success(null);
    },
    'params.get': (r) => success(readTeamParams(teamFolderOf(r))),
    'params.save': (r, [params]: [TeamParams]) =>
      fromService(saveTeamParams(teamFolderOf(r), params, author, now())),
    'export.toExcel': async (r, [id]: [string]) => {
      const project = r.repo.get(id);
      if (project === null) return failure('NotFound');
      const destination = await dialogs.chooseSavePath(`${id}.xlsx`, exportStartFolder(r));
      if (destination === null) return failure('Cancelled');
      const read = readTeamParams(teamFolderOf(r));
      return fromService(
        await exportProjectToXlsx(
          project,
          {
            currentParams: read.params,
            paramsSource: read.source,
            author,
            generatedAt: now(),
            plantPort: energyPlantPort,
          },
          destination,
        ),
      );
    },
    'recovery.scan': (r) => fromService(recoveryOf(r).scan()),
    'recovery.apply': (r, [ids, replace]: [string[], string[]]) =>
      fromService(recoveryOf(r).apply(ids, replace)),
    'portfolio.load': async (r) => {
      const configured = r.repo.getPreference('teamFolder');
      if (configured === null || configured === '') return failure('NoTeamFolder');
      if (!isDirectory(configured)) return failure('Unavailable');
      return success(await loadTeamPortfolio(configured));
    },
    'portfolio.exportPdf': (_r, [request]: [PdfRequest]) =>
      preview(`Tablero-${PDF_TABS[request.tab]}-${request.cutoff}.pdf`, () =>
        options.printPdf({ landscape: true }),
      ),
    'pdf.save': async (_r, [{ id }]: [{ id: string }]) => {
      const held = pendingPdf;
      if (held === null || held.id !== id) return failure('PdfGone');
      const destination = await dialogs.choosePdfPath(held.name);
      if (destination === null) return success({ saved: false });
      try {
        await writeFile(destination, held.pdf);
      } catch {
        // Destino abierto en otro programa o sin permiso: sin ruta ni error crudo (CR-27).
        return failure('PdfNotSaved');
      }
      if (pendingPdf === held) pendingPdf = null;
      return success({ saved: true });
    },
    'pdf.discard': (_r, [{ id }]: [{ id: string }]) => {
      if (pendingPdf?.id === id) pendingPdf = null;
      return success(null);
    },
    'report.saveHtml': async (_r, [request]: [z.infer<typeof reportRequest>]) => {
      const destination = await dialogs.chooseHtmlPath(`${request.name}.html`);
      if (destination === null) return success({ saved: false });
      try {
        await writeFile(destination, buildHtmlReport(request.content), 'utf8');
      } catch {
        return failure('ReportNotSaved');
      }
      return success({ saved: true });
    },
    // Reporte del Portafolio (CR-16, CR-17): el ejecutivo, con el corte y los filtros de la pestaña. En PDF sale su
    // versión fija, porque la ventana del PDF no ejecuta guiones.
    'report.portfolio': async (r, [args]: [z.infer<typeof portfolioReportRequest>]) => {
      const folder = teamFolderOf(r);
      if (folder === null) return failure('NoTeamFolder');
      const loaded = await loadTeamPortfolio(folder);
      const { includeClosed, ...filters } = args.filters;
      const data = buildExecutiveData(loaded.projects, {
        cutoff: args.cutoff,
        filters: { ...filters, readyToSign: false },
        includeClosed,
        generatedLabel: reportStamp(new Date(now())),
      });
      const filtersText = boardFiltersText({ ...filters, readyToSign: false }, includeClosed)
        .filter((x) => x !== null)
        .join(' · ');
      if (filtersText !== '') data.filtersText = filtersText;
      const build = args.format === 'pdf' ? buildExecutivePrint : buildExecutiveReport;
      // Sin filtros, el HTML conserva el nombre del publicado. Una copia filtrada lleva otro, para que nadie
      // reemplace con ella el reporte del equipo. Con un corte distinto de hoy, igual. El PDF lleva el corte, como
      // los demás.
      const published = EXECUTIVE_REPORT_FILE.replace(/\.html$/, '');
      const base = `${published}${filtersText === '' ? '' : ' (filtrado)'}`;
      const past = filtersText === '' && args.cutoff !== today() ? ` (corte ${args.cutoff})` : '';
      const name = args.format === 'pdf' ? `${base}-${args.cutoff}` : `${base}${past}`;
      return deliverReport(args.format, name, build(data));
    },
    // Reporte de Proyecto (reportes-gerencia, CR-12, CR-17): sale de la carpeta del equipo, como el Tablero.
    'report.project': async (r, [args]: [z.infer<typeof projectReportRequest>]) => {
      const folder = teamFolderOf(r);
      if (folder === null) return failure('NoTeamFolder');
      const loaded = await loadTeamPortfolio(folder);
      const project = loaded.projects.find((p) => p.key === args.key);
      if (project === undefined) return failure('NotFound');
      const html = buildProjectReport(
        buildProjectReportData(project, {
          cutoff: args.cutoff,
          generatedLabel: reportStamp(new Date(now())),
        }),
      );
      // La clave viene de un archivo del equipo: al nombre solo pasan letras, números y guiones.
      const name = `${project.key.replace(/[^\p{L}\p{N}-]+/gu, '-')}-proyecto-${args.cutoff}`;
      return deliverReport(args.format, name, html);
    },
    // Reporte de Riesgos (CR-13): los mismos filtros que la pestaña.
    'report.risks': async (r, [args]: [z.infer<typeof risksReportRequest>]) => {
      const folder = teamFolderOf(r);
      if (folder === null) return failure('NoTeamFolder');
      const loaded = await loadTeamPortfolio(folder);
      const { format, ...options } = args;
      const data = buildRisksReportData(loaded.projects, {
        ...options,
        filters: { ...args.filters, readyToSign: false },
        includeClosed: args.filters.includeClosed,
        generatedLabel: reportStamp(new Date(now())),
      });
      return deliverReport(format, `riesgos-${args.cutoff}`, buildRisksReport(data));
    },
    // Reporte de Hitos y beneficios (CR-14).
    'report.milestones': async (r, [args]: [z.infer<typeof milestonesReportRequest>]) => {
      const folder = teamFolderOf(r);
      if (folder === null) return failure('NoTeamFolder');
      const loaded = await loadTeamPortfolio(folder);
      const data = buildMilestonesReportData(loaded.projects, {
        cutoff: args.cutoff,
        benefitType: args.benefitType,
        filters: { ...args.filters, readyToSign: false },
        includeClosed: args.filters.includeClosed,
        generatedLabel: reportStamp(new Date(now())),
      });
      return deliverReport(args.format, `hitos-${args.cutoff}`, buildMilestonesReport(data));
    },
    // Reporte de Plantas (CR-15): la misma vista que la pestaña.
    'report.plants': async (r, [args]: [z.infer<typeof plantsReportRequest>]) => {
      const folder = teamFolderOf(r);
      if (folder === null) return failure('NoTeamFolder');
      const loaded = await loadTeamPortfolio(folder);
      const { manager, includeClosed } = args.filters;
      const view = plantsView(loaded.projects, {
        cutoff: args.cutoff,
        includeClosed,
        filters: { manager, ...args.plants },
      });
      const filtersText = [
        manager === null ? null : `Gerente: ${manager}`,
        args.plants.type === null ? null : `Tipo de planta: ${args.plants.type}`,
        args.plants.status === null ? null : `Estatus: ${args.plants.status}`,
        includeClosed ? 'con cerradas' : null,
      ]
        .filter((x) => x !== null)
        .join(' · ');
      const html = buildPlantsReport(view, {
        cutoff: args.cutoff,
        filtersText,
        openSheets: args.format === 'pdf',
        generatedLabel: reportStamp(new Date(now())),
      });
      return deliverReport(args.format, `plantas-${args.cutoff}`, html);
    },
    'teamFolder.problems': (r) => {
      const folder = teamFolderOf(r);
      return folder === null ? failure('NoTeamFolder') : success(problemsOf(folder, r.repo.listIds()));
    },
    // Importación (plan pmo-importacion §3.1). `apply`, `undo` y `status` son síncronos: entre que el servicio arma
    // el registro de deshacer y `handle` sube la revisión no se intercala ninguna otra operación.
    'import.inspect': async (r, [args]: [{ target: string | null }]) =>
      fromImport(await r.importer.inspect(args)),
    'import.apply': (r, [args]: [Parameters<ImportService['apply']>[0]]) =>
      fromImport(r.importer.apply(args)),
    'import.undo': (r) => fromImport(r.importer.undo()),
    'import.status': (r) => fromImport(r.importer.status()),
    // Reporte ejecutivo del cronograma (reportes-gerencia, CR-01): HTML a un archivo, o el mismo HTML en PDF a la
    // vista previa. Usa lo guardado; el comentario no se guarda.
    'schedule.report': async (
      r,
      [args]: [{ projectId: string; format: 'html' | 'pdf'; comment: string }],
    ) => {
      const project = r.repo.getIgnoringTransfer(args.projectId);
      if (project === null) return failure('NotFound');
      const cutoff = cutoffOf(project.schedule, today());
      const steps =
        project.plant === null
          ? null
          : energyPlantPort
              .digest(project.plant, { location: project.general.location })
              .steps.map(({ n, name }) => ({ n, name }));
      const html = buildScheduleReport({
        projectId: project.id,
        name: project.general.name,
        comment: args.comment,
        generatedLabel: reportStamp(new Date(now())),
        data: buildScheduleReportData({
          schedule: project.schedule,
          history: project.history ?? [],
          cutoff,
          steps,
        }),
      });
      const name = `${project.id}-cronograma-${cutoff}`;
      if (args.format === 'pdf')
        return preview(`${name}.pdf`, () => options.renderPdf(html, { landscape: true }));
      const destination = await dialogs.chooseHtmlPath(`${name}.html`);
      if (destination === null) return success({ saved: false });
      try {
        await writeFile(destination, html, 'utf8');
      } catch {
        return failure('ReportNotSaved');
      }
      return success({ saved: true });
    },
    'schedule.exportExcel': async (r, [id]: [string]) => {
      const project = r.repo.get(id);
      if (project === null) return failure('NotFound');
      const destination = await dialogs.chooseSavePath(`${id}-cronograma.xlsx`, exportStartFolder(r));
      if (destination === null) return success({ saved: false });
      const read = readTeamParams(teamFolderOf(r));
      const exported = await exportScheduleToXlsx(
        project,
        { currentParams: read.params, paramsSource: read.source, author, generatedAt: now(), today: today() },
        destination,
      );
      // Destino abierto en otro programa o sin permiso: el texto aprobado, sin ruta.
      return exported.ok ? success({ saved: true }) : failure('CannotWrite');
    },
    // Excel del Levantamiento (CA-18): la plantilla oficial llena; no cambia la base ni la revisión de datos.
    'plant.exportExcel': async (r, [id]: [string]) => {
      const project = r.repo.get(id);
      if (project === null) return failure('NotFound');
      if (project.plant === null) return failure('NotAPlant');
      const destination = await dialogs.chooseSavePath(`${id}-levantamiento.xlsx`, exportStartFolder(r));
      if (destination === null) return success({ saved: false });
      try {
        const book = await buildPlantWorkbook(project.plant, project.general, {
          projectId: id,
          author,
          now: now(),
        });
        await writeFile(destination, book);
      } catch {
        // Destino abierto en otro programa o sin permiso: el texto aprobado, sin ruta.
        return failure('CannotWrite');
      }
      return success({ saved: true });
    },
    // Transferencia y cierre (plan pmo-transferencia-cierre §3.3). El principal lee el proyecto de la base: el renderer
    // solo manda el ID (y el acta); nunca una ruta ni datos. Ninguna cambia la base ni la revisión de datos.
    'transfer.exportExcel': async (r, [id]: [string]) => {
      const project = r.repo.get(id);
      if (project === null) return failure('NotFound');
      if (project.transfer === null) return failure('NotStarted');
      const destination = await dialogs.chooseSavePath(`${id}-transferencia.xlsx`, exportStartFolder(r));
      if (destination === null) return success({ saved: false });
      try {
        const book = await buildTransferWorkbook(project, project.transfer, {
          today: today(),
          author,
          now: now(),
        });
        await writeFile(destination, book);
      } catch {
        // Destino abierto en otro programa o sin permiso: el texto aprobado, sin ruta.
        return failure('CannotWrite');
      }
      return success({ saved: true });
    },
    'transfer.exportPdf': (r, [args]: [{ projectId: string; act: 'transferencia' | 'final' }]) => {
      const project = r.repo.get(args.projectId);
      if (project === null) return failure('NotFound');
      if (project.transfer === null) return failure('NotStarted');
      const name = args.act === 'transferencia' ? 'acta-transferencia' : 'acta-aceptacion-final';
      return preview(`${args.projectId}-${name}.pdf`, () =>
        options.printPdf({ landscape: args.act === 'transferencia' }),
      );
    },
    // Importar el cronograma (T348). `apply` es síncrono, como `import.apply`: `handle` sube la revisión solo si
    // `value.applied`. El renderer lleva solo el token; nunca ve la ruta ni el libro.
    'scheduleImport.inspect': async (r, [args]: [{ projectId: string }]) =>
      fromScheduleImport(await r.scheduleImporter.inspect(args)),
    'scheduleImport.apply': (r, [args]: [{ token: string; confirmed: boolean }]) =>
      fromScheduleImport(r.scheduleImporter.apply(args)),
  };

  /**
   * Base dañada (T026): aparta `pulse.db` con la fecha en el nombre (nunca se borra), crea una nueva y guarda la
   * carpeta del equipo. La carpeta se pide antes de mover nada: si la persona cancela, todo queda como estaba.
   * Después, `recovery.scan`/`recovery.apply` traen los proyectos desde las copias publicadas.
   */
  const rename = options.rename ?? renameSync;

  /**
   * Aparta `pulse.db`, `-wal` y `-shm` con un nombre fechado libre para los tres (en Windows renombrar sobrescribe).
   * Todo o nada: si un renombrado falla, lo ya movido vuelve a su nombre en orden inverso. Un `-wal` separado de su
   * base se descartaría al abrir una base nueva, y con él las últimas transacciones.
   */
  const archive = (dbPath: string): { ok: true; name: string } | { ok: false; result: Result } => {
    const base = `${dbPath}.rota-${stampOf(now())}`;
    const taken = (name: string) => DB_FILES.some((suffix) => existsSync(name + suffix));
    let name = base;
    for (let n = 2; taken(name); n += 1) name = `${base}-${String(n)}`;

    const moved: [from: string, to: string][] = [];
    try {
      for (const suffix of DB_FILES) {
        if (!existsSync(dbPath + suffix)) continue;
        rename(dbPath + suffix, name + suffix);
        moved.push([dbPath + suffix, name + suffix]);
      }
      return { ok: true, name };
    } catch {
      const stuck: string[] = [];
      for (const [from, to] of moved.reverse()) {
        try {
          rename(to, from);
        } catch {
          stuck.push(path.basename(to));
        }
      }
      return {
        ok: false,
        result:
          stuck.length === 0
            ? failure('ArchiveFailed')
            : failure(
                'ArchiveFailed',
                `No se pudo apartar la base dañada por completo y no se pudo deshacer: ${stuck.join(', ')} quedó en la carpeta de datos con la fecha en el nombre. No se borró nada; cierre los programas que puedan tener la base abierta y vuelva a intentarlo.`,
              ),
      };
    }
  };

  /**
   * Nombre con el que se apartó la base dañada cuando el intento anterior creó una base nueva pero no pudo
   * actualizarla: esa `pulse.db` es nuestra y está vacía (nunca llegó a usarse), así que el reintento no la aparta.
   */
  let archivedBefore: string | null = null;

  /**
   * Base dañada (T026): aparta `pulse.db` con la fecha en el nombre (nunca se borra), crea una nueva y guarda la
   * carpeta del equipo. La carpeta se pide antes de mover nada: si la persona cancela, todo queda como estaba.
   * Después, `recovery.scan`/`recovery.apply` traen los proyectos desde las copias publicadas.
   * Solo con la base rota de verdad (`dbCause: 'corrupt'`, T031). Restaura también la subcarpeta propia desde las
   * copias publicadas; si no se puede saber, la marca como pendiente y no se publica hasta elegirla (T032).
   */
  const rebuild = async (): Promise<Result> => {
    // T031: una base más nueva o un fallo pasajero no se apartan; ni siquiera se pide la carpeta.
    if (dbCause === 'newerVersion') return failure('NewerDatabase');
    if (dbCause !== 'corrupt') return failure('TransientDatabase');
    const chosen = await dialogs.chooseFolder();
    // Mientras el diálogo estaba abierto, otro «Recuperar» pudo terminar: no se aparta la base nueva.
    if (ready !== null) return failure('DatabaseOk');
    if (chosen === null) return failure('Cancelled');
    if (!isDirectory(chosen)) return failure('NotAFolder');

    const dbPath = path.join(options.userDataDir, 'pulse.db');
    let archivedAs: string;
    if (archivedBefore !== null) {
      archivedAs = archivedBefore;
    } else {
      const archived = archive(dbPath);
      if (!archived.ok) return archived.result;
      archivedAs = archived.name;
    }

    let db: DatabaseSync | null = null;
    try {
      db = openDatabase(dbPath);
      const migrated = migrate(db, options.migrations ?? pmoMigrations);
      if (!migrated.ok) {
        db.close();
        archivedBefore = archivedAs;
        dbError = migrated.message;
        return failure('RebuildFailed');
      }
      ready = wire(db);
    } catch {
      if (db?.isOpen) db.close();
      dbError = 'No se pudo crear la base de datos nueva.';
      return failure('RebuildFailed');
    }
    archivedBefore = null;
    // T032: la subcarpeta se guarda antes que la carpeta del equipo; sin carpeta no se publica nada.
    const own = findOwnSubfolder(chosen, author);
    if (own === null) ready.repo.setPreference(SUBFOLDER_MISSING, '1');
    else ready.repo.setPreference('subfolder', own);
    ready.repo.setPreference('teamFolder', chosen);
    dbError = null;
    return success({ archivedAs });
  };

  /**
   * Carpeta donde abre el «Guardar como» de la exportación: la del equipo con su subcarpeta (de donde salen las
   * copias publicadas). Si no está disponible o no existe en disco, `undefined` y el diálogo abre donde siempre.
   */
  const exportStartFolder = (r: Ready): string | undefined => {
    const folder = teamFolderOf(r);
    if (folder === null || r.repo.getPreference(SUBFOLDER_MISSING) === '1') return undefined;
    const root = path.resolve(folder);
    const own = path.resolve(root, r.repo.getPreference('subfolder') ?? '.');
    const relative = path.relative(root, own);
    if (relative.startsWith('..') || path.isAbsolute(relative)) return undefined;
    if (isDirectory(own)) return own;
    return isDirectory(root) ? root : undefined; // la subcarpeta aún no existe: abre en la carpeta del equipo
  };

  const recoveryOf = (r: Ready) =>
    createRecovery({ repo: r.repo, author, teamFolder: () => teamFolderOf(r), plant: energyPlantPort });

  const getState = (): Result => {
    // «Reintentar» (T031): un fallo pasajero se vuelve a intentar al leer el estado, sin apartar nada.
    if (ready === null && dbCause === 'transient') open();
    if (ready === null)
      return success({
        teamFolderAvailable: false,
        theme: 'dark',
        sidebarCollapsed: false,
        author,
        appVersion: options.appVersion,
        dbState: 'MigrationFailed',
        dbError: dbError ?? MESSAGES.Unexpected,
        dbCause: dbCause ?? 'transient',
      });
    const folder = ready.repo.getPreference('teamFolder');
    const subfolder = ready.repo.getPreference('subfolder');
    return success({
      ...(folder === null ? {} : { teamFolder: folder }),
      ...(subfolder === null || subfolder === '' ? {} : { subfolder }),
      ...(ready.repo.getPreference(SUBFOLDER_MISSING) === '1' ? { subfolderMissing: true } : {}),
      teamFolderAvailable: folder !== null && isDirectory(folder),
      theme: ready.repo.getPreference('theme') === 'light' ? 'light' : 'dark',
      sidebarCollapsed: ready.repo.getPreference('sidebarCollapsed') === '1',
      executiveReport: ready.repo.getPreference(EXECUTIVE_PREFERENCE) === '1',
      executiveReportFailed: executive.failed(),
      author,
      appVersion: options.appVersion,
      dbState: 'ok',
    });
  };

  return {
    async handle(operation, args) {
      if (!isOperation(operation))
        return failure('UnknownOperation', `La operación «${operation}» no existe.`);
      const parsed = ARGS[operation].safeParse(args);
      if (!parsed.success)
        return failure('InvalidArgs', `Datos no válidos para «${operation}». No se hizo ningún cambio.`);
      try {
        if (operation === 'setup.getState') return getState();
        let result: Result;
        if (operation === 'recovery.rebuild')
          result = ready === null ? await rebuild() : failure('DatabaseOk');
        else if (ready === null)
          return failure('DatabaseUnavailable', `La base de datos local no se pudo abrir: ${dbError ?? ''}`);
        else result = await handlers[operation](ready, parsed.data as never);
        // Único escritor de la revisión (plan §3.1): una vez, tras la respuesta, solo si cambió datos.
        if (changedData(operation, result)) {
          dataRevision += 1;
          // Tras publicar el cambio, el reporte ejecutivo se pone al día (si este equipo lo publica); no espera.
          void executive.run();
        }
        return result;
      } catch (error) {
        // Un documento guardado (transferencia o Levantamiento) no se pudo leer: error tipado, con el motivo en español.
        if (error instanceof TransferUnreadableError || error instanceof PlantUnreadableError) {
          if (DATA_CHANGING_OPERATIONS.includes(operation)) dataRevision += 1;
          return failure(error.code, error.message);
        }
        // Lanzó a medias: pudo haber confirmado datos antes de lanzar (p. ej. `projects.create` escribe y luego
        // recalcula). Ante la duda, una operación de datos sube la revisión: invalida vista previa y deshacer abiertos
        // (PreviewStale/UndoStale) en vez de dejar que pisen lo que quizá cambió. Los `Unexpected` que devuelve el
        // propio servicio de importación no suben: los devuelve sin haber confirmado nada.
        if (DATA_CHANGING_OPERATIONS.includes(operation)) dataRevision += 1;
        // Un `Unexpected` de importación dice lo mismo venga del servicio o de aquí (página G1).
        return operation.startsWith('import.') || operation.startsWith('scheduleImport.')
          ? failure('Unexpected', ERROR_TEXTS.Unexpected)
          : failure('Unexpected');
      }
    },

    retryPending() {
      // Corre en un temporizador del proceso principal: nunca debe lanzar.
      try {
        if (ready === null) return { published: [], pending: [] };
        const outcome = ready.publisher.retryPending();
        void executive.run();
        return outcome;
      } catch {
        return { published: [], pending: [] };
      }
    },

    close() {
      if (ready?.db.isOpen) ready.db.close();
    },
  };
}
