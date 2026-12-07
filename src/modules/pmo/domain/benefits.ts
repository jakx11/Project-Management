// Beneficios (spec, *Comportamiento* §Beneficios y §Beneficio en dinero; paquete §4.8).

export const BENEFIT_TYPES = [
  'Reducción de ineficiencias',
  'Incremento de margen',
  'Ahorro de costos',
  'Prevención de pérdidas',
  'Cumplimiento normativo',
  'Mejora del servicio y la experiencia',
  'Mejor información y decisiones',
] as const;
export type BenefitType = (typeof BENEFIT_TYPES)[number];

const MONETARY: ReadonlySet<BenefitType> = new Set([
  'Ahorro de costos',
  'Incremento de margen',
  'Prevención de pérdidas',
]);

/** Beneficio en dinero: activa PC7 en un proyecto Simple. */
export function isMonetaryBenefit(type: BenefitType): boolean {
  return MONETARY.has(type);
}

/** % avance = (real − línea base) ÷ (meta − línea base), entre 0 y 100; vacío si falta un valor o meta = línea base. */
export function benefitProgress(
  baseline: number | null,
  target: number | null,
  actual: number | null,
): number | null {
  if (baseline === null || target === null || actual === null || target === baseline) return null;
  const percent = ((actual - baseline) / (target - baseline)) * 100;
  return Math.min(100, Math.max(0, percent));
}
