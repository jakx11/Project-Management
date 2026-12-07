import type { MilestoneRecord, RaidRecord, TestRecord } from '../model';
import { nextId } from '../ui/row-forms';

// Identidad de los elementos de lista al importar (T206). Fuente vinculante: `02-DOCS/wiki/pmo/importacion-excel.md`
// §2 (plan pmo-importacion §4.3). Funciones puras.

/** Secciones cuyos elementos tienen ID de fila. */
export type IdSection = 'milestones' | 'raid' | 'tests';

export interface IdRows {
  milestones: MilestoneRecord;
  raid: RaidRecord;
  tests: TestRecord;
}

/** Campo del ID de cada sección (el mismo que valida `rowIdIssues`). */
export const ROW_ID_FIELD = { milestones: 'milestoneId', raid: 'itemId', tests: 'testId' } as const;

/** Prefijo con que la app genera IDs (`row-forms.ts`): `H-NN`, `R-NN`, `PR-NN`. */
export const ID_PREFIX: Record<IdSection, string> = { milestones: 'H', raid: 'R', tests: 'PR' };

/** ID de hito, RAID o prueba recortado y sin distinguir mayúsculas; `null` si no hay ID. */
export function itemKey(id: string | null | undefined): string | null {
  const key = (id ?? '').trim().toLowerCase();
  return key === '' ? null : key;
}

/** Identidad de una fila de una sección con ID. */
export function rowKey(section: IdSection, row: Partial<Record<string, unknown>>): string | null {
  const raw = row[ROW_ID_FIELD[section]];
  return typeof raw === 'string' ? itemKey(raw) : null;
}

/** Nombre de beneficio sin tildes, sin mayúsculas, sin signos y con espacios colapsados; `null` si queda vacío. */
export function benefitKey(name: string | null | undefined): string | null {
  const key = (name ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return key === '' ? null : key;
}

/** Siguiente ID libre de la sección con la regla `nextId` de la app (máximo del prefijo más uno, dos cifras). */
export const nextItemId = (section: IdSection, taken: readonly (string | null)[]): string =>
  nextId(ID_PREFIX[section], taken);
