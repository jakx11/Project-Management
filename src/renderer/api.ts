import type { ProjectView, ProjectSummary } from '../modules/pmo/main/service';
import type { ReportContent } from '../shared/report';
import type { ApplyResult, RecoveryFailure, ScanResult } from '../modules/pmo/main/recovery';
import type { TeamParamsRead } from '../modules/pmo/main/params';
import type { BookSection, Section, SectionRows } from '../modules/pmo/model';
import type { HealthStatus, TeamParams } from '../modules/pmo/domain/types';
import type { LevelFilter } from '../modules/pmo/portfolio/aggregate-types';
import type { LoadResult } from '../modules/pmo/portfolio/model';
import type {
  DiffLine,
  ImportAction,
  ImportErrorCode,
  ImportMode,
  ImportPreview,
  ImportResult,
  ImportStatus,
  Line,
  Notice,
  ProjectPreview,
  ProjectState,
  Selection,
} from '../modules/pmo/import/types';
import type { UndoResult } from '../modules/pmo/import/service';
import type { ScheduleImportPreview, ScheduleImportResult } from '../modules/pmo/schedule-import/types';
import type { PulseApi } from '../preload/api';
import type { IpcResult } from '../shared/ipc/channels';

// Cliente tipado de `window.pulse` para la interfaz. El preload devuelve `IpcResult<unknown>`; aquí cada
// operación recibe el tipo de su respuesta (plan §3.2). Solo tipos: la validación real vive en el proceso principal.

export type Result<T> = IpcResult<T>;

export interface SetupState {
  teamFolder?: string;
  subfolder?: string;
  teamFolderAvailable: boolean;
  theme: 'dark' | 'light';
  /** La persona escondió la barra lateral (se recuerda por persona, como el tema). */
  sidebarCollapsed: boolean;
  /** Este equipo publica el reporte ejecutivo en la carpeta del equipo (apagado al instalar). */
  executiveReport?: boolean;
  /** La última escritura del reporte ejecutivo falló; la app reintenta sola. */
  executiveReportFailed?: boolean;
  author: string;
  /** Versión de la app empaquetada (la lee el proceso principal). */
  appVersion: string;
  dbState: 'ok' | 'MigrationFailed';
  dbError?: string;
  /**
   * Con `MigrationFailed`, por qué (T031): solo `corrupt` ofrece «Recuperar mis proyectos» (apartar la base);
   * `newerVersion` pide actualizar la app y `transient` ofrece reintentar. Sin causa, no se ofrece reconstruir.
   */
  dbCause?: 'corrupt' | 'newerVersion' | 'transient';
  /** Al reconstruir la base no se pudo saber la subcarpeta propia (T032): hay que elegirla antes de publicar. */
  subfolderMissing?: boolean;
}

export interface FolderProblem {
  file: string;
  reason: string;
  /** Si el archivo repite el ID de otra copia, cuál es. */
  duplicateId?: string;
}

/** Lo que la interfaz ve de un proyecto abierto: datos, cálculo, avisos y estado de publicación. */
export type {
  ProjectView,
  ProjectSummary,
  ScanResult,
  ApplyResult,
  RecoveryFailure,
  TeamParamsRead,
  BookSection,
  Section,
  SectionRows,
  TeamParams,
  LoadResult,
  DiffLine,
  ImportAction,
  ImportErrorCode,
  ImportMode,
  ImportPreview,
  ImportResult,
  ImportStatus,
  Line,
  Notice,
  ProjectPreview,
  ProjectState,
  Selection,
  UndoResult,
};

/** Lo que el Tablero pide imprimir (T119): pestaña visible, filtros activos y fecha de corte `AAAA-MM-DD`. */
export interface PdfRequest {
  tab: 'portafolio' | 'proyecto' | 'riesgos' | 'hitos' | 'plantas' | 'datos';
  /** Los filtros propios de la pestaña Plantas. */
  plants?: { type: string | null; status: 'Rojo' | 'Ámbar' | 'Verde' | null };
  filters: {
    file: string | null;
    manager: string | null;
    projectType: string | null;
    level: LevelFilter | null;
    health: HealthStatus | null;
    includeClosed: boolean;
  };
  cutoff: string;
}

/** Un PDF ya generado, a la espera de que la persona lo guarde (spec cambios-2-4). `id` sirve una sola vez. */
export interface PdfDocument {
  id: string;
  /** Nombre sugerido del archivo. */
  name: string;
  pdf: Uint8Array;
}

export interface PortfolioReportRequest {
  cutoff: string;
  filters: PdfRequest['filters'];
}

export interface RisksReportRequest {
  cutoff: string;
  filters: PdfRequest['filters'];
  status: 'vigentes' | 'cerrados' | 'todos';
  level: 'Alto' | 'Medio' | 'Bajo' | null;
}

export interface MilestonesReportRequest {
  cutoff: string;
  filters: PdfRequest['filters'];
  benefitType: string | null;
}

export interface PlantsReportRequest {
  cutoff: string;
  filters: PdfRequest['filters'];
  plants: NonNullable<PdfRequest['plants']>;
}

export interface Client {
  /** Reporte HTML (spec cambios-2-4, CR-12): el principal arma el archivo y pide dónde guardarlo. */
  report: {
    saveHtml(args: { name: string; content: ReportContent }): Promise<Result<{ saved: boolean }>>;
    /** Reporte ejecutivo del Portafolio con el corte y los filtros del Tablero. */
    portfolio(args: PortfolioReportRequest & { format: 'html' }): Promise<Result<{ saved: boolean }>>;
    portfolio(args: PortfolioReportRequest & { format: 'pdf' }): Promise<Result<PdfDocument>>;
    /**
     * Reporte de un proyecto del Tablero. `html` pide dónde guardarlo (`{ saved }`); `pdf` devuelve el documento para
     * la vista previa. Errores: `NoTeamFolder`, `NotFound`, `ReportNotSaved`, `PdfFailed`.
     */
    project(args: { key: string; cutoff: string; format: 'html' }): Promise<Result<{ saved: boolean }>>;
    project(args: { key: string; cutoff: string; format: 'pdf' }): Promise<Result<PdfDocument>>;
    /** Reporte de Riesgos con los filtros del Tablero y los de la pestaña. */
    risks(args: RisksReportRequest & { format: 'html' }): Promise<Result<{ saved: boolean }>>;
    risks(args: RisksReportRequest & { format: 'pdf' }): Promise<Result<PdfDocument>>;
    milestones(args: MilestonesReportRequest & { format: 'html' }): Promise<Result<{ saved: boolean }>>;
    milestones(args: MilestonesReportRequest & { format: 'pdf' }): Promise<Result<PdfDocument>>;
    plants(args: PlantsReportRequest & { format: 'html' }): Promise<Result<{ saved: boolean }>>;
    plants(args: PlantsReportRequest & { format: 'pdf' }): Promise<Result<PdfDocument>>;
  };
  /** Guardar o descartar el PDF que se está viendo. Cancelar el cuadro = `{ saved: false }` y sigue disponible. */
  pdf: {
    save(args: { id: string }): Promise<Result<{ saved: boolean }>>;
    discard(args: { id: string }): Promise<Result<null>>;
  };
  setup: {
    getState(): Promise<Result<SetupState>>;
    chooseTeamFolder(): Promise<Result<string>>;
    setTheme(theme: 'dark' | 'light'): Promise<Result<null>>;
    setSidebar(collapsed: boolean): Promise<Result<null>>;
    setSubfolder(name: string): Promise<Result<null>>;
    /** Enciende o apaga que este equipo publique el reporte ejecutivo en la carpeta del equipo. */
    setExecutiveReport(on: boolean): Promise<Result<null>>;
  };
  projects: {
    list(): Promise<Result<ProjectSummary[]>>;
    proposeId(): Promise<Result<string>>;
    /** `plant: true` crea una planta, con su Levantamiento inicial. */
    create(id: string, general: unknown, plant?: boolean): Promise<Result<ProjectView>>;
    get(id: string): Promise<Result<ProjectView>>;
    update(id: string, section: Section, rows: unknown): Promise<Result<ProjectView>>;
    reassignId(oldId: string, newId: string): Promise<Result<null>>;
    delete(id: string): Promise<Result<null>>;
  };
  drafts: {
    save(key: string, values: Record<string, unknown>): Promise<Result<null>>;
    get(key: string): Promise<Result<Record<string, unknown> | null>>;
    discard(key: string): Promise<Result<null>>;
  };
  params: {
    get(): Promise<Result<TeamParamsRead>>;
    save(params: TeamParams): Promise<Result<null>>;
  };
  export: { toExcel(id: string): Promise<Result<string>> };
  recovery: {
    scan(): Promise<Result<ScanResult>>;
    /** Lo recuperado y lo que falló, cada fallo con su motivo en español (hallazgo (c), 2026-12-11). */
    apply(ids: string[], replace: string[]): Promise<Result<ApplyResult>>;
    /** Base rota (`dbCause: 'corrupt'`): aparta `pulse.db` con la fecha, crea una nueva y pide la carpeta del equipo. */
    rebuild(): Promise<Result<{ archivedAs: string }>>;
  };
  teamFolder: { problems(): Promise<Result<FolderProblem[]>> };
  portfolio: {
    /** Lee la carpeta del equipo (solo lectura). Errores: `NoTeamFolder` y `Unavailable`. Sin proyectos = resultado vacío. */
    load(): Promise<Result<LoadResult>>;
    /**
     * Genera el PDF de la pestaña visible, en horizontal, para verlo antes de guardarlo; un fallo es un error con
     * mensaje en español sin ruta técnica.
     */
    exportPdf(request: PdfRequest): Promise<Result<PdfDocument>>;
  };
  /**
   * Importar desde Excel (plan pmo-importacion §3.1). El cuadro de archivos y la lectura son del proceso principal:
   * la interfaz nunca manda una ruta ni el contenido del libro, solo el token de la vista previa y qué hacer con cada
   * proyecto. Errores con código (`ImportErrorCode`) y mensaje en español.
   */
  import: {
    /** `target: null` = «Nuevo proyecto»; un ID = completar ese proyecto. Cancelar el cuadro = `{ canceled: true }`. */
    inspect(args: { target: string | null }): Promise<Result<ImportPreview | { canceled: true }>>;
    apply(args: {
      token: string;
      selections: Selection[];
      continueOnFailure: boolean;
    }): Promise<Result<ImportResult>>;
    undo(): Promise<Result<UndoResult>>;
    /** Solo lectura: si se puede ofrecer «Deshacer importación». */
    status(): Promise<Result<ImportStatus>>;
  };
  /** Exportar el cronograma de un proyecto (plan pmo-cronograma §3.2). Cancelar el cuadro = `{ saved: false }`. */
  schedule: {
    exportExcel(projectId: string): Promise<Result<{ saved: boolean }>>;
    /**
     * Reporte ejecutivo del cronograma. `html` pide dónde guardarlo (`{ saved }`); `pdf` devuelve el documento para
     * la vista previa. Errores: `NotFound`, `ReportNotSaved`, `PdfFailed`.
     */
    report(args: { projectId: string; format: 'html'; comment: string }): Promise<Result<{ saved: boolean }>>;
    report(args: { projectId: string; format: 'pdf'; comment: string }): Promise<Result<PdfDocument>>;
  };
  /** Importar el cronograma desde un libro Excel (el cuadro y la lectura son del proceso principal; sin rutas). */
  scheduleImport: {
    inspect(args: { projectId: string }): Promise<Result<ScheduleImportPreview | { canceled: true }>>;
    apply(args: { token: string; confirmed: boolean }): Promise<Result<ScheduleImportResult>>;
  };
  /** Exportar el Levantamiento de una planta (CA-18). Cancelar el cuadro = `{ saved: false }`. */
  plant: { exportExcel(projectId: string): Promise<Result<{ saved: boolean }>> };
  /** Exportar la transferencia (plan pmo-transferencia-cierre §3.3). Errores: `NotFound`, `NotStarted` (sin transferencia guardada), `CannotWrite`, `PdfFailed`. */
  transfer: {
    exportExcel(projectId: string): Promise<Result<{ saved: boolean }>>;
    /** El acta de transferencia sale horizontal A4; la de aceptación final, vertical A4. */
    exportPdf(args: { projectId: string; act: 'transferencia' | 'final' }): Promise<Result<PdfDocument>>;
  };
}

/** `window.pulse` ya tiene la forma de `Client`; esto solo le pone los tipos de cada respuesta. */
export const clientOf = (api: PulseApi): Client => api as unknown as Client;
