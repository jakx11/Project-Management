import { validateSection, type ValidationIssue } from '../main/validation';
import { BOOK_SECTIONS, type BookSection as Section, type SectionRows } from '../model';
import { bookText, fieldLabel, noticeDroppedItem, noticeDroppedSection } from './reasons';
import type { Notice } from './types';

// Guarda de la importación (T209): nada que no valide llega a la base. Fuente vinculante:
// `02-DOCS/wiki/pmo/importacion-excel.md` §4 (plan pmo-importacion §4.3). Cada sección resultante pasa por
// `validateSection` con `stored` (los datos viejos de la app no la congelan). Un problema que apunta a un campo o
// elemento añadido por la importación descarta ese campo o elemento, con aviso, y se revalida (máximo dos pasadas);
// si la sección sigue sin validar, se descarta entera. Función pura.

/** Pasadas de descarte fino antes de descartar la sección entera. */
const MAX_PASSES = 2;

export interface GuardResult {
  /** Solo las secciones que validan; una sección descartada no aparece. */
  sections: Partial<SectionRows>;
  dropped: Notice[];
}

type PathKey = string | number;
type Rows = Record<string, unknown> | Record<string, unknown>[];

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const dropped = (text: string): Notice => ({ kind: 'dropped', text });

/** `general.plannedEndDate` → `['plannedEndDate']`; `milestones[3].date` → `[3, 'date']`. */
function pathOf(section: Section, field: string): PathKey[] {
  const rest = field.slice(section.length);
  return [...rest.matchAll(/\[(\d+)\]|\.([^.[\]]+)/g)].map((m) =>
    m[1] !== undefined ? Number(m[1]) : (m[2] ?? ''),
  );
}

/** Texto con que `rowIdIssues` marca un ID repetido (`main/validation.ts`). */
const REPEATED_ID = 'ya está en otra fila';
/** «el ID {id} ya está en otra fila»: el único motivo que trae texto del libro (el ID crudo). */
const REPEATED_REASON = /^el ID ([\s\S]*) ya está en otra fila$/u;

/**
 * El motivo de un problema sin el lugar («Hitos, fila 2 — ID hito: …») y en minúscula inicial. El ID crudo de un
 * repetido entra recortado y sin caracteres de control (§6).
 */
function reasonOf(issue: ValidationIssue): string {
  const cut = issue.message.indexOf(': ');
  const text = (cut === -1 ? issue.message : issue.message.slice(cut + 2)).trim().replace(/\.+$/, '');
  const reason = text.charAt(0).toLowerCase() + text.slice(1);
  const repeated = REPEATED_REASON.exec(reason);
  return repeated === null ? reason : `el ID ${bookText(repeated[1] ?? '')} ${REPEATED_ID}`;
}

function getAt(value: unknown, path: readonly PathKey[]): unknown {
  return path.reduce<unknown>(
    (acc, key) =>
      typeof acc === 'object' && acc !== null ? (acc as Record<PathKey, unknown>)[key] : undefined,
    value,
  );
}

function setAt(target: unknown, path: readonly PathKey[], value: unknown): void {
  const parent = getAt(target, path.slice(0, -1));
  const key = path.at(-1);
  if (typeof parent === 'object' && parent !== null && key !== undefined)
    (parent as Record<PathKey, unknown>)[key] = structuredClone(value);
}

/** Campos que se descartan juntos o en lugar del señalado: el problema de fechas apunta a la fecha fin aunque la
 * llenada haya sido la de inicio; el grupo de complejidad tecnológica se llena y se descarta como grupo. */
const RELATED: Partial<Record<Section, Record<string, PathKey[][]>>> = {
  general: { plannedEndDate: [['plannedEndDate'], ['startDate']] },
  classification: {
    techChecklist: [['techChecklist', 'techForced', 'factors.techComplexity']],
    techForced: [['techChecklist', 'techForced', 'factors.techComplexity']],
    techComplexity: [['techChecklist', 'techForced', 'factors.techComplexity']],
  },
};

const splitPath = (key: PathKey): PathKey[] => (typeof key === 'string' ? key.split('.') : [key]);

/** Qué revertir en una sección de objeto (generales, clasificación) para un problema: grupos de rutas, en orden. */
function candidatesFor(section: Section, path: PathKey[]): PathKey[][][] {
  const last = path.at(-1);
  const related = typeof last === 'string' ? RELATED[section]?.[last] : undefined;
  if (related === undefined) return [[path]];
  return related.map((group) => group.flatMap((key) => [splitPath(key)]));
}

/** Nombre del elemento de una lista para el aviso («el hito H-03», «PC2»), con el texto del libro recortado (§6). */
function itemName(section: Section, row: unknown): string {
  const r = (typeof row === 'object' && row !== null ? row : {}) as Record<string, unknown>;
  const id = (key: string) => (typeof r[key] === 'string' ? bookText(r[key]) : '');
  switch (section) {
    case 'controlPoints':
      return `PC${String(r.n)}`;
    case 'milestones':
      return id('milestoneId') === '' ? 'un hito sin ID' : `el hito ${id('milestoneId')}`;
    case 'raid':
      return id('itemId') === '' ? 'un elemento RAID sin ID' : `el elemento RAID ${id('itemId')}`;
    case 'tests':
      return id('testId') === '' ? 'una prueba sin ID' : `la prueba ${id('testId')}`;
    default:
      return `el beneficio «${id('name')}»`;
  }
}

/** Identidad para detectar repetidos en una lista (número de PC, ID de fila o nombre). */
function duplicateKey(section: Section, row: unknown): string {
  const r = (typeof row === 'object' && row !== null ? row : {}) as Record<string, unknown>;
  const key = { controlPoints: 'n', milestones: 'milestoneId', raid: 'itemId', tests: 'testId' }[
    section as 'controlPoints'
  ];
  return String(r[key] ?? '')
    .trim()
    .toLowerCase();
}

interface Fix {
  rows: Rows;
  notices: Notice[];
}

/** Descarta en una sección de objeto los campos llenados a los que apunta cada problema. `null` si no pudo. */
function fixObject(
  section: Section,
  stored: unknown,
  rows: Record<string, unknown>,
  issues: ValidationIssue[],
): Fix | null {
  const next = structuredClone(rows);
  const notices: Notice[] = [];
  for (const issue of issues) {
    const path = pathOf(section, issue.field);
    const group = candidatesFor(section, path).find((paths) =>
      paths.some((p) => !same(getAt(next, p), getAt(stored, p))),
    );
    if (group === undefined) continue;
    for (const p of group) setAt(next, p, getAt(stored, p));
    const shown = group.find((p) => !same(getAt(rows, p), getAt(stored, p))) ?? path;
    notices.push(dropped(noticeDroppedItem(fieldLabel(String(shown.at(-1))), reasonOf(issue))));
  }
  return notices.length === 0 ? null : { rows: next, notices };
}

/** Problema de repetido: ID de fila que choca con otro, o un problema de toda la sección (PC repetido, máximo). */
const isRepeat = (section: Section, issue: ValidationIssue): boolean =>
  issue.field === section || issue.message.includes(REPEATED_ID);

/** Descarta en una lista los elementos agregados (o los campos llenados de una casilla PC) con problema. */
function fixList(
  section: Section,
  stored: unknown,
  rows: Record<string, unknown>[],
  issues: ValidationIssue[],
): Fix | null {
  const old = Array.isArray(stored) ? (stored as unknown[]) : [];
  const next = structuredClone(rows);
  const remove = new Map<number, ValidationIssue>();
  const notices: Notice[] = [];
  // Un repetido solo se juzga cuando ya se quitaron los elementos con problemas propios: si el anterior con el que
  // choca se descarta en esta pasada, el siguiente ya no repite (por eso hay una segunda pasada).
  const own = issues.filter((issue) => !isRepeat(section, issue));
  for (const issue of own.length > 0 ? own : issues) {
    const [index, ...rest] = pathOf(section, issue.field);
    if (typeof index !== 'number') {
      // Problema de la sección (p. ej. PC repetido): se descartan los agregados que repiten a uno anterior.
      const seen = new Set<string>();
      rows.forEach((row, i) => {
        const key = duplicateKey(section, row);
        if (i >= old.length && seen.has(key) && !remove.has(i)) remove.set(i, issue);
        seen.add(key);
      });
      continue;
    }
    if (index >= old.length) {
      if (!remove.has(index)) remove.set(index, issue);
      continue;
    }
    // Elemento guardado: solo una casilla PC puede traer campos llenados por la importación.
    const path = [index, ...rest];
    if (section === 'controlPoints' && rest.length > 0 && !same(getAt(next, path), getAt(old, path))) {
      setAt(next, path, getAt(old, path));
      notices.push(
        dropped(
          noticeDroppedItem(
            `${itemName(section, rows[index])} · ${fieldLabel(String(rest.at(-1)))}`,
            reasonOf(issue),
          ),
        ),
      );
    }
  }
  for (const [i, issue] of remove)
    notices.push(dropped(noticeDroppedItem(itemName(section, rows[i]), reasonOf(issue))));
  if (notices.length === 0) return null;
  return { rows: next.filter((_, i) => !remove.has(i)), notices };
}

function guardSection(
  section: Section,
  stored: unknown,
  candidate: unknown,
): { value?: unknown; notices: Notice[] } {
  let rows = structuredClone(candidate) as Rows;
  const notices: Notice[] = [];
  for (let pass = 0; pass < MAX_PASSES; pass += 1) {
    const result = validateSection(section, rows, stored);
    if (result.ok) return { value: result.value, notices };
    const fix = Array.isArray(rows)
      ? fixList(section, stored, rows, result.issues)
      : fixObject(section, stored, rows, result.issues);
    if (fix === null) break;
    rows = fix.rows;
    notices.push(...fix.notices);
  }
  const final = validateSection(section, rows, stored);
  if (final.ok) return { value: final.value, notices };
  const first = final.issues[0];
  return {
    notices: [dropped(noticeDroppedSection(section, first === undefined ? 'no es válida' : reasonOf(first)))],
  };
}

/**
 * Valida cada sección de `candidate` contra lo guardado (`stored`: el proyecto de la app, o uno vacío al crear) y
 * descarta lo añadido que no valida (§4.3). Devuelve solo las secciones que validan y los avisos `dropped`.
 */
export function guardSections(stored: SectionRows, candidate: Partial<SectionRows>): GuardResult {
  const sections: Record<string, unknown> = {};
  const notices: Notice[] = [];
  for (const section of BOOK_SECTIONS) {
    if (candidate[section] === undefined) continue;
    const result = guardSection(section, stored[section], candidate[section]);
    if ('value' in result) sections[section] = result.value;
    notices.push(...result.notices);
  }
  return { sections: sections as Partial<SectionRows>, dropped: notices };
}
