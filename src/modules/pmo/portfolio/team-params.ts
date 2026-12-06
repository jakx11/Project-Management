import type { ClassificationInput } from '../domain/classify';
import { ANNEX_A_PARAMS, WEIGHTED_FACTORS, type TeamParams } from '../domain/types';
import type { ProjectContent, Ranges } from './model';

// Puente entre el modelo del Portafolio y el dominio: no hay reglas aquí, solo la forma de los datos. El dominio
// espera los pesos en % (suman 100); el modelo los guarda como fracción de 0 a 1.

/** Los parámetros con que se calcula un proyecto: sus pesos (× 100) y sus rangos. */
export function teamParamsOf(project: Pick<ProjectContent, 'weights' | 'ranges'>): TeamParams {
  const weights = Object.fromEntries(
    WEIGHTED_FACTORS.map((factor, i) => [factor, (project.weights[i] ?? 0) * 100]),
  ) as TeamParams['weights'];
  return { weights, budgetRanges: project.ranges.budget, durationRanges: project.ranges.duration };
}

/** Lo que `classify` necesita de un proyecto. */
export function classificationInputOf(
  project: Pick<ProjectContent, 'general' | 'classification'>,
): ClassificationInput {
  const { general, classification } = project;
  return {
    factors: classification.factors,
    techChecklist: classification.techChecklist,
    techForced: classification.techForced,
    anchors: classification.anchors,
    approvedBudgetUsd: general.approvedBudgetUsd,
    startDate: general.startDate,
    plannedEndDate: general.plannedEndDate,
  };
}

/** Los 10 pesos estándar del Anexo A como fracción, en el orden del Anexo B. */
export const standardWeights = (): number[] => WEIGHTED_FACTORS.map((f) => ANNEX_A_PARAMS.weights[f] / 100);

/** Los rangos estándar del Anexo A. */
export const standardRanges = (): Ranges => ({
  budget: [...ANNEX_A_PARAMS.budgetRanges],
  duration: [...ANNEX_A_PARAMS.durationRanges],
});

/** Diez pesos válidos: números de 0 a 1 que suman 1 (tolerancia de coma flotante de 1e-9). */
export const validWeights = (values: readonly (number | null)[]): number[] | null => {
  const numbers = values.filter((v): v is number => v !== null && v >= 0 && v <= 1);
  if (numbers.length !== WEIGHTED_FACTORS.length) return null;
  return Math.abs(numbers.reduce((a, b) => a + b, 0) - 1) <= 1e-9 ? numbers : null;
};

/** Cuatro límites estrictamente crecientes y no negativos. */
export const validLimits = (values: readonly number[]): [number, number, number, number] | null => {
  const [a, b, c, d] = values;
  if (values.length !== 4 || a === undefined || b === undefined || c === undefined || d === undefined)
    return null;
  return a >= 0 && a < b && b < c && c < d && [a, b, c, d].every(Number.isFinite) ? [a, b, c, d] : null;
};
