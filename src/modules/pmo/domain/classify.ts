import { formatDecimal } from './format';
import { effectiveTechScore, type TechChecklist } from './tech-checklist';
import {
  ANCHOR_LABELS,
  ANCHORS,
  FACTOR_LABELS,
  maxLevel,
  levelRank,
  WEIGHTED_FACTORS,
  type AnchorName,
  type Level,
  type ManualFactor,
  type Rating,
  type TeamParams,
  type WeightedFactor,
} from './types';

export interface ClassificationInput {
  /** En `techComplexity` va el valor manual: solo cuenta si `techForced`. */
  factors: Record<ManualFactor, Rating>;
  /** Lista de verificación de Complejidad tecnológica (`null` = sin evaluar) y si el puntaje se fuerza a mano. */
  techChecklist: TechChecklist | null;
  techForced: boolean;
  anchors: Record<AnchorName, Rating>;
  approvedBudgetUsd: number | null;
  /** Fechas ISO `AAAA-MM-DD`. */
  startDate: string | null;
  plannedEndDate: string | null;
}

/** Lo que falta para clasificar: un factor, el presupuesto, una fecha, las anclas o pesos válidos. */
export type MissingField = WeightedFactor | 'startDate' | 'plannedEndDate' | 'anchors' | 'weights';

export interface Unclassified {
  kind: 'unclassified';
  missing: MissingField[];
  /** «Sin clasificar: falta …», en español. */
  reason: string;
}

export interface Classified {
  kind: 'classified';
  level: Level;
  weightedScore: number;
  levelByScore: Level;
  levelByAnchors: Level;
  decidedBy: 'score' | AnchorName;
  budgetScore: number;
  durationScore: number;
  durationMonths: number;
  /** Motivo visible: qué define el nivel. */
  reason: string;
}

export type Classification = Unclassified | Classified;

export const MISSING_LABELS: Record<MissingField, string> = {
  ...FACTOR_LABELS,
  budget: 'Presupuesto aprobado',
  duration: 'Duración',
  startDate: 'Inicio planificado del proyecto',
  plannedEndDate: 'Fin planificado del proyecto',
  anchors: 'calificar al menos un ancla',
  weights: 'pesos que sumen 100 %',
};

const SCORE_CUT_STANDARD = 2.5;
const SCORE_CUT_STRATEGIC = 3.8;
const DAY_MS = 86_400_000;

/** Puntaje 1-5: el primer rango cuyo límite (incluido) alcanza el valor; por encima del último, 5. */
export const scoreByRanges = (value: number, ranges: readonly number[]): number => {
  const index = ranges.findIndex((limit) => value <= limit);
  return index === -1 ? ranges.length + 1 : index + 1;
};

const isoDay = (iso: string): number => {
  const [y = 0, m = 1, d = 1] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / DAY_MS;
};

/** Meses = días entre inicio y fin planificado ÷ 30, a un decimal. */
export const durationMonths = (startDate: string, plannedEndDate: string): number =>
  Math.round(((isoDay(plannedEndDate) - isoDay(startDate)) / 30) * 10) / 10;

const levelByScore = (score: number): Level =>
  score >= SCORE_CUT_STRATEGIC ? 'Estratégico' : score >= SCORE_CUT_STANDARD ? 'Estándar' : 'Simple';

/** Nivel que da cada ancla por sí sola (`null` = no eleva; un ancla vacía nunca eleva). */
export const anchorLevel = (anchor: AnchorName, rating: Rating): Level | null => {
  if (rating === null) return null;
  switch (anchor) {
    case 'cyber':
    case 'continuity':
      return rating === 5 ? 'Estratégico' : rating === 4 ? 'Estándar' : null;
    case 'ot':
      return rating >= 4 ? 'Estratégico' : rating === 3 ? 'Estándar' : null;
    case 'regulatory':
      return rating >= 4 ? 'Estándar' : null;
  }
};

const unclassified = (missing: MissingField[]): Unclassified => ({
  kind: 'unclassified',
  missing,
  reason: `Sin clasificar: falta ${missing.map((m) => MISSING_LABELS[m]).join(' y ')}`,
});

export function classify(data: ClassificationInput, params: TeamParams): Classification {
  const weightSum = WEIGHTED_FACTORS.reduce((sum, f) => sum + params.weights[f], 0);
  if (Math.abs(weightSum - 100) > 1e-9) {
    return {
      kind: 'unclassified',
      missing: ['weights'],
      reason: `Sin clasificar: los pesos de los factores suman ${formatDecimal(weightSum, Number.isInteger(weightSum) ? 0 : 2)} %, no 100 %`,
    };
  }

  const missing: MissingField[] = [];
  const ratings = new Map<WeightedFactor, number>();
  let months = 0;
  for (const factor of WEIGHTED_FACTORS) {
    if (factor === 'budget') {
      if (data.approvedBudgetUsd === null) missing.push('budget');
      else ratings.set('budget', scoreByRanges(data.approvedBudgetUsd, params.budgetRanges));
    } else if (factor === 'duration') {
      if (data.startDate === null) missing.push('startDate');
      if (data.plannedEndDate === null) missing.push('plannedEndDate');
      if (data.startDate !== null && data.plannedEndDate !== null) {
        months = durationMonths(data.startDate, data.plannedEndDate);
        ratings.set('duration', scoreByRanges(months, params.durationRanges));
      }
    } else {
      const rating =
        factor === 'techComplexity'
          ? effectiveTechScore({
              techChecklist: data.techChecklist,
              techForced: data.techForced,
              techComplexity: data.factors.techComplexity,
            })
          : data.factors[factor];
      if (rating === null) missing.push(factor);
      else ratings.set(factor, rating);
    }
  }
  if (ANCHORS.every((a) => data.anchors[a] === null)) missing.push('anchors');
  if (missing.length > 0) return unclassified(missing);

  const weighted = WEIGHTED_FACTORS.reduce((sum, f) => sum + params.weights[f] * (ratings.get(f) ?? 0), 0);
  const weightedScore = Math.round(weighted) / 100;
  const byScore = levelByScore(weightedScore);

  let byAnchors: Level = 'Simple';
  let elevatingAnchor: AnchorName | null = null;
  for (const anchor of ANCHORS) {
    const level = anchorLevel(anchor, data.anchors[anchor]);
    if (level !== null && (elevatingAnchor === null || levelRank(level) > levelRank(byAnchors))) {
      byAnchors = level;
      elevatingAnchor = anchor;
    }
  }

  const level = maxLevel(byScore, byAnchors);
  const decidedBy =
    levelRank(byAnchors) > levelRank(byScore) && elevatingAnchor !== null ? elevatingAnchor : 'score';
  const scoreText = formatDecimal(weightedScore, 2);
  return {
    kind: 'classified',
    level,
    weightedScore,
    levelByScore: byScore,
    levelByAnchors: byAnchors,
    decidedBy,
    budgetScore: ratings.get('budget') ?? 0,
    durationScore: ratings.get('duration') ?? 0,
    durationMonths: months,
    reason:
      decidedBy === 'score'
        ? `Lo define el puntaje ponderado (${scoreText})`
        : `Lo eleva el ancla ${ANCHOR_LABELS[decidedBy]} (el puntaje ponderado ${scoreText} da ${byScore})`,
  };
}
