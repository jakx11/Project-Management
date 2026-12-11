import type { AnchorName, Level, Rating } from './types';

// RAID (spec, *Comportamiento* §RAID): valen para los cuatro tipos.

export type RaidType = 'Riesgo' | 'Incidencia' | 'Dependencia' | 'Supuesto';
export type RaidStatus = 'Abierto' | 'En mitigación' | 'Cerrado' | 'Materializado';
export type RiskLevel = 'Bajo' | 'Medio' | 'Alto';

export interface RiskInput {
  probability: Rating;
  impact: Rating;
  affectedAnchor: AnchorName | null;
}

export interface RiskAssessment {
  score: number | null;
  level: RiskLevel | null;
  escalation: string[];
}

const CUT_MEDIUM = 7;
const CUT_HIGH = 15;

const escalation = (level: RiskLevel, projectLevel: Level | null): string[] => {
  switch (level) {
    case 'Bajo':
      return ['Lo gestiona el Gerente de proyecto'];
    case 'Medio':
      return ['Se informa al Patrocinador; revisión cada dos semanas'];
    case 'Alto':
      return projectLevel === 'Estratégico'
        ? ['Patrocinador de inmediato', 'Comité Directivo']
        : ['Patrocinador de inmediato'];
  }
};

/**
 * Puntaje = probabilidad × impacto; Alto ≥ 15, Medio ≥ 7, Bajo el resto. Un ancla afectada da Alto sin importar
 * el puntaje. Sin probabilidad e impacto ni ancla, la fila no tiene nivel.
 */
export function riskLevel(risk: RiskInput, projectLevel: Level | null): RiskAssessment {
  const score = risk.probability !== null && risk.impact !== null ? risk.probability * risk.impact : null;
  let level: RiskLevel | null = null;
  if (risk.affectedAnchor !== null) level = 'Alto';
  else if (score !== null) level = score >= CUT_HIGH ? 'Alto' : score >= CUT_MEDIUM ? 'Medio' : 'Bajo';
  return { score, level, escalation: level === null ? [] : escalation(level, projectLevel) };
}
