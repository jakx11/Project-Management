import type { PlantDocument } from '../../../shared/plant/types';

// El documento `plant` v1 (plan plantas-levantamiento §2 y §3): solo lo capturado; nada calculado, salvo `auto` y
// `manual` en un requerimiento (si su «No» lo puso la regla, o su respuesta la puso la persona).

export const DATE_KEYS = [
  'construccion',
  'internet',
  'colaboradores',
  'equipos',
  'mudanza',
  'pruebas',
  'energizacion',
  'cod',
] as const;
export type DateKey = (typeof DATE_KEYS)[number];

export const MARKS = ['☐', '☑', 'N/A'] as const;
export type Mark = (typeof MARKS)[number];
export const CHECKS = ['☐', '☑'] as const;
export type Check = (typeof CHECKS)[number];
export const REQUIREMENT_STATUSES = ['Por confirmar', 'Sí', 'No'] as const;
export type RequirementStatus = (typeof REQUIREMENT_STATUSES)[number];
export const PRIORITIES = ['Alta', 'Media', 'Baja'] as const;
export type Priority = (typeof PRIORITIES)[number];

type Text = string | null;

export interface PlantInfo {
  pid: Text;
  plantName: Text;
  capacityMw: number | null;
  types: string[];
  modality: Text;
  sections: number | null;
  opsRep: Text;
  epcRep: Text;
  version: Text;
}

export interface PlantDateEntry {
  date: Text;
  deliveredBy: Text;
  receivedOn: Text;
}

export interface Answer {
  answer: Text;
  detail: Text;
}

export interface ChecklistEntry {
  role: Text;
  name: Text;
  due: Text;
  done: Text;
  mark: Mark;
  notes: Text;
}

export interface Requirement {
  id: Text;
  area: Text;
  text: Text;
  origin: Text;
  priority: Priority | null;
  verification: Text;
  status: RequirementStatus;
  auto: boolean;
  /** La respuesta la puso la persona: el cuestionario ya no la cambia. */
  manual?: boolean;
  owner: Text;
  date: Text;
  /** Alcance, Diseño, Contrato, Instalación, Prueba. */
  trace: [Mark, Mark, Mark, Mark, Mark];
  evidence: Text;
  notes: Text;
}

export interface Equipment {
  id: Text;
  type: Text;
  location: Text;
  quantity: number | null;
  capacity: Text;
  brand: Text;
  copperPorts: number | null;
  fiberPorts: number | null;
  poe: Text;
  redundancy: Text;
  shared: Text;
  provider: Text;
  status: Text;
  description: Text;
  notes: Text;
}

export interface Person {
  name: Text;
  role: Text;
  origin: Text;
  device: Text;
  sap: Check;
  prometheus: Check;
  autodesk: Check;
  office365: Check;
  otherAccess: Text;
  requiredDate: Text;
  status: Text;
}

export interface Ticket {
  esferaId: Text;
  date: Text;
  requester: Text;
  reason: Text;
  ipFrom: Text;
  ipTo: Text;
  network: Text;
  ports: Text;
  info: Text;
  status: Text;
  attendedOn: Text;
  assignee: Text;
  vendor: Text;
}

export interface Assumption {
  id: Text;
  text: Text;
  owner: Text;
  reviewDate: Text;
}

export interface Approval {
  role: Text;
  name: Text;
  date: Text;
  signed: Check;
}

export interface Change {
  version: Text;
  date: Text;
  description: Text;
  approvedBy: Text;
}

export interface PlantData extends PlantDocument {
  info: PlantInfo;
  dates: Record<DateKey, PlantDateEntry>;
  /** Solo preguntas que se responden en el cuestionario (ni las de «Proyecto» ni los conteos). */
  answers: Record<string, Answer>;
  /** Por ID de punto; siempre los 141. */
  checklist: Record<string, ChecklistEntry>;
  requirements: Requirement[];
  equipment: Equipment[];
  people: Person[];
  tickets: Ticket[];
  assumptions: Assumption[];
  approvals: Approval[];
  changes: Change[];
  areas: string[];
}
