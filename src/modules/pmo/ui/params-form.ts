import { classify, type ClassificationInput } from '../domain/classify';
import { FACTOR_LABELS, WEIGHTED_FACTORS, type TeamParams, type WeightedFactor } from '../domain/types';
import { parseNumber } from '../../../renderer/ui/format';

// Parámetros del equipo como texto de formulario: lo que se escribe (`420.000`, `7,5`) se valida y se convierte
// aquí, sin tocar la pantalla. Una clave por campo: `w:<factor>`, `b:<0-3>` (presupuesto), `d:<0-3>` (duración).

export type ParamKey = `w:${WeightedFactor}` | `b:${number}` | `d:${number}`;
export type ParamsDraft = Record<string, string>;
export type ParamErrors = Partial<Record<string, string>>;

const SLOTS = [0, 1, 2, 3] as const;

/** Claves en el orden de la pantalla: pesos, rangos de presupuesto, rangos de duración. */
export const PARAM_KEYS: readonly string[] = [
  ...WEIGHTED_FACTORS.map((f) => `w:${f}` as const),
  ...SLOTS.map((i) => `b:${String(i)}` as const),
  ...SLOTS.map((i) => `d:${String(i)}` as const),
];

/** Id del campo en el documento (`w-budget`, `b-0`, `d-2`). */
export const fieldId = (key: string): string => key.replace(':', '-');

export const numText = (n: number): string =>
  n.toLocaleString('es-ES', { useGrouping: 'always', maximumFractionDigits: 10 });

export function paramsToDraft(params: TeamParams): ParamsDraft {
  const draft: ParamsDraft = {};
  for (const f of WEIGHTED_FACTORS) draft[`w:${f}`] = numText(params.weights[f]);
  for (const i of SLOTS) {
    draft[`b:${String(i)}`] = numText(params.budgetRanges[i]);
    draft[`d:${String(i)}`] = numText(params.durationRanges[i]);
  }
  return draft;
}

const NUMBER_HINT = 'Escribe un número con coma decimal, por ejemplo 12 o 7,5.';

export interface ParsedParams {
  /** Solo si todos los campos son válidos. Pesos que no suman 100 se aceptan aquí: lo avisa la pantalla. */
  params: TeamParams | null;
  errors: ParamErrors;
}

export function draftToParams(draft: ParamsDraft): ParsedParams {
  const errors: ParamErrors = {};
  const read = (key: string): number | null => {
    const n = parseNumber(draft[key] ?? '');
    if (n === null || Number.isNaN(n)) {
      errors[key] = NUMBER_HINT;
      return null;
    }
    return n;
  };
  const weights = {} as Record<WeightedFactor, number>;
  for (const f of WEIGHTED_FACTORS) {
    const n = read(`w:${f}`);
    if (n !== null && (n < 0 || n > 100)) errors[`w:${f}`] = 'El peso va de 0 a 100 %.';
    weights[f] = n ?? 0;
  }
  const ranges = (prefix: 'b' | 'd'): [number, number, number, number] => {
    const out: number[] = [];
    SLOTS.forEach((i) => {
      const key = `${prefix}:${String(i)}`;
      const n = read(key);
      const previous = i === 0 ? undefined : out[i - 1];
      if (n !== null && n <= 0) errors[key] = 'Debe ser mayor que 0.';
      else if (
        n !== null &&
        previous !== undefined &&
        errors[`${prefix}:${String(i - 1)}`] === undefined &&
        n <= previous
      )
        errors[key] = 'Debe ser mayor que el corte anterior.';
      out.push(n ?? 0);
    });
    return out as [number, number, number, number];
  };
  const budgetRanges = ranges('b');
  const durationRanges = ranges('d');
  return Object.keys(errors).length > 0
    ? { params: null, errors }
    : { params: { weights, budgetRanges, durationRanges }, errors };
}

/** Suma de los pesos escritos; `valid` es falso si algún peso no es un número. */
export function weightsSum(draft: ParamsDraft): { sum: number; valid: boolean } {
  let sum = 0;
  let valid = true;
  for (const f of WEIGHTED_FACTORS) {
    const n = parseNumber(draft[`w:${f}`] ?? '');
    if (n === null || Number.isNaN(n)) valid = false;
    else sum += n;
  }
  return { sum, valid };
}

/** Misma tolerancia que `classify` y `saveTeamParams`: los pesos suman 100 si difieren en menos de 1e-9. */
export const isHundred = (sum: number): boolean => Math.abs(sum - 100) <= 1e-9;

/** Problemas del servicio (`weights.budget`, `budgetRanges.2`) → mensaje por campo. */
export function issuesToErrors(issues: readonly { field: string; message: string }[]): ParamErrors {
  const errors: ParamErrors = {};
  for (const { field, message } of issues) {
    const [group, name] = field.split('.');
    if (group === 'weights' && name !== undefined) errors[`w:${name}`] = message;
    else if (group === 'budgetRanges' && name !== undefined) errors[`b:${name}`] = message;
    else if (group === 'durationRanges' && name !== undefined) errors[`d:${name}`] = message;
  }
  return errors;
}

export interface ParamChange {
  label: string;
  before: string;
  after: string;
  unit: string;
}

/** Lo que cambia respecto a los parámetros vigentes, para la confirmación. */
export function paramChanges(before: TeamParams, after: TeamParams): ParamChange[] {
  const changes: ParamChange[] = [];
  for (const f of WEIGHTED_FACTORS)
    if (before.weights[f] !== after.weights[f])
      changes.push({
        label: FACTOR_LABELS[f],
        before: numText(before.weights[f]),
        after: numText(after.weights[f]),
        unit: '%',
      });
  for (const i of SLOTS) {
    if (before.budgetRanges[i] !== after.budgetRanges[i])
      changes.push({
        label: `Presupuesto, puntaje ${String(i + 1)}, hasta`,
        before: numText(before.budgetRanges[i]),
        after: numText(after.budgetRanges[i]),
        unit: 'USD',
      });
  }
  for (const i of SLOTS) {
    if (before.durationRanges[i] !== after.durationRanges[i])
      changes.push({
        label: `Duración, puntaje ${String(i + 1)}, hasta`,
        before: numText(before.durationRanges[i]),
        after: numText(after.durationRanges[i]),
        unit: 'meses',
      });
  }
  return changes;
}

/** El caso SCADA del Anexo B, el ejemplo de la vista previa: 420.000 USD y 7,8 meses. */
export const SCADA_SAMPLE: ClassificationInput = {
  factors: {
    businessImpact: 4,
    techComplexity: 4,
    implementationComplexity: 3,
    dependencies: 3,
    operationalCriticality: 4,
    areasInvolved: 3,
    vendorCount: 3,
    residualRisk: 3,
  },
  // Integraciones, Entorno OT y Exigencia técnica: 3 casillas → puntaje 4.
  techChecklist: [true, false, true, false, false, true],
  techForced: false,
  anchors: { cyber: 4, ot: 4, regulatory: 2, continuity: 3 },
  approvedBudgetUsd: 420_000,
  startDate: '2026-07-06',
  plannedEndDate: '2027-02-26',
};

export const previewOf = (params: TeamParams) => classify(SCADA_SAMPLE, params);
