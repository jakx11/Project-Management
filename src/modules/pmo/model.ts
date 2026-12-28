// Datos capturados de un proyecto (paquete §3.1 + Patrocinador, Ubicación y «Ancla afectada»). Solo tipos:
// los comparten el proceso principal y la interfaz. Lo calculado (nivel, salud…) no vive aquí: lo deriva el
// dominio al leer.
import type { ProgressRecord } from './schedule/types';
import type { PlantDocument } from '../../shared/plant/types';
import type { BenefitType } from './domain/benefits';
import type { ControlPointNumber, CyberOtConformity, Decision } from './domain/control-points';
import type { MilestoneStatus, Severity, TestResult } from './domain/health';
import type { TechChecklist } from './domain/tech-checklist';
import type { RaidStatus, RaidType } from './domain/risk';
import type { AnchorName, Level, ManualFactor, Phase, Rating, TeamParams } from './domain/types';
import type { ScheduleData } from './schedule/types';
import type { TransferData } from './transfer/types';

export type ProjectStatus = 'Activo' | 'En pausa' | 'Cerrado';
export type PublicationStatus = 'Publicado' | 'Pendiente de publicar';

/** Modo de cronograma del proyecto (S7 de la 1.2): `con` = fechas e hitos salen del cronograma; `sin` = a mano. */
export type ScheduleMode = 'con' | 'sin';

/** Lo que lleva un proyecto que no usa el modo `sin` cronograma (y todo proyecto anterior a la 1.2). */
export const DEFAULT_SCHEDULE_FIELDS = {
  scheduleMode: 'con',
  actualStartDate: null,
  actualEndDate: null,
} as const satisfies Pick<GeneralData, 'scheduleMode' | 'actualStartDate' | 'actualEndDate'>;

export interface GeneralData {
  name: string;
  businessOwner: string | null;
  itBusinessPartner: string | null;
  projectManager: string | null;
  sponsor: string | null;
  location: string | null;
  phase: Phase | null;
  status: ProjectStatus | null;
  startDate: string | null;
  plannedEndDate: string | null;
  approvedBudgetUsd: number | null;
  executedBudgetUsd: number | null;
  scheduleProgressPct: number | null;
  pendingDecision: string | null;
  statusComment: string | null;
  projectType: string | null;
  /** Por defecto `con`; los proyectos anteriores a la 1.2 quedan en `con`. */
  scheduleMode: ScheduleMode;
  /** Inicio y fin reales del proyecto; solo se capturan en modo `sin` cronograma. */
  actualStartDate: string | null;
  actualEndDate: string | null;
}

export interface ClassificationData {
  /** `techComplexity` es el valor manual: solo cuenta si `techForced` (si no, el puntaje sale de la lista). */
  factors: Record<ManualFactor, Rating>;
  /** Lista de verificación de Complejidad tecnológica; `null` = sin evaluar. */
  techChecklist: TechChecklist | null;
  techForced: boolean;
  anchors: Record<AnchorName, Rating>;
}

export interface ControlPointRecord {
  n: ControlPointNumber;
  plannedDate: string | null;
  actualDate: string | null;
  decision: Decision;
  approver: string | null;
  cyberOtConformity: CyberOtConformity;
  notes: string | null;
}

export interface MilestoneRecord {
  milestoneId: string | null;
  name: string;
  owner: string | null;
  date: string | null;
  acceptanceCriteria: string | null;
  status: MilestoneStatus | null;
}

export interface RaidRecord {
  itemId: string | null;
  type: RaidType;
  description: string | null;
  probability: Rating;
  impact: Rating;
  affectedAnchor: AnchorName | null;
  owner: string | null;
  mitigation: string | null;
  triggerEvent: string | null;
  contingency: string | null;
  reviewDate: string | null;
  status: RaidStatus | null;
}

export interface TestRecord {
  testId: string | null;
  name: string;
  result: TestResult | null;
  severity: Severity | null;
  comment: string | null;
  /** Fecha programada de la prueba (2.4). */
  scheduledDate: string | null;
  /** Fecha en que se ejecutó (2.4). */
  executedDate: string | null;
}

export interface BenefitRecord {
  name: string;
  type: BenefitType | null;
  kpi: string | null;
  baseline: number | null;
  target: number | null;
  measurementDate: string | null;
  actual: number | null;
  status: string | null;
}

/** Cada sección se guarda entera y por separado (una transacción por sección). */
export interface SectionRows {
  general: GeneralData;
  classification: ClassificationData;
  controlPoints: ControlPointRecord[];
  milestones: MilestoneRecord[];
  raid: RaidRecord[];
  tests: TestRecord[];
  benefits: BenefitRecord[];
  /** Cronograma del proyecto (plan pmo-cronograma §3.1): tareas, fechas clave, línea base y fecha de corte. */
  schedule: ScheduleData;
  /** Transferencia y cierre (plan pmo-transferencia-cierre §3.1): `null` = el proyecto aún no la tiene. */
  transfer: TransferData | null;
  /** Levantamiento de Plantas Nuevas: `null` = no es planta. Opaco para el núcleo (constitución 10). */
  plant: PlantDocument | null;
}
export type Section = keyof SectionRows;
/** Las secciones del libro de portafolio de siempre: el cronograma y la transferencia tienen su propio libro. */
export type BookSection = Exclude<Section, 'schedule' | 'transfer' | 'plant'>;
export const BOOK_SECTIONS: readonly BookSection[] = [
  'general',
  'classification',
  'controlPoints',
  'milestones',
  'raid',
  'tests',
  'benefits',
];
export const SECTIONS: readonly Section[] = [...BOOK_SECTIONS, 'schedule', 'transfer', 'plant'];
/** Las secciones que lleva la copia publicada v2; la v3 sumará `transfer` (plan pmo-transferencia-cierre §3.5). */
export const COPY_SECTIONS: readonly Exclude<Section, 'transfer' | 'plant'>[] = [
  ...BOOK_SECTIONS,
  'schedule',
];

export interface Project extends SectionRows {
  id: string;
  /** Historial del avance, por día ascendente; ausente si no hay ninguno. */
  history?: ProgressRecord[];
  publicationStatus: PublicationStatus;
  lastPublishedAt: string | null;
  /** Parámetros con que se calculó la última vez, y el nivel que dio (CA-27, copia publicada). */
  paramsSnapshot: TeamParams | null;
  lastLevel: Level | null;
  createdAt: string;
  updatedAt: string;
}
