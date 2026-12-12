// Tipos de la transferencia y cierre del proyecto (plan pmo-transferencia-cierre §3.1; modelo §2).
// Solo tipos y constantes: los comparten el proceso principal y la interfaz. Lo calculado (resumen,
// veredictos) no vive aquí: lo deriva `summary.ts` con «hoy» como dato.
import type { IsoDay } from '../schedule/types';

export type { IsoDay };

/** Límite de seguridad de la entrada: cada texto ≤ 2 000 caracteres. */
export const MAX_TEXT = 2000;
/** Las notas admiten hasta 5 000 caracteres. */
export const MAX_NOTES = 5000;

export const POINT_STATUSES = ['pendiente', 'cumplido', 'na'] as const;
export type PointStatus = (typeof POINT_STATUSES)[number];

export const SEVERITIES = ['Alta', 'Media', 'Baja'] as const;
export type PunchSeverity = (typeof SEVERITIES)[number];

export const PUNCH_STATUSES = ['Abierto', 'En proceso', 'Cerrado'] as const;
export type PunchStatus = (typeof PUNCH_STATUSES)[number];

export const CONTRACT_TYPES = [
  'Garantía de equipos',
  'Soporte y mantenimiento',
  'Servicio con monitoreo',
  'Servicio en la nube o suscripción',
  'Conectividad y telefonía',
  'Licencias de software',
  'Otro',
] as const;
export type ContractType = (typeof CONTRACT_TYPES)[number];

export const SERVICE_CLASSES = ['Principal', 'Redundante', 'Temporal'] as const;
export type ServiceClass = (typeof SERVICE_CLASSES)[number];

export const MONITORED_VALUES = ['Sí', 'No', 'N/A'] as const;
export type Monitored = (typeof MONITORED_VALUES)[number];

export const MODALITIES = ['Parcial', 'Definitiva'] as const;
export type Modality = (typeof MODALITIES)[number];

export const PHASE_STATUSES = ['Por entregar', 'En transferencia', 'Entregada'] as const;
export type TransferPhaseStatus = (typeof PHASE_STATUSES)[number];

export const ACCEPTANCES = ['Sin condiciones', 'Con pendientes registrados'] as const;
export type Acceptance = (typeof ACCEPTANCES)[number];

export interface Delivery {
  system: string | null;
  /** Vacía = sin elegir. */
  modality: Modality | null;
  goLive: IsoDay | null;
  deliveredBy: { techLead: string | null; cyberLead: string | null };
  receivedBy: {
    serviceOwner: string | null;
    supportOwner: string | null;
    opsTechOwner: string | null;
  };
  documentVersion: string | null;
}

export interface Phase {
  phaseId: string;
  name: string;
  scope: string | null;
  transferDate: IsoDay | null;
  goLiveDate: IsoDay | null;
  status: TransferPhaseStatus;
  transferActSigned: boolean;
  transferActDate: IsoDay | null;
  /** Vacía = sin elegir. */
  acceptance: Acceptance | null;
  finalActSigned: boolean;
  finalActDate: IsoDay | null;
}

export interface Group {
  groupId: string;
  name: string;
}

export interface Point {
  /** `T-nn`. */
  pointId: string;
  groupId: string;
  text: string;
  critical: boolean;
  owner: string | null;
  phaseId: string | null;
  status: PointStatus;
  date: IsoDay | null;
  evidence: string | null;
  notes: string | null;
  suggestedFolder: string | null;
  /** Solo la plantilla lo pone (en el que trae como T-36): el veredicto no depende del número ni del texto. */
  isFinalActPoint: boolean;
}

export interface PunchItem {
  /** `P-nn`. */
  itemId: string;
  description: string;
  severity: PunchSeverity;
  phaseId: string | null;
  owner: string | null;
  commitDate: IsoDay | null;
  impact: string | null;
  status: PunchStatus;
  closeDate: IsoDay | null;
  notes: string | null;
}

export interface Contract {
  /** `C-nn`. */
  contractId: string;
  type: ContractType;
  vendor: string | null;
  /** Equipo o servicio. */
  item: string;
  start: IsoDay | null;
  end: IsoDay | null;
  sla: string | null;
  contact247: string | null;
  /** Las columnas de servicio solo aplican a `Servicio con monitoreo`. */
  serviceClass: ServiceClass | null;
  capacity: string | null;
  deliveryDate: IsoDay | null;
  monitored: Monitored | null;
  monitoringDate: IsoDay | null;
  notes: string | null;
}

export interface Indicators {
  /** 0 a 100. */
  availabilityPct: number | null;
  /** Entero ≥ 0. */
  cyberIncidents: number | null;
  /** 0 a 100; solo a mano: con línea base se calcula y no se almacena. */
  scheduleCompliancePct: number | null;
  /** 0 a 100. */
  budgetCompliancePct: number | null;
  actualCost: number | null;
}

export interface Signature {
  role: string;
  name: string | null;
  date: IsoDay | null;
  /** Registro: no cambia ningún veredicto. */
  signed: boolean;
}

export type Signatures = [Signature, Signature, Signature, Signature, Signature, Signature];

export interface Lesson {
  topic: string;
  lesson: string;
  owner: string | null;
  date: IsoDay | null;
}

/** Siguiente número de cada tipo de ID: un ID quitado nunca se reutiliza. */
export interface Counters {
  point: number;
  punch: number;
  contract: number;
  phase: number;
  group: number;
}

export interface TransferData {
  schemaVersion: 1;
  delivery: Delivery;
  phases: Phase[];
  groups: Group[];
  points: Point[];
  punchList: PunchItem[];
  contracts: Contract[];
  indicators: Indicators;
  signatures: Signatures;
  lessons: Lesson[];
  counters: Counters;
}

export interface Verdict {
  /** `ok` ⇔ `text` empieza con «SÍ». */
  ok: boolean;
  /** La frase literal de la spec. */
  text: string;
  reasons: string[];
}

export interface CriticalCount {
  active: number;
  done: number;
  pending: number;
}

export interface OpenCount {
  total: number;
  high: number;
  medium: number;
  low: number;
}

export interface ProgressBucket {
  /** `groupId` o `phaseId`. */
  id: string;
  name: string;
  active: number;
  done: number;
  pct: number;
}

export interface TransferSummary {
  activePoints: number;
  donePoints: number;
  packagePct: number;
  critical: CriticalCount;
  open: OpenCount;
  closedPunch: number;
  contracts: { total: number; dueSoon: number; expired: number };
  services: { delivered: number; monitored: number; unmonitored: number };
  modalityLabel: string;
  phasesSigned: number;
  phases: number;
  signaturesDone: number;
  byGroup: ProgressBucket[];
  byPhase: ProgressBucket[];
  /** `null` si falta el presupuesto aprobado o es 0. */
  costVariationPct: number | null;
  scheduleCompliance: { pct: number | null; source: 'cronograma' | 'manual' };
  verdictTransfer: Verdict;
  verdictFinal: Verdict;
}

/** Lo que el Tablero y la ficha de solo lectura muestran; sin «hoy»: solo los contratos dependen de la fecha. */
export interface TransferDigest {
  activePoints: number;
  donePoints: number;
  packagePct: number;
  critical: CriticalCount;
  open: OpenCount;
  unmonitored: number;
  modalityLabel: string;
  phases: number;
  phasesSigned: number;
  signaturesDone: number;
  verdictTransfer: Verdict;
  verdictFinal: Verdict;
  /** Fecha de fin de cada contrato que la tenga (≤ 1 por contrato). */
  contractEnds: IsoDay[];
  contractsTotal: number;
}
