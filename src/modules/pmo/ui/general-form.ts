import { PHASES } from '../domain/types';
import type { GeneralData, ProjectStatus, ScheduleMode } from '../model';
import { parseNumber } from '../../../renderer/ui/format';

// Datos generales como texto de formulario (CA-16: el borrador guarda lo que la persona escribió, también a medias).
// El % de avance ya no se captura (viene del cronograma): no es un campo del formulario ni del borrador. Vacío = sin dato. Los números se escriben como en pantalla: `420.000`, `31,5`.

export const STATUSES: readonly ProjectStatus[] = ['Activo', 'En pausa', 'Cerrado'];

export const GENERAL_FIELDS = [
  'name',
  'projectType',
  'phase',
  'status',
  'location',
  'businessOwner',
  'sponsor',
  'projectManager',
  'itBusinessPartner',
  'startDate',
  'plannedEndDate',
  'actualStartDate',
  'actualEndDate',
  'approvedBudgetUsd',
  'executedBudgetUsd',
  'pendingDecision',
  'statusComment',
] as const;
export type GeneralField = (typeof GENERAL_FIELDS)[number];
export type GeneralForm = Record<GeneralField, string>;

const NUMERIC = new Set<GeneralField>(['approvedBudgetUsd', 'executedBudgetUsd']);

export const numText = (n: number | null): string =>
  n === null ? '' : n.toLocaleString('es-ES', { useGrouping: 'always', maximumFractionDigits: 2 });

export function generalToForm(general: GeneralData): GeneralForm {
  const form = {} as GeneralForm;
  for (const field of GENERAL_FIELDS) {
    const value = general[field];
    form[field] = typeof value === 'number' ? numText(value) : (value ?? '');
  }
  return form;
}

export type GeneralResult =
  { ok: true; value: GeneralData } | { ok: false; errors: Partial<Record<GeneralField, string>> };

export const NUMBER_HINT = 'Escribe un número con coma decimal, por ejemplo 420.000 o 31,5.';

/**
 * `progressPct`: el valor de referencia guardado; el formulario no lo toca (D-6). `scheduleMode`: el modo del
 * proyecto (no se cambia desde el formulario; solo «Activar cronograma» lo cambia). Un borrador de antes de la 1.2 no
 * trae las fechas reales: valen vacío.
 */
export function formToGeneral(
  form: GeneralForm,
  progressPct: number | null,
  scheduleMode: ScheduleMode = 'con',
): GeneralResult {
  const errors: Partial<Record<GeneralField, string>> = {};
  const text = (field: GeneralField): string | null => (form[field] ?? '').trim() || null;
  const value: Record<string, unknown> = { scheduleProgressPct: progressPct, scheduleMode };
  for (const field of GENERAL_FIELDS) {
    if (NUMERIC.has(field)) {
      const n = parseNumber(form[field] ?? '');
      if (Number.isNaN(n)) errors[field] = NUMBER_HINT;
      value[field] = n;
    } else value[field] = text(field);
  }
  if (text('name') === null) errors.name = 'El nombre del proyecto es obligatorio.';
  value.name = (form.name ?? '').trim();
  if (value.phase !== null && !(PHASES as readonly string[]).includes(value.phase as string))
    errors.phase = 'Elige una de las 7 fases PULSE.';
  if (value.status !== null && !(STATUSES as readonly string[]).includes(value.status as string))
    errors.status = 'Elige Activo, En pausa o Cerrado.';
  return Object.keys(errors).length > 0
    ? { ok: false, errors }
    : { ok: true, value: value as unknown as GeneralData };
}

/** Los problemas del servicio (`general.startDate`) → mensaje por campo del formulario. */
export function issuesToErrors(
  issues: readonly { field: string; message: string }[],
): Partial<Record<GeneralField, string>> {
  const errors: Partial<Record<GeneralField, string>> = {};
  for (const { field, message } of issues) {
    const key = field.replace(/^general\./, '') as GeneralField;
    if ((GENERAL_FIELDS as readonly string[]).includes(key)) errors[key] = message;
  }
  return errors;
}
