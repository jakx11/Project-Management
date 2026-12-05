import { isMonetaryBenefit, type BenefitType } from './benefits';
import { ANCHORS, PHASES, type AnchorName, type Level, type Phase, type Rating } from './types';

// Puntos de Control (spec, *Comportamiento* §Puntos de Control y Anexo C).

export type ApprovalMode = 'Ágil' | 'Breve' | 'Formal';
export type Decision = 'Pendiente' | 'Aprobar' | 'Aprobar con condiciones' | 'En espera' | 'No aprobar';
export type CyberOtConformity = 'No aplica' | 'Pendiente' | 'Conforme' | 'Con observaciones' | 'Veto';

/** Texto de cada modo en la lista PULSE (hoja Listas). */
export const MODE_LABELS: Record<ApprovalMode, string> = {
  Ágil: 'Visto bueno ágil',
  Breve: 'Reunión breve',
  Formal: 'Formal',
};

export const ALL_APPROVED_MESSAGE = 'Todos los Puntos de Control aplicables aprobados';
export const VETO_MESSAGE = 'Bloqueado por veto Ciber/OT';

export type ControlPointNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface ControlPoint {
  n: ControlPointNumber;
  phase: Phase;
  name: string;
  applies: boolean;
  notApplicableReason?: string;
  mode: ApprovalMode;
  approvers: string;
  cyberOtVeto: boolean;
}

/** Lo capturado de un PC (una fila de la hoja Puntos de Control). */
export interface ControlPointDecision {
  n: number;
  plannedDate: string | null;
  decision: Decision;
  cyberOtConformity: CyberOtConformity;
}

export type NextControlPoint =
  | { kind: 'next'; n: ControlPointNumber; name: string; plannedDate: string | null; blockedByVeto: boolean }
  | { kind: 'allApproved' };

const NAMES: readonly string[] = [
  'PC1 Listo para el kickoff',
  'PC2 Listo para iniciar la planificación',
  'PC3 Listo para Ejecutar',
  'PC4 Listo para Desplegar',
  'PC5 Listo para Operar',
  'PC6 Listo para Cerrar',
  'PC7 Beneficios Confirmados',
];

/** Anexo C: quién aprueba cada PC (índice 0 = PC1). */
const APPROVERS: Record<Level, readonly string[]> = {
  Simple: [
    'Patrocinador + TI',
    'Patrocinador + TI',
    'Patrocinador',
    'Patrocinador + TI',
    'Operaciones + Patrocinador',
    'Patrocinador',
    'Dueño del Negocio',
  ],
  Estándar: [
    'Patrocinador + TI',
    'Patrocinador + TI',
    'Patrocinador',
    'Patrocinador + Arquitectura',
    'Operaciones + Patrocinador',
    'Patrocinador + Dueño del Negocio',
    'Dueño del Negocio + Finanzas',
  ],
  Estratégico: [
    'Patrocinador + TI; Comité informado',
    'Patrocinador + TI + Finanzas',
    'Comité Directivo',
    'Patrocinador + Arquitectura',
    'Operaciones + Patrocinador + Comité',
    'Patrocinador + Dueño del Negocio',
    'Dueño del Negocio + Finanzas; Comité informado',
  ],
};

const MIDDLE = new Set<number>([2, 3, 4, 5]);
const APPROVED = new Set<Decision>(['Aprobar', 'Aprobar con condiciones']);

const baseMode = (level: Level, n: number): ApprovalMode =>
  level === 'Estratégico' ? 'Formal' : level === 'Estándar' && MIDDLE.has(n) ? 'Breve' : 'Ágil';

export function controlPoints(
  level: Level,
  anchors: Record<AnchorName, Rating>,
  benefits: readonly { type: BenefitType }[],
): ControlPoint[] {
  // «Ancla activa»: Impacto OT ≥ 3 o Ciberseguridad ≥ 3.
  const activeAnchor = (anchors.ot ?? 0) >= 3 || (anchors.cyber ?? 0) >= 3;
  const anyAnchorAt5 = ANCHORS.some((a) => anchors[a] === 5);
  const hasMonetaryBenefit = benefits.some((b) => isMonetaryBenefit(b.type));

  return PHASES.map((phase, index) => {
    const n = (index + 1) as ControlPointNumber;
    const cyberOtVeto = activeAnchor && MIDDLE.has(n);
    let mode = baseMode(level, n);
    if (cyberOtVeto && mode === 'Ágil') mode = 'Breve'; // con ancla activa, PC2-PC5 no bajan de reunión breve

    let approvers = APPROVERS[level][index] ?? '';
    if (anyAnchorAt5 && level !== 'Estratégico' && (n === 3 || n === 5)) approvers += ' + Comité Directivo';

    const point: ControlPoint = {
      n,
      phase,
      name: NAMES[index] ?? '',
      applies: true,
      mode,
      approvers,
      cyberOtVeto,
    };
    if (n === 7 && level === 'Simple' && !hasMonetaryBenefit) {
      point.applies = false;
      point.notApplicableReason = 'No aplica: el proyecto Simple no tiene un beneficio en dinero que medir';
    }
    return point;
  });
}

/**
 * Próximo PC: el primero que aplica y no está aprobado («Aprobar» o «Aprobar con condiciones»), o que tiene
 * conformidad Ciber/OT «Veto» (un PC vetado no cuenta como aprobado). Un PC sin fila capturada está pendiente.
 */
export function nextControlPoint(
  points: readonly ControlPoint[],
  decisions: readonly ControlPointDecision[],
): NextControlPoint {
  for (const point of points) {
    if (!point.applies) continue;
    const record = decisions.find((d) => d.n === point.n);
    const vetoed = record?.cyberOtConformity === 'Veto';
    if (record === undefined || !APPROVED.has(record.decision) || vetoed) {
      return {
        kind: 'next',
        n: point.n,
        name: point.name,
        plannedDate: record?.plannedDate ?? null,
        blockedByVeto: vetoed,
      };
    }
  }
  return { kind: 'allApproved' };
}
