import { BENEFIT_TYPES, type BenefitType } from '../domain/benefits';
import type { MilestoneStatus, Severity, TestResult } from '../domain/health';
import type { RaidStatus, RaidType } from '../domain/risk';
import { ANCHOR_LABELS, ANCHORS, type AnchorName, type Rating } from '../domain/types';
import type { BenefitRecord, MilestoneRecord, RaidRecord, TestRecord } from '../model';
import { NUMBER_HINT } from './general-form';
import { parseNumber } from '../../../renderer/ui/format';

// Filas de las listas (hitos, RAID, pruebas, beneficios) como texto de formulario (CA-16: el borrador guarda lo
// que la persona escribió, también a medias). Vacío = sin dato. Aquí no hay React: son funciones puras.

export type FormErrors = Record<string, string>;
export type RowResult<R> = { ok: true; row: R } | { ok: false; errors: FormErrors };

/** Número con formato es (`85.000`, `0,004`); hasta 10 decimales para que ida y vuelta no cambie el dato. */
export const amountText = (n: number | null): string =>
  n === null ? '' : n.toLocaleString('es-ES', { useGrouping: 'always', maximumFractionDigits: 10 });

const text = (s: string): string | null => s.trim() || null;
const ok = <R>(row: R): RowResult<R> => ({ ok: true, row });
const oneOf = <T extends string>(list: readonly T[], value: string): T | null =>
  (list as readonly string[]).includes(value) ? (value as T) : null;
const rating = (s: string): Rating => {
  const n = Number(s);
  return Number.isInteger(n) && n >= 1 && n <= 5 ? (n as Rating) : null;
};

/** Un ID se compara sin mayúsculas y sin espacios en los bordes. */
export const idKey = (id: string | null): string => (id ?? '').trim().toLowerCase();

/**
 * Siguiente ID libre de la serie: `H-04`, `H-05` → `H-06`; sin ninguno, `H-01`. Sin distinguir mayúsculas, y nunca
 * uno que ya exista aunque la serie tenga huecos o formatos raros.
 */
export function nextId(prefix: string, existing: readonly (string | null)[]): string {
  const pattern = new RegExp(`^${prefix.toLowerCase()}-(\\d+)$`);
  const taken = new Set(existing.map(idKey));
  let max = 0;
  for (const id of taken) {
    const n = pattern.exec(id)?.[1];
    if (n !== undefined) max = Math.max(max, Number(n));
  }
  let candidate = max + 1;
  while (taken.has(`${prefix.toLowerCase()}-${String(candidate).padStart(2, '0')}`)) candidate += 1;
  return `${prefix}-${String(candidate).padStart(2, '0')}`;
}

/** Aviso del campo ID: obligatorio y distinto del de las demás filas de la sección (T034). `null` si está bien. */
export function idError(value: string, others: readonly (string | null)[]): string | null {
  const id = value.trim();
  if (id === '') return 'El ID es obligatorio.';
  const clash = others.find((o) => idKey(o) === idKey(id));
  return clash === undefined ? null : `El ID ${(clash ?? '').trim()} ya está en otra fila.`;
}

// ── Hitos ──
export const MILESTONE_STATUSES: readonly MilestoneStatus[] = [
  'Saludable',
  'Atención',
  'En riesgo',
  'Crítico',
  'Completado',
];
export interface MilestoneForm {
  milestoneId: string;
  name: string;
  owner: string;
  date: string;
  acceptanceCriteria: string;
  status: string;
  [key: string]: string;
}
export const EMPTY_MILESTONE: MilestoneForm = {
  milestoneId: '',
  name: '',
  owner: '',
  date: '',
  acceptanceCriteria: '',
  status: '',
};
export const MILESTONE_LABELS: Record<keyof MilestoneForm, string> = {
  milestoneId: 'ID',
  name: 'Hito',
  owner: 'Responsable',
  date: 'Fecha',
  acceptanceCriteria: 'Criterio de aceptación',
  status: 'Estado',
};
export const milestoneToForm = (r: MilestoneRecord): MilestoneForm => ({
  milestoneId: r.milestoneId ?? '',
  name: r.name,
  owner: r.owner ?? '',
  date: r.date ?? '',
  acceptanceCriteria: r.acceptanceCriteria ?? '',
  status: r.status ?? '',
});
export const blankMilestone = (rows: readonly MilestoneRecord[]): MilestoneForm => ({
  ...EMPTY_MILESTONE,
  milestoneId: nextId(
    'H',
    rows.map((r) => r.milestoneId),
  ),
});
export function formToMilestone(f: MilestoneForm): RowResult<MilestoneRecord> {
  if (f.name.trim() === '') return { ok: false, errors: { name: 'El nombre del hito es obligatorio.' } };
  return ok({
    milestoneId: text(f.milestoneId),
    name: f.name.trim(),
    owner: text(f.owner),
    date: text(f.date),
    acceptanceCriteria: text(f.acceptanceCriteria),
    status: oneOf(MILESTONE_STATUSES, f.status),
  });
}

// ── RAID ──
export const RAID_TYPES: readonly RaidType[] = ['Riesgo', 'Incidencia', 'Dependencia', 'Supuesto'];
export const RAID_STATUSES: readonly RaidStatus[] = ['Abierto', 'En mitigación', 'Cerrado', 'Materializado'];
export interface RaidForm {
  itemId: string;
  type: string;
  description: string;
  probability: string;
  impact: string;
  affectedAnchor: string;
  owner: string;
  mitigation: string;
  triggerEvent: string;
  contingency: string;
  reviewDate: string;
  status: string;
  [key: string]: string;
}
export const EMPTY_RAID: RaidForm = {
  itemId: '',
  type: '',
  description: '',
  probability: '',
  impact: '',
  affectedAnchor: '',
  owner: '',
  mitigation: '',
  triggerEvent: '',
  contingency: '',
  reviewDate: '',
  status: '',
};
export const RAID_LABELS: Record<keyof RaidForm, string> = {
  itemId: 'ID',
  type: 'Tipo',
  description: 'Descripción',
  probability: 'Probabilidad',
  impact: 'Impacto',
  affectedAnchor: 'Ancla afectada',
  owner: 'Responsable',
  mitigation: 'Mitigación',
  triggerEvent: 'Evento disparador',
  contingency: 'Contingencia',
  reviewDate: 'Fecha de revisión',
  status: 'Estado',
};
export const raidToForm = (r: RaidRecord): RaidForm => ({
  itemId: r.itemId ?? '',
  type: r.type,
  description: r.description ?? '',
  probability: r.probability === null ? '' : String(r.probability),
  impact: r.impact === null ? '' : String(r.impact),
  affectedAnchor: r.affectedAnchor ?? '',
  owner: r.owner ?? '',
  mitigation: r.mitigation ?? '',
  triggerEvent: r.triggerEvent ?? '',
  contingency: r.contingency ?? '',
  reviewDate: r.reviewDate ?? '',
  status: r.status ?? '',
});
export const blankRaid = (rows: readonly RaidRecord[]): RaidForm => ({
  ...EMPTY_RAID,
  itemId: nextId(
    'R',
    rows.map((r) => r.itemId),
  ),
  type: 'Riesgo',
  status: 'Abierto',
});
export function formToRaid(f: RaidForm): RowResult<RaidRecord> {
  if (f.description.trim() === '')
    return { ok: false, errors: { description: 'La descripción es obligatoria.' } };
  return ok({
    itemId: text(f.itemId),
    type: oneOf(RAID_TYPES, f.type) ?? 'Riesgo',
    description: f.description.trim(),
    probability: rating(f.probability),
    impact: rating(f.impact),
    affectedAnchor: oneOf(ANCHORS, f.affectedAnchor),
    owner: text(f.owner),
    mitigation: text(f.mitigation),
    triggerEvent: text(f.triggerEvent),
    contingency: text(f.contingency),
    reviewDate: text(f.reviewDate),
    status: oneOf(RAID_STATUSES, f.status),
  });
}
export const ANCHOR_OPTIONS: readonly { value: string; label: string }[] = [
  { value: '', label: 'Ninguna' },
  ...ANCHORS.map((a: AnchorName) => ({ value: a, label: ANCHOR_LABELS[a] })),
];

// ── Pruebas ──
export const TEST_RESULTS: readonly TestResult[] = ['Pasa', 'No pasa', 'Pendiente'];
export const SEVERITIES: readonly Severity[] = ['Crítica', 'Alta', 'Media', 'Baja', 'N-A'];
export interface TestForm {
  testId: string;
  name: string;
  result: string;
  severity: string;
  comment: string;
  scheduledDate: string;
  executedDate: string;
  [key: string]: string;
}
export const EMPTY_TEST: TestForm = {
  testId: '',
  name: '',
  result: '',
  severity: '',
  comment: '',
  scheduledDate: '',
  executedDate: '',
};
export const TEST_LABELS: Record<keyof TestForm, string> = {
  testId: 'ID',
  name: 'Prueba',
  result: 'Resultado',
  severity: 'Severidad si falla',
  comment: 'Comentario',
  scheduledDate: 'Fecha programada',
  executedDate: 'Fecha de ejecución',
};
export const testToForm = (r: TestRecord): TestForm => ({
  testId: r.testId ?? '',
  name: r.name,
  result: r.result ?? '',
  severity: r.severity ?? '',
  comment: r.comment ?? '',
  scheduledDate: r.scheduledDate ?? '',
  executedDate: r.executedDate ?? '',
});
export const blankTest = (rows: readonly TestRecord[]): TestForm => ({
  ...EMPTY_TEST,
  testId: nextId(
    'PR',
    rows.map((r) => r.testId),
  ),
  result: 'Pendiente',
});
export function formToTest(f: TestForm): RowResult<TestRecord> {
  if (f.name.trim() === '') return { ok: false, errors: { name: 'El nombre de la prueba es obligatorio.' } };
  return ok({
    testId: text(f.testId),
    name: f.name.trim(),
    result: oneOf(TEST_RESULTS, f.result),
    severity: oneOf(SEVERITIES, f.severity),
    comment: text(f.comment),
    scheduledDate: text(f.scheduledDate),
    executedDate: text(f.executedDate),
  });
}

// ── Beneficios ──
export interface BenefitForm {
  name: string;
  type: string;
  kpi: string;
  baseline: string;
  target: string;
  actual: string;
  measurementDate: string;
  status: string;
  [key: string]: string;
}
export const EMPTY_BENEFIT: BenefitForm = {
  name: '',
  type: '',
  kpi: '',
  baseline: '',
  target: '',
  actual: '',
  measurementDate: '',
  status: '',
};
export const BENEFIT_LABELS: Record<keyof BenefitForm, string> = {
  name: 'Beneficio',
  type: 'Tipo de beneficio',
  kpi: 'KPI',
  baseline: 'Línea base',
  target: 'Meta',
  actual: 'Valor real medido',
  measurementDate: 'Fecha de medición',
  status: 'Estado',
};
export const benefitToForm = (r: BenefitRecord): BenefitForm => ({
  name: r.name,
  type: r.type ?? '',
  kpi: r.kpi ?? '',
  baseline: amountText(r.baseline),
  target: amountText(r.target),
  actual: amountText(r.actual),
  measurementDate: r.measurementDate ?? '',
  status: r.status ?? '',
});
export const blankBenefit = (): BenefitForm => ({ ...EMPTY_BENEFIT });
export function formToBenefit(f: BenefitForm): RowResult<BenefitRecord> {
  const errors: FormErrors = {};
  if (f.name.trim() === '') errors.name = 'El nombre del beneficio es obligatorio.';
  const nums = {} as Record<'baseline' | 'target' | 'actual', number | null>;
  for (const key of ['baseline', 'target', 'actual'] as const) {
    const n = parseNumber(f[key]);
    if (Number.isNaN(n)) errors[key] = NUMBER_HINT;
    nums[key] = n;
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return ok({
    name: f.name.trim(),
    type: oneOf(BENEFIT_TYPES as readonly BenefitType[], f.type),
    kpi: text(f.kpi),
    baseline: nums.baseline,
    target: nums.target,
    measurementDate: text(f.measurementDate),
    actual: nums.actual,
    status: text(f.status),
  });
}
