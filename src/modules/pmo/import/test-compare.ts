import { suggestedApproversFor } from '../domain/control-points';
import { countMarked, techScoreFor } from '../domain/tech-checklist';
import type { ClassificationData, ControlPointRecord, Project } from '../model';
import { BOOK_SECTIONS } from '../model';

// Solo pruebas. Comparador «igual» de la importación (plan pmo-importacion §5; T220 y T223). Compara las siete
// secciones con igualdad profunda y orden de filas. Ignora lo que no es dato capturado (`createdAt`, `updatedAt`,
// `lastPublishedAt`, `paramsSnapshot`, `lastLevel`, `publicationStatus`; `refresh` los reescribe) y el `id` con
// `ignoreId`. Las únicas diferencias que puede aceptar son las (a)–(c) de §5, ligadas a R5, y solo si se piden.

export type AcceptedDifference = 'approverSuggested' | 'techForcedEqualsDerived' | 'benefitStatusFree';

export interface CompareOptions {
  ignoreId?: boolean;
  accept?: AcceptedDifference[];
}

const show = (value: unknown): string => JSON.stringify(value) ?? 'undefined';

/** Rutas de hoja con valores distintos, en orden de recorrido. */
function diff(a: unknown, b: unknown, at: string, out: { path: string; a: unknown; b: unknown }[]): void {
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) out.push({ path: `${at}.length`, a: a.length, b: b.length });
    for (let i = 0; i < Math.min(a.length, b.length); i++) diff(a[i], b[i], `${at}[${String(i)}]`, out);
    return;
  }
  if (
    typeof a === 'object' &&
    a !== null &&
    typeof b === 'object' &&
    b !== null &&
    !Array.isArray(a) &&
    !Array.isArray(b)
  ) {
    const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])];
    for (const key of keys)
      diff((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key], `${at}.${key}`, out);
    return;
  }
  if (!Object.is(a, b) && !(a === 0 && b === 0)) out.push({ path: at, a, b });
}

const normal = (text: string): string => text.trim().toLowerCase();

/** (a) Un aprobador igual a un texto sugerido de ese PC de un lado y `null` del otro. */
function isSuggestedApprover(point: ControlPointRecord | undefined, x: unknown, y: unknown): boolean {
  if (point === undefined) return false;
  const suggested = suggestedApproversFor(point.n).map(normal);
  const check = (value: unknown, other: unknown) =>
    other === null && typeof value === 'string' && suggested.includes(normal(value));
  return check(x, y) || check(y, x);
}

/** (b) Un lado forzado con la calificación igual a la que da su lista; el otro, la misma lista sin forzar. */
function forcedEqualsDerived(a: ClassificationData, b: ClassificationData): boolean {
  const check = (forced: ClassificationData, plain: ClassificationData): boolean =>
    forced.techForced &&
    !plain.techForced &&
    forced.techChecklist !== null &&
    show(forced.techChecklist) === show(plain.techChecklist) &&
    forced.factors.techComplexity === techScoreFor(countMarked(forced.techChecklist)) &&
    plain.factors.techComplexity === null;
  return check(a, b) || check(b, a);
}

export function sameProjectData(
  a: Project,
  b: Project,
  opts: CompareOptions = {},
): { equal: boolean; differences: string[] } {
  const accept = new Set(opts.accept ?? []);
  const found: { path: string; a: unknown; b: unknown }[] = [];
  if (!opts.ignoreId && a.id !== b.id) found.push({ path: 'id', a: a.id, b: b.id });
  for (const section of BOOK_SECTIONS) diff(a[section], b[section], section, found);

  const techAccepted =
    accept.has('techForcedEqualsDerived') && forcedEqualsDerived(a.classification, b.classification);
  const differences = found
    .filter(({ path, a: x, b: y }) => {
      const approver = /^controlPoints\[(\d+)\]\.approver$/.exec(path);
      if (approver !== null && accept.has('approverSuggested'))
        return !isSuggestedApprover(a.controlPoints[Number(approver[1])], x, y);
      if (
        techAccepted &&
        (path === 'classification.techForced' || path === 'classification.factors.techComplexity')
      )
        return false;
      if (accept.has('benefitStatusFree') && /^benefits\[\d+\]\.status$/.test(path)) return false;
      return true;
    })
    .map(({ path, a: x, b: y }) => `${path}: ${show(x)} ≠ ${show(y)}`);
  return { equal: differences.length === 0, differences };
}
