// Modelo unificado del Portafolio (plan §3.1 con las tres precisiones de T126). Solo tipos: los comparten el lector
// de libros, el adaptador de la copia JSON, la fusión y los agregados. El nivel, el puntaje, la salud y el riesgo
// NO van aquí: los calcula el dominio (`src/modules/pmo/domain/`).
import type {
  BenefitRecord,
  ClassificationData,
  ControlPointRecord,
  GeneralData,
  MilestoneRecord,
  RaidRecord,
  TestRecord,
} from '../model';
import type { PlantDigest, PlantReport } from '../../../shared/plant/types';
import type { KeyDate } from '../schedule/types';
import type { ScheduleDigest, VigenteSource } from '../schedule/vigentes';
import type { TransferDigest } from '../transfer/types';

/** Límites superiores (incluidos) de los puntajes 1 a 4 de Presupuesto (USD) y de Duración (meses). */
export interface Ranges {
  budget: [number, number, number, number];
  duration: [number, number, number, number];
}

/** De dónde salen los rangos: de las hojas del libro, de la copia publicada o los estándar del Anexo A. */
export type RangesSource = 'libro' | 'copia' | 'estándar';

/** De dónde salen los pesos: de la hoja Clasificación o Parámetros del libro, de la copia publicada o los estándar
 * del Anexo B (T203). */
export type WeightsSource = 'libro' | 'copia' | 'estándar';

export type SourceFormat = 'xlsx' | 'json';

export interface ProjectSource {
  /** Identifica el archivo del que salió; nunca una ruta técnica en pantalla. */
  file: string;
  label: string;
  author: string | null;
  /** Fecha-hora ISO de la lectura, para decidir cuál es «la más reciente». */
  updatedAt: string;
  format: SourceFormat;
}

/** Lo que aporta un proyecto, sea de un libro o de una copia JSON (sin su origen ni su clave mostrada). */
export interface ProjectContent {
  /** ID tal como viene en el archivo; nunca lleva sufijo. */
  sourceId: string;
  general: GeneralData;
  /** Las 8 calificaciones manuales, la lista de complejidad, `techForced` y las 4 anclas. */
  classification: ClassificationData;
  /** Los 10 pesos como fracción de 0 a 1, en el orden del Anexo B; suman 1. */
  weights: number[];
  weightsSource: WeightsSource;
  ranges: Ranges;
  rangesSource: RangesSource;
  controlPoints: ControlPointRecord[];
  milestones: MilestoneRecord[];
  raid: RaidRecord[];
  tests: TestRecord[];
  benefits: BenefitRecord[];
  /**
   * Lo que el cronograma aporta a hitos y % (T356; el Tablero no recibe las tareas). `null` en libros y en copias v1
   * (sus hitos y % son la referencia); en una copia v2, el digest de su cronograma, aunque no tenga tareas.
   */
  scheduleDigest: ScheduleDigest | null;
  /** Fechas clave del cronograma (solo en copias): las vencidas cuentan como hitos vencidos. */
  keyDates?: KeyDate[];
  /**
   * Solo en un proyecto ya resuelto (`resolveVigentes`): con qué corte y de dónde salieron sus hitos y su % (el
   * cronograma, o la referencia capturada a mano). Quien lo trae no se vuelve a resolver con el mismo corte.
   */
  vigentesSource?: { cutoff: string; milestones: VigenteSource; progress: VigenteSource | null };
  /** Avisos de calidad de este proyecto. */
  warnings: string[];
}

export interface PortfolioProject extends ProjectContent {
  /** ID mostrado: igual a `sourceId`, o con sufijo ·A/·B si está repetido. */
  key: string;
  source: ProjectSource;
  /** Lo que el Tablero muestra de la transferencia (T439). `null` sin transferencia, en libros y en copias v1 y v2. */
  transferDigest: TransferDigest | null;
  /** Motivo en español de una transferencia ilegible en una copia v3; el proyecto se muestra igual. */
  transferIssue: string | null;
  /** Resumen de la planta; ausente si el proyecto no es planta (libros y copias anteriores a la v4). */
  plantDigest?: PlantDigest;
  /** Datos de la planta para el reporte; ausente si no es planta o su Levantamiento es ilegible. */
  plantReport?: PlantReport;
  /** Motivo en español de un Levantamiento ilegible en una copia v4; el proyecto se muestra igual. */
  plantIssue?: string;
}

/** Qué trae un archivo de la carpeta: proyectos, o un libro de cronograma o de transferencia (se reconocen y no se muestran). */
export type FileKind = 'proyectos' | 'cronograma' | 'transferencia';

export interface FileInfo {
  file: string;
  kind: FileKind;
  label: string;
  author: string | null;
  updatedAt: string;
  format: SourceFormat;
  projectCount: number;
  idRange: [string, string] | null;
}

export interface LoadResult {
  projects: PortfolioProject[];
  files: FileInfo[];
  problems: { file: string; reason: string }[];
  /**
   * Avisos de la lectura que no pertenecen a un proyecto (hoja que falta, «última lectura correcta»). Los avisos de
   * calidad y de fusión de un proyecto están solo en `PortfolioProject.warnings`; nunca se repiten aquí.
   */
  warnings: string[];
}
