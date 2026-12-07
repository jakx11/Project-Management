import { ANNEX_A_PARAMS, ANCHORS, MANUAL_FACTORS } from '../domain/types';
import { validateSection } from '../main/validation';
import { SECTIONS, type GeneralData, type Project, type SectionRows } from '../model';
import { composeWrites } from './compose';
import { planImport } from './plan';
import { CASES, createRng, randomCase } from './test-generator';
import type { AppView, ImportPlan } from './types';

// T212 — propiedad AC4, capa pura: «ningún valor existente cambia» (plan §5, las seis afirmaciones), con un
// generador de semilla fija. Si falla, el mensaje dice la semilla y el caso para reproducirlo.
//
// El oráculo de «vacío» y de identidad se escribe AQUÍ, copiado de la página `importacion-excel.md` §1 y §2, y no
// se importa de `empty`/`keys`: si la propiedad usara esas funciones, una mutación en ellas cambiaría a la vez el
// plan y la vara con que se mide, y la propiedad no podría fallar (mutación de control de T212).

const SEED = 20261206;
type IdSection = 'milestones' | 'raid' | 'tests';
const ID_SECTIONS: readonly IdSection[] = ['milestones', 'raid', 'tests'];
const ID_FIELD = { milestones: 'milestoneId', raid: 'itemId', tests: 'testId' } as const;
const CONTROL_POINT_FIELDS = [
  'plannedDate',
  'actualDate',
  'decision',
  'approver',
  'cyberOtConformity',
  'notes',
] as const;

const blank = (v: unknown): boolean =>
  v === null || v === undefined || (typeof v === 'string' && v.trim() === '');
/** §1: vacío en Datos generales (el nombre nunca; `Activo` y `0` son valores). */
const isEmptyGeneral = (field: string, v: unknown): boolean => field !== 'name' && blank(v);
/** §1: vacío en una casilla PC. */
const isEmptyControlPointField = (field: string, v: unknown): boolean =>
  field === 'decision' ? v === 'Pendiente' : field === 'cyberOtConformity' ? v === 'No aplica' : blank(v);
const isTechGroupEmpty = (c: SectionRows['classification']): boolean =>
  c.techChecklist === null && !c.techForced && c.factors.techComplexity === null;
/** «Mismo valor»: texto recortado, `null` ≡ vacío; lo demás exacto. */
const sameValue = (a: unknown, b: unknown): boolean =>
  blank(a) || blank(b)
    ? blank(a) && blank(b)
    : typeof a === 'string' && typeof b === 'string'
      ? a.trim() === b.trim()
      : JSON.stringify(a) === JSON.stringify(b);
/** §2: ID recortado y sin mayúsculas; nombre de beneficio sin tildes, mayúsculas ni signos. */
const rowKey = (section: IdSection, row: Record<string, unknown>): string | null => {
  const raw = row[ID_FIELD[section]];
  const key = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  return key === '' ? null : key;
};
const benefitKey = (name: string): string | null => {
  const key = name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return key === '' ? null : key;
};
const GENERAL_FIELDS = Object.keys(randomCase(createRng(1)).app.general) as (keyof GeneralData)[];

const view = (projects: Project[]): AppView => ({
  projects,
  folderIds: new Set(),
  draftSections: () => [],
});

const planFor = (app: Project, book: Parameters<typeof planImport>[0][number]): ImportPlan => {
  const [plan] = planImport([book], view([app]), ANNEX_A_PARAMS, { complete: app.id });
  if (plan === undefined) throw new Error('sin plan');
  return plan;
};

/** Lo que queda en la app tras aplicar el plan con «completar» (o la app igual si no hay nada que aplicar). */
function applyComplete(app: Project, plan: ImportPlan): Project {
  if (!plan.choices.includes('complete')) return app;
  const write = composeWrites(plan, { sourceId: plan.sourceId, action: 'complete' });
  if (write.kind !== 'complete') throw new Error('se esperaba completar');
  return { ...app, ...write.sections };
}

/** (1) y (4): un campo de la app no vacío queda idéntico; un campo que cambió estaba vacío. */
function checkFields(a: Project, r: Project): void {
  for (const field of GENERAL_FIELDS) {
    const changed = !sameValue(a.general[field], r.general[field]);
    if (!isEmptyGeneral(field, a.general[field]))
      expect(r.general[field], `general.${field}`).toEqual(a.general[field]);
    if (changed)
      expect(isEmptyGeneral(field, a.general[field]), `general.${field} cambió sin estar vacío`).toBe(true);
  }
  const ac = a.classification;
  const rc = r.classification;
  for (const f of MANUAL_FACTORS.filter((x) => x !== 'techComplexity'))
    if (ac.factors[f] !== null) expect(rc.factors[f], `factors.${f}`).toBe(ac.factors[f]);
  for (const anchor of ANCHORS)
    if (ac.anchors[anchor] !== null) expect(rc.anchors[anchor], `anchors.${anchor}`).toBe(ac.anchors[anchor]);
  if (!isTechGroupEmpty(ac)) {
    expect(rc.techChecklist).toEqual(ac.techChecklist);
    expect(rc.techForced).toBe(ac.techForced);
    expect(rc.factors.techComplexity).toBe(ac.factors.techComplexity);
  }
  a.controlPoints.forEach((point, i) => {
    const after = r.controlPoints[i];
    expect(after?.n, `PC en la posición ${String(i)}`).toBe(point.n);
    for (const field of CONTROL_POINT_FIELDS) {
      const before = point[field];
      if (!isEmptyControlPointField(field, before))
        expect(after?.[field], `PC${String(point.n)}.${field}`).toEqual(before);
      else if (!sameValue(before, after?.[field])) expect(isEmptyControlPointField(field, before)).toBe(true);
    }
  });
}

/** (2) y (3): cada elemento de la app sigue idéntico y en su posición; los agregados traen identidad nueva. */
function checkElements(a: Project, r: Project): void {
  for (const section of ID_SECTIONS) {
    const before = a[section] as unknown as Record<string, unknown>[];
    const after = r[section] as unknown as Record<string, unknown>[];
    expect(after.slice(0, before.length), section).toEqual(before);
    const known = new Set(before.map((row) => rowKey(section, row)));
    for (const row of after.slice(before.length)) {
      const key = rowKey(section, row);
      expect(key, `${section}: agregado sin ID`).not.toBeNull();
      expect(known.has(key), `${section}: ${String(key)} ya estaba`).toBe(false);
      known.add(key);
    }
  }
  expect(r.benefits.slice(0, a.benefits.length)).toEqual(a.benefits);
  const names = new Set(a.benefits.map((b) => benefitKey(b.name)));
  for (const benefit of r.benefits.slice(a.benefits.length)) {
    const key = benefitKey(benefit.name);
    expect(key).not.toBeNull();
    expect(names.has(key), `beneficio ${String(key)} ya estaba`).toBe(false);
    names.add(key);
  }
}

/** (6): toda sección escrita valida (con lo guardado como `stored`, como al guardar). */
function checkValid(a: SectionRows, written: Partial<SectionRows>): void {
  for (const section of SECTIONS) {
    if (written[section] === undefined) continue;
    const result = validateSection(section, written[section], a[section]);
    expect(result.ok, `${section}: ${JSON.stringify(result.ok ? [] : result.issues)}`).toBe(true);
  }
}

describe('AC4, AC5, EDGE-2 — propiedad: ningún valor existente cambia (200 casos, semilla fija)', () => {
  it(`las seis afirmaciones de §5 se cumplen en ${String(CASES)} casos (semilla ${String(SEED)})`, () => {
    const rng = createRng(SEED);
    let completed = 0;
    for (let i = 0; i < CASES; i += 1) {
      const { app, book } = randomCase(rng);
      try {
        const plan = planFor(app, book);
        const result = applyComplete(app, plan);
        if (result !== app) completed += 1;
        checkFields(app, result); // (1) y (4)
        checkElements(app, result); // (2) y (3)
        checkValid(app, plan.complete?.sections ?? {}); // (6)
        // (5) idempotencia: el mismo libro sobre el resultado no tiene nada que importar.
        expect(planFor(result, book).state, 'segunda importación').toBe('upToDate');
        // Al crear, el proyecto entero también valida.
        const [created] = planImport([book], view([]), ANNEX_A_PARAMS, 'create');
        if (created?.create != null) checkValid(created.create, created.create);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(`Falla con la semilla ${String(SEED)}, caso ${String(i)}: ${message}`, {
          cause: error,
        });
      }
    }
    // El generador produce casos que de verdad importan algo (no todos «Sin cambios»).
    expect(completed).toBeGreaterThan(CASES / 2);
  });
});
