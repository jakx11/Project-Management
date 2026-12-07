import { suggestedApproversFor, type ControlPointNumber } from '../domain/control-points';
import type { Rating } from '../domain/types';
import type { ClassificationData, ControlPointRecord, GeneralData } from '../model';

// «Vacío» por campo y comparación «mismo valor» de la importación (T206). Fuente vinculante:
// `02-DOCS/wiki/pmo/importacion-excel.md` §1 y §3 (plan pmo-importacion §4.2). Funciones puras.

/** `null`, `undefined` o texto en blanco: «sin valor». `0` y `false` son valores. */
export const isBlank = (value: unknown): boolean =>
  value === null || value === undefined || (typeof value === 'string' && value.trim() === '');

/**
 * «Mismo valor»: texto recortado en los bordes y distinguiendo mayúsculas (`null` ≡ texto vacío); números, fechas
 * ISO y booleanos exactos (0 ≡ -0); listas casilla a casilla.
 */
export function sameValue(a: unknown, b: unknown): boolean {
  if (isBlank(a) || isBlank(b)) return isBlank(a) && isBlank(b);
  if (typeof a === 'string' && typeof b === 'string') return a.trim() === b.trim();
  if (Array.isArray(a) && Array.isArray(b))
    return a.length === b.length && a.every((item, i) => sameValue(item, b[i]));
  // `===` hace 0 ≡ -0; `Object.is` mantiene NaN ≡ NaN.
  return a === b || Object.is(a, b);
}

/** Datos generales: vacío = `null` (o texto en blanco). `name` nunca está vacío (no se llena); `Activo` es valor. */
export function isEmptyGeneral(field: keyof GeneralData, value: unknown): boolean {
  if (field === 'name') return false;
  return isBlank(value);
}

/** Una calificación sin calificar. */
export const isEmptyRating = (value: Rating): boolean => value === null;

/** El grupo de complejidad tecnológica está vacío solo si lista, forzado y calificación valen null / false / null. */
export const isTechGroupEmpty = (c: ClassificationData): boolean =>
  c.techChecklist === null && !c.techForced && c.factors.techComplexity === null;

export const CONTROL_POINT_FIELDS = [
  'plannedDate',
  'actualDate',
  'decision',
  'approver',
  'cyberOtConformity',
  'notes',
] as const;
export type ControlPointField = (typeof CONTROL_POINT_FIELDS)[number];

/** Casilla PC: decisión `Pendiente` y conformidad `No aplica` son vacías (L-10); el resto, `null` o en blanco. */
export function isEmptyControlPointField(field: ControlPointField, value: unknown): boolean {
  if (field === 'decision') return value === 'Pendiente';
  if (field === 'cyberOtConformity') return value === 'No aplica';
  return isBlank(value);
}

/** Una casilla sin ningún campo capturado. */
export const isControlPointEmpty = (point: ControlPointRecord): boolean =>
  CONTROL_POINT_FIELDS.every((field) => isEmptyControlPointField(field, point[field]));

const approverKey = (text: string): string => text.trim().toLowerCase();

/**
 * El «Quién aprueba» del libro tal como cuenta para importar (precisión b): igual (recortado, sin distinguir
 * mayúsculas) a cualquiera de los textos sugeridos de ese PC → `null`. Se aplica solo al valor del libro: lo guardado
 * en la app nunca se trata como vacío por esta regla.
 */
export function bookApprover(n: ControlPointNumber, approver: string | null): string | null {
  if (approver === null || isBlank(approver)) return null;
  const key = approverKey(approver);
  return suggestedApproversFor(n).some((text) => approverKey(text) === key) ? null : approver;
}
