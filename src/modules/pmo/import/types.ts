// Contrato de la importación desde Excel (plan pmo-importacion §3.1–§3.4 y §4; T205). Solo tipos: los comparten el
// núcleo puro, el servicio del proceso principal y, como DTO de texto, la interfaz. Las reglas de fusión viven en la
// página vinculante `02-DOCS/wiki/pmo/importacion-excel.md`.
import type { BookSection as Section, Project, SectionRows } from '../model';
import type { ProjectContent } from '../portfolio/model';

/** ID de proyecto de la app (`P-###`). */
export type ProjectId = string;

/** `create`: «Nuevo proyecto → Importar»; `{ complete }`: completar ese proyecto de la app. */
export type ImportMode = 'create' | { complete: ProjectId };

export type ImportAction = 'create' | 'complete' | 'newId';

/** Qué hacer con un proyecto del libro (`sourceId` único dentro de una llamada). */
export interface Selection {
  sourceId: string;
  action: ImportAction;
}

export type ProjectState = 'new' | 'exists' | 'conflict' | 'invalid' | 'upToDate';

/** Una línea de la vista previa: el valor ya llega como texto, recortado a 200 caracteres y con formato es-ES. */
export interface Line {
  section: Section;
  label: string;
  value: string;
}

export interface DiffLine {
  section: Section;
  label: string;
  app: string;
  book: string;
}

export interface Notice {
  kind: 'quality' | 'params' | 'dropped' | 'draft' | 'ids';
  text: string;
}

export interface ProjectPreview {
  sourceId: string;
  name: string;
  state: ProjectState;
  choices: ImportAction[];
  /** El ID que recibiría con `newId` (se recalcula al aplicar). */
  proposedId?: ProjectId;
  /** Solo en `invalid`. */
  reason?: string;
  /**
   * Cuántos datos trae cada sección del proyecto que se crearía: en `new` y `conflict`, y en `exists` cuando ofrece
   * `newId` (lo que haría «Crear con ID nuevo»). No está en `upToDate`, `invalid` ni en `exists` sin `newId`.
   */
  summary?: Record<Section, number>;
  fills: Line[];
  adds: Line[];
  differs: DiffLine[];
  notices: Notice[];
  /**
   * Solo si es `true`: lo mismo que `ImportPlan.draftBlocked`. El detalle decide por esta marca y no por `notices`,
   * que se recorta a 200 y podría no traer el aviso `draft` (misma regla que `ImportPreview.draftBlocked`).
   */
  draftBlocked?: true;
  /** Cuántas líneas no se listaron en cada grupo (tope de 200). */
  truncated: { fills: number; adds: number; differs: number; notices: number };
}

export interface ImportPreview {
  token: string;
  /** Solo el nombre del archivo, nunca la ruta. */
  file: string;
  mode: ImportMode;
  bookWarnings: string[];
  projects: ProjectPreview[];
  nothingToImport: boolean;
  /**
   * Cuántos proyectos del libro tienen alguna sección que no se importa por un borrador sin guardar (reservas T238).
   * Con `nothingToImport` y más de 0, la pantalla dice que hay borradores en vez de «Nada que importar».
   */
  draftBlocked: number;
}

/** Plan de un proyecto del libro: lo que se muestra y lo que se escribiría, ya validado (§3.3). */
export interface ImportPlan {
  sourceId: string;
  state: ProjectState;
  choices: ImportAction[];
  /** Sin token: lo añade el servicio. */
  preview: ProjectPreview;
  /** El proyecto entero listo para crear; `null` si no se puede crear. */
  create: SectionRows | null;
  /** Secciones enteras fusionadas y las previas; `null` si el ID no es de la app. */
  complete: { sections: Partial<SectionRows>; before: Partial<SectionRows> } | null;
  proposedId: ProjectId | null;
  /**
   * Al completar, alguna sección que cambiaría no se toca porque tiene un borrador sin guardar (aviso `draft`). Se
   * guarda aquí porque los avisos de la vista previa se recortan a 200 y el aviso podría no llegar.
   */
  draftBlocked: boolean;
}

export type ImportWrite =
  | { kind: 'create'; id: ProjectId; data: SectionRows }
  | { kind: 'complete'; id: ProjectId; sections: Partial<SectionRows>; before: Partial<SectionRows> };

export interface ImportResult {
  applied: {
    sourceId: string;
    id: ProjectId;
    kind: 'created' | 'completed';
    filled: number;
    added: number;
    publication: 'Publicado' | 'Pendiente de publicar';
  }[];
  failed: { sourceId: string; reason: string }[];
  /**
   * Con `continueOnFailure = false` y algún fallo: los `sourceId` válidos que quedaron sin escribir porque el lote no
   * se escribió (en el orden de la selección). Vacío en cualquier otro caso. Texto del resumen: `notAppliedSummary`.
   */
  notApplied: string[];
  undoAvailable: boolean;
}

/** La única ranura en memoria entre `inspect` y `apply` (caduca a los 15 min). */
export interface ImportSession<C = ProjectContent[]> {
  token: string;
  mode: ImportMode;
  fileName: string;
  content: C;
  revision: number;
  expiresAt: number;
}

export interface UndoRecord {
  /** Qué importación lo dejó (T340): el almacén es uno para toda la app. */
  source: 'portafolio' | 'cronograma';
  revisionAfter: number;
  entries: (
    { kind: 'created'; id: ProjectId } | { kind: 'completed'; id: ProjectId; before: Partial<SectionRows> }
  )[];
}

export type ImportErrorCode =
  | 'NoTeamFolder'
  | 'NotXlsx'
  | 'FileTooBig'
  | 'Unreadable'
  | 'NoProjects'
  | 'ScheduleBook'
  | 'TransferBook'
  | 'TargetNotInBook'
  | 'TargetNotInApp'
  | 'PreviewExpired'
  | 'PreviewStale'
  | 'InvalidSelection'
  | 'NothingToUndo'
  | 'UndoStale'
  | 'CannotUnpublish'
  | 'Unexpected';

/**
 * `message`: el texto ya armado cuando lleva un valor: `Unreadable` (el motivo en español del lector),
 * `TargetNotInBook`, `TargetNotInApp` y `CannotUnpublish` (el ID del proyecto). El resto usa `ERROR_TEXTS` (`reasons.ts`).
 */
export type ImportOutcome<T> =
  { ok: true; value: T } | { ok: false; code: ImportErrorCode; message?: string };

export interface ImportStatus {
  /** `source`: qué importación hizo el cambio que se puede deshacer (el registro es uno para toda la app). */
  undo: { created: ProjectId[]; completed: ProjectId[]; source: 'portafolio' | 'cronograma' } | null;
}

/** Estado de la app que necesita `planImport` (§3.3): una sola lectura de la carpeta por `inspect`/`apply`. */
export interface AppView {
  /** Con sus siete secciones. */
  projects: Project[];
  folderIds: ReadonlySet<ProjectId>;
  /** Secciones con borrador sin guardar del proyecto. */
  draftSections(id: ProjectId): Section[];
}
