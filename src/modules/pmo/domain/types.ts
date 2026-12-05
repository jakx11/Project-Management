// Vocabulario del dominio PULSE (spec pmo-proyecto, *Comportamiento* y paquete §3.1). Funciones puras: sin E/S.

/** Calificación de 1 a 5, o vacía (`null`). Que llegue en rango lo valida el servicio (T018). */
export type Rating = 1 | 2 | 3 | 4 | 5 | null;

export type Level = 'Simple' | 'Estándar' | 'Estratégico';

const LEVEL_RANK: Record<Level, number> = { Simple: 0, Estándar: 1, Estratégico: 2 };

/** El mayor de dos niveles. */
export const maxLevel = (a: Level, b: Level): Level => (LEVEL_RANK[a] >= LEVEL_RANK[b] ? a : b);
export const levelRank = (level: Level): number => LEVEL_RANK[level];

/** Los 8 factores que se califican a mano (Presupuesto y Duración salen de montos y fechas). */
export const MANUAL_FACTORS = [
  'businessImpact',
  'techComplexity',
  'implementationComplexity',
  'dependencies',
  'operationalCriticality',
  'areasInvolved',
  'vendorCount',
  'residualRisk',
] as const;
export type ManualFactor = (typeof MANUAL_FACTORS)[number];

/** Los 10 factores con peso, en el orden del Anexo B. */
export const WEIGHTED_FACTORS = [
  'businessImpact',
  'budget',
  'techComplexity',
  'duration',
  'implementationComplexity',
  'dependencies',
  'operationalCriticality',
  'areasInvolved',
  'vendorCount',
  'residualRisk',
] as const;
export type WeightedFactor = (typeof WEIGHTED_FACTORS)[number];

export const ANCHORS = ['cyber', 'ot', 'regulatory', 'continuity'] as const;
export type AnchorName = (typeof ANCHORS)[number];

export const FACTOR_LABELS: Record<WeightedFactor, string> = {
  businessImpact: 'Impacto al negocio',
  budget: 'Presupuesto',
  techComplexity: 'Complejidad tecnológica',
  duration: 'Duración',
  implementationComplexity: 'Complejidad de implementación',
  dependencies: 'Dependencias',
  operationalCriticality: 'Criticidad operacional',
  areasInvolved: 'Número de áreas involucradas',
  vendorCount: 'Número de proveedores',
  residualRisk: 'Riesgo residual general',
};

export const ANCHOR_LABELS: Record<AnchorName, string> = {
  cyber: 'Ciberseguridad',
  ot: 'Impacto OT',
  regulatory: 'Impacto regulatorio',
  continuity: 'Continuidad de negocio',
};

/** Parámetros del equipo: pesos en % (suman 100) y límites superiores (incluidos) de los puntajes 1 a 4. */
export interface TeamParams {
  weights: Record<WeightedFactor, number>;
  budgetRanges: readonly [number, number, number, number];
  durationRanges: readonly [number, number, number, number];
}

/** Anexo A del spec: valores por defecto. */
export const ANNEX_A_PARAMS: TeamParams = {
  weights: {
    businessImpact: 15,
    budget: 12,
    techComplexity: 12,
    duration: 10,
    implementationComplexity: 10,
    dependencies: 10,
    operationalCriticality: 10,
    areasInvolved: 8,
    vendorCount: 8,
    residualRisk: 5,
  },
  budgetRanges: [50_000, 150_000, 500_000, 2_000_000],
  durationRanges: [2, 4, 8, 14],
};

/** Las 7 fases PULSE; la fase n la cierra el Punto de Control PCn. */
export const PHASES = [
  'Descubrimiento',
  'Inicio',
  'Planificación',
  'Ejecución',
  'Despliegue',
  'Cierre',
  'Realización de Beneficios',
] as const;
export type Phase = (typeof PHASES)[number];

export type HealthStatus = 'Saludable' | 'Atención' | 'Crítico';
