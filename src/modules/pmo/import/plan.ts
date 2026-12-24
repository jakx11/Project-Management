import type { ControlPointNumber } from '../domain/control-points';
import { ANCHORS, MANUAL_FACTORS, WEIGHTED_FACTORS, type TeamParams } from '../domain/types';
import { nextFreeId, PROJECT_ID_PATTERN } from '../main/ids';
import {
  BOOK_SECTIONS,
  type BenefitRecord,
  type BookSection as Section,
  type ControlPointRecord,
  type GeneralData,
  type SectionRows,
} from '../model';
import type { ProjectContent } from '../portfolio/model';
import { emptySchedule } from '../schedule/types';
import {
  bookApprover,
  CONTROL_POINT_FIELDS,
  isBlank,
  isControlPointEmpty,
  isEmptyControlPointField,
  isEmptyGeneral,
  isTechGroupEmpty,
  sameValue,
} from './empty';
import { guardSections } from './guard';
import { benefitKey, nextItemId, ROW_ID_FIELD, rowKey, type IdSection } from './keys';
import {
  bookText,
  fieldLabel,
  formatValue,
  invalidReason,
  noticeDraft,
  noticeDroppedItem,
  noticeDroppedSection,
  noticeIdsCreated,
  noticeIdsSkipped,
  noticeRanges,
  noticeRepeated,
  noticeRepeatedBenefit,
  noticeUnnamedBenefits,
  noticeWeights,
  type InvalidCause,
} from './reasons';
import type {
  AppView,
  DiffLine,
  ImportAction,
  ImportMode,
  ImportPlan,
  Line,
  Notice,
  ProjectPreview,
  ProjectState,
} from './types';

// Plan de importación (T210): función pura de (libro, estado de la app, parámetros, modo). Lo que se muestra en la
// vista previa y lo que se escribiría, ya validado. Fuente vinculante de las reglas:
// `02-DOCS/wiki/pmo/importacion-excel.md` (plan pmo-importacion §3.2, §3.3, §4.2 y §4.3). Nunca lee reloj ni disco.

/** Tope de líneas por grupo de la vista previa. */
const MAX_LINES = 200;

const GENERAL_FIELDS: readonly (keyof GeneralData)[] = [
  'name',
  'businessOwner',
  'itBusinessPartner',
  'projectManager',
  'sponsor',
  'location',
  'phase',
  'status',
  'startDate',
  'plannedEndDate',
  'approvedBudgetUsd',
  'executedBudgetUsd',
  'scheduleProgressPct',
  'pendingDecision',
  'statusComment',
  'projectType',
];

/** Calificaciones que se llenan una a una (la de complejidad tecnológica va en su grupo). */
const SINGLE_FACTORS = MANUAL_FACTORS.filter((f) => f !== 'techComplexity');
const ID_SECTIONS: readonly IdSection[] = ['milestones', 'raid', 'tests'];
const POINTS: readonly ControlPointNumber[] = [1, 2, 3, 4, 5, 6, 7];

const clone = <T>(value: T): T => structuredClone(value);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
/** Valor del libro con el texto en blanco como «sin valor». */
const bookValue = <T>(value: T): T | null => (isBlank(value) ? null : value);
const unitOf = (field: string): '%' | undefined => (field === 'scheduleProgressPct' ? '%' : undefined);

const emptyPoint = (n: ControlPointNumber): ControlPointRecord => ({
  n,
  plannedDate: null,
  actualDate: null,
  decision: 'Pendiente',
  approver: null,
  cyberOtConformity: 'No aplica',
  notes: null,
});

/** El proyecto vacío sobre el que se «completa» al crear: solo el nombre y las siete casillas PC. */
function emptyProject(name: string): SectionRows {
  const general = Object.fromEntries(GENERAL_FIELDS.map((f) => [f, null])) as unknown as GeneralData;
  general.name = name;
  return {
    general,
    classification: {
      factors: Object.fromEntries(
        MANUAL_FACTORS.map((f) => [f, null]),
      ) as SectionRows['classification']['factors'],
      techChecklist: null,
      techForced: false,
      anchors: Object.fromEntries(ANCHORS.map((a) => [a, null])) as SectionRows['classification']['anchors'],
    },
    controlPoints: POINTS.map(emptyPoint),
    milestones: [],
    raid: [],
    tests: [],
    benefits: [],
    schedule: emptySchedule(),
    transfer: null,
    plant: null,
  };
}

interface Merge {
  rows: SectionRows;
  differs: DiffLine[];
  notices: Notice[];
}

const diff = (section: Section, label: string, app: unknown, book: unknown, field = ''): DiffLine => ({
  section,
  label,
  app: formatValue(app, unitOf(field)),
  book: formatValue(book, unitOf(field)),
});

function mergeGeneral(m: Merge, book: GeneralData, scheduled: boolean): void {
  const g = m.rows.general as unknown as Record<string, unknown>;
  for (const field of GENERAL_FIELDS) {
    if (scheduled && field === 'scheduleProgressPct') continue;
    const incoming = bookValue(book[field]);
    if (incoming === null) continue;
    if (isEmptyGeneral(field, g[field])) g[field] = incoming;
    else if (!sameValue(g[field], incoming))
      m.differs.push(diff('general', fieldLabel(field), g[field], incoming, field));
  }
}

function mergeClassification(m: Merge, book: SectionRows['classification']): void {
  const c = m.rows.classification;
  const pairs = [
    ...SINGLE_FACTORS.map((f) => [c.factors, book.factors, f] as const),
    ...ANCHORS.map((a) => [c.anchors, book.anchors, a] as const),
  ];
  for (const [mine, theirs, key] of pairs) {
    const app = (mine as Record<string, unknown>)[key];
    const incoming = (theirs as Record<string, unknown>)[key] ?? null;
    if (incoming === null) continue;
    if (app === null) (mine as Record<string, unknown>)[key] = incoming;
    else if (!sameValue(app, incoming))
      m.differs.push(diff('classification', fieldLabel(key), app, incoming));
  }
  // Grupo de complejidad tecnológica: se llena entero solo si los tres están vacíos.
  if (isTechGroupEmpty(book)) return;
  if (isTechGroupEmpty(c)) {
    c.techChecklist = clone(book.techChecklist);
    c.techForced = book.techForced;
    c.factors.techComplexity = book.factors.techComplexity;
    return;
  }
  const group: [string, unknown, unknown][] = [
    ['techComplexity', c.factors.techComplexity, book.factors.techComplexity],
    ['techChecklist', c.techChecklist, book.techChecklist],
    ['techForced', c.techForced, book.techForced],
  ];
  for (const [key, app, incoming] of group)
    if (!sameValue(app, incoming)) m.differs.push(diff('classification', fieldLabel(key), app, incoming));
}

function mergeControlPoints(m: Merge, book: readonly ControlPointRecord[]): void {
  const seen = new Set<number>();
  for (const raw of book) {
    if (seen.has(raw.n)) {
      m.notices.push({ kind: 'dropped', text: noticeRepeated(`PC${String(raw.n)}`) });
      continue;
    }
    seen.add(raw.n);
    const incoming: ControlPointRecord = { ...raw, approver: bookApprover(raw.n, raw.approver) };
    const existing = m.rows.controlPoints.find((p) => p.n === raw.n);
    const point = existing ?? emptyPoint(raw.n);
    const record = point as unknown as Record<string, unknown>;
    for (const field of CONTROL_POINT_FIELDS) {
      const value = incoming[field];
      if (isEmptyControlPointField(field, value)) continue;
      if (isEmptyControlPointField(field, record[field])) record[field] = value;
      else if (!sameValue(record[field], value))
        m.differs.push(
          diff('controlPoints', `PC${String(raw.n)} · ${fieldLabel(field)}`, record[field], value),
        );
    }
    if (existing === undefined && !isControlPointEmpty(point)) m.rows.controlPoints.push(point);
  }
}

/** Campos de un elemento existente que el libro trae distintos (los vacíos de la app tampoco se llenan). */
function differsOf(section: Section, label: string, app: object, book: object, skip: string): DiffLine[] {
  const mine = app as Record<string, unknown>;
  const theirs = book as Record<string, unknown>;
  return Object.keys(mine)
    .filter((key) => key !== skip && !isBlank(theirs[key]) && !sameValue(mine[key], theirs[key]))
    .map((key) => diff(section, `${label} · ${fieldLabel(key)}`, mine[key], theirs[key]));
}

function mergeIdList(m: Merge, section: IdSection, book: readonly object[], creating: boolean): void {
  const idField = ROW_ID_FIELD[section];
  const rows = m.rows[section] as unknown as Record<string, unknown>[];
  const appRows = new Map<string, Record<string, unknown>>();
  for (const row of rows) {
    const key = rowKey(section, row);
    if (key !== null && !appRows.has(key)) appRows.set(key, row);
  }
  const taken: (string | null)[] = [
    ...rows.map((r) => r[idField] as string | null),
    ...book.map((r) => (r as Record<string, unknown>)[idField] as string | null),
  ];
  const generated: string[] = [];
  const seen = new Set<string>();
  let skipped = 0;
  for (const raw of book) {
    const row = raw as Record<string, unknown>;
    const key = rowKey(section, row);
    if (key === null) {
      if (!creating) {
        skipped += 1;
        continue;
      }
      const id = nextItemId(section, taken);
      taken.push(id);
      generated.push(id);
      rows.push({ ...clone(row), [idField]: id });
      continue;
    }
    if (seen.has(key)) {
      m.notices.push({ kind: 'dropped', text: noticeRepeated(bookText(String(row[idField]))) });
      continue;
    }
    seen.add(key);
    const existing = appRows.get(key);
    if (existing === undefined) rows.push({ ...clone(row), [idField]: String(row[idField]).trim() });
    else m.differs.push(...differsOf(section, bookText(String(existing[idField])), existing, row, idField));
  }
  const first = generated[0];
  const last = generated.at(-1);
  if (first !== undefined && last !== undefined)
    m.notices.push({ kind: 'ids', text: noticeIdsCreated(section, generated.length, first, last) });
  if (skipped > 0) m.notices.push({ kind: 'ids', text: noticeIdsSkipped(section, skipped) });
}

function mergeBenefits(m: Merge, book: readonly BenefitRecord[], creating: boolean): void {
  const appRows = new Map<string, BenefitRecord>();
  for (const row of m.rows.benefits) {
    const key = benefitKey(row.name);
    if (key !== null && !appRows.has(key)) appRows.set(key, row);
  }
  const seen = new Set<string>();
  let unnamed = 0;
  for (const row of book) {
    const key = benefitKey(row.name);
    if (key === null) {
      unnamed += 1;
      continue;
    }
    const repeated = seen.has(key);
    seen.add(key);
    const existing = appRows.get(key);
    if (existing !== undefined && !repeated)
      m.differs.push(...differsOf('benefits', bookText(existing.name), existing, row, 'name'));
    else if (repeated && !creating)
      m.notices.push({ kind: 'dropped', text: noticeRepeatedBenefit(bookText(row.name)) });
    else if (existing === undefined) m.rows.benefits.push(clone(row));
  }
  if (unnamed > 0) m.notices.push({ kind: 'dropped', text: noticeUnnamedBenefits(unnamed) });
}

/** Fusiona el libro sobre `base` (el proyecto de la app, o uno vacío al crear): solo llena vacíos y agrega. */
function merge(base: SectionRows, book: ProjectContent, creating: boolean): Merge {
  const m: Merge = { rows: clone(base), differs: [], notices: [] };
  // Con cronograma, hitos y % son del cronograma: no se importan, y se avisa (CR-31). Sin él entran de referencia.
  const scheduled = base.schedule.tasks.length > 0;
  mergeGeneral(m, book.general, scheduled);
  if (scheduled) {
    const reason = 'el proyecto tiene cronograma';
    if (book.milestones.length > 0)
      m.notices.push({ kind: 'dropped', text: noticeDroppedSection('milestones', reason) });
    if (!isBlank(book.general.scheduleProgressPct))
      m.notices.push({ kind: 'dropped', text: noticeDroppedItem(fieldLabel('scheduleProgressPct'), reason) });
  }
  mergeClassification(m, book.classification);
  mergeControlPoints(m, book.controlPoints);
  for (const section of ID_SECTIONS) {
    if (scheduled && section === 'milestones') continue;
    mergeIdList(m, section, book[section], creating);
  }
  mergeBenefits(m, book.benefits, creating);
  return m;
}

interface Outcome {
  rows: SectionRows;
  changed: Section[];
  differs: DiffLine[];
  notices: Notice[];
}

/** Fusión, guarda (solo sobre las secciones que cambian) y, al completar, descarte de secciones con borrador. */
function build(
  base: SectionRows,
  book: ProjectContent,
  creating: boolean,
  drafts: readonly Section[],
): Outcome {
  const m = merge(base, book, creating);
  const candidate: Partial<SectionRows> = {};
  for (const section of BOOK_SECTIONS)
    if (!same(m.rows[section], base[section])) Object.assign(candidate, { [section]: m.rows[section] });
  const guarded = guardSections(base, candidate);
  const rows = clone(base);
  const notices = [...m.notices, ...guarded.dropped];
  for (const section of BOOK_SECTIONS) {
    const value = guarded.sections[section];
    if (value === undefined || same(value, base[section])) continue;
    if (drafts.includes(section)) {
      notices.push({ kind: 'draft', text: noticeDraft(section) });
      continue;
    }
    Object.assign(rows, { [section]: value });
  }
  const changed = BOOK_SECTIONS.filter((s) => !same(rows[s], base[s]));
  return { rows, changed, differs: m.differs, notices };
}

const fill = (section: Section, label: string, value: unknown, field = ''): Line => ({
  section,
  label,
  value: formatValue(value, unitOf(field)),
});

/** Resumen de una casilla PC agregada: sus campos capturados. */
function pointSummary(point: ControlPointRecord): string {
  return CONTROL_POINT_FIELDS.filter((f) => !isEmptyControlPointField(f, point[f]))
    .map((f) => `${fieldLabel(f)}: ${formatValue(point[f])}`)
    .join(' · ');
}

/** Las líneas «Se llenará» y «Se agregará»: lo que cambia de `base` a `rows`. */
function describe(base: SectionRows, rows: SectionRows): { fills: Line[]; adds: Line[] } {
  const fills: Line[] = [];
  const adds: Line[] = [];
  const g = rows.general as unknown as Record<string, unknown>;
  const bg = base.general as unknown as Record<string, unknown>;
  for (const field of GENERAL_FIELDS)
    if (!same(g[field], bg[field])) fills.push(fill('general', fieldLabel(field), g[field], field));
  const c = rows.classification;
  const bc = base.classification;
  for (const f of MANUAL_FACTORS)
    if (!same(c.factors[f], bc.factors[f])) fills.push(fill('classification', fieldLabel(f), c.factors[f]));
  for (const a of ANCHORS)
    if (!same(c.anchors[a], bc.anchors[a])) fills.push(fill('classification', fieldLabel(a), c.anchors[a]));
  if (!same(c.techChecklist, bc.techChecklist))
    fills.push(fill('classification', fieldLabel('techChecklist'), c.techChecklist));
  if (c.techForced !== bc.techForced)
    fills.push(fill('classification', fieldLabel('techForced'), c.techForced));
  for (const point of rows.controlPoints) {
    const old = base.controlPoints.find((p) => p.n === point.n);
    if (old !== undefined && same(old, point)) continue;
    const label = `PC${String(point.n)}`;
    if (old === undefined || isControlPointEmpty(old)) {
      adds.push({ section: 'controlPoints', label, value: formatValue(pointSummary(point)) });
      continue;
    }
    for (const f of CONTROL_POINT_FIELDS)
      if (!same(point[f], old[f])) fills.push(fill('controlPoints', `${label} · ${fieldLabel(f)}`, point[f]));
  }
  for (const row of rows.milestones.slice(base.milestones.length))
    adds.push(fill('milestones', bookText(row.milestoneId ?? ''), row.name));
  for (const row of rows.raid.slice(base.raid.length))
    adds.push(fill('raid', bookText(row.itemId ?? ''), row.description ?? row.type));
  for (const row of rows.tests.slice(base.tests.length))
    adds.push(fill('tests', bookText(row.testId ?? ''), row.name));
  for (const row of rows.benefits.slice(base.benefits.length))
    adds.push({ section: 'benefits', label: bookText(row.name), value: formatValue(row.type ?? row.kpi) });
  return { fills, adds };
}

/** Cuántos datos trae cada sección del proyecto que se crearía (vista previa y conteos del resultado). */
export function summaryOf(rows: SectionRows): Record<Section, number> {
  const c = rows.classification;
  return {
    general: GENERAL_FIELDS.filter((f) => f !== 'name' && !isBlank(rows.general[f])).length,
    classification:
      [...MANUAL_FACTORS.map((f) => c.factors[f]), ...ANCHORS.map((a) => c.anchors[a])].filter(
        (v) => v !== null,
      ).length + (c.techChecklist === null ? 0 : 1),
    controlPoints: rows.controlPoints.filter((p) => !isControlPointEmpty(p)).length,
    milestones: rows.milestones.length,
    raid: rows.raid.length,
    tests: rows.tests.length,
    benefits: rows.benefits.length,
  };
}

/** Avisos `params`: solo si los pesos o los rangos salieron del libro y difieren de los del equipo. */
function paramsNotices(book: ProjectContent, params: TeamParams): Notice[] {
  const notices: Notice[] = [];
  const weightsDiffer = WEIGHTED_FACTORS.some(
    (f, i) => Math.abs((book.weights[i] ?? 0) * 100 - params.weights[f]) > 1e-6,
  );
  if (book.weightsSource === 'libro' && weightsDiffer)
    notices.push({ kind: 'params', text: noticeWeights() });
  const rangesDiffer =
    !sameValue([...book.ranges.budget], [...params.budgetRanges]) ||
    !sameValue([...book.ranges.duration], [...params.durationRanges]);
  if (book.rangesSource === 'libro' && rangesDiffer) notices.push({ kind: 'params', text: noticeRanges() });
  return notices;
}

function capped<T>(list: readonly T[]): [T[], number] {
  return [list.slice(0, MAX_LINES), Math.max(0, list.length - MAX_LINES)];
}

interface PreviewParts {
  sourceId: string;
  name: string;
  state: ProjectState;
  choices: ImportAction[];
  proposedId: string | null;
  reason?: string;
  summary?: Record<Section, number>;
  fills?: Line[];
  adds?: Line[];
  differs?: DiffLine[];
  notices: Notice[];
  draftBlocked?: boolean;
}

function preview(parts: PreviewParts): ProjectPreview {
  const [fills, fillsRest] = capped(parts.fills ?? []);
  const [adds, addsRest] = capped(parts.adds ?? []);
  const [differs, differsRest] = capped(parts.differs ?? []);
  const [notices, noticesRest] = capped(parts.notices);
  const out: ProjectPreview = {
    sourceId: bookText(parts.sourceId),
    name: bookText(parts.name),
    state: parts.state,
    choices: parts.choices,
    fills,
    adds,
    differs,
    notices,
    truncated: { fills: fillsRest, adds: addsRest, differs: differsRest, notices: noticesRest },
  };
  if (parts.proposedId !== null) out.proposedId = parts.proposedId;
  if (parts.reason !== undefined) out.reason = parts.reason;
  if (parts.summary !== undefined) out.summary = parts.summary;
  if (parts.draftBlocked === true) out.draftBlocked = true;
  return out;
}

function invalidPlan(sourceId: string, name: string, cause: InvalidCause, notices: Notice[]): ImportPlan {
  return {
    sourceId,
    state: 'invalid',
    choices: [],
    preview: preview({
      sourceId,
      name,
      state: 'invalid',
      choices: [],
      proposedId: null,
      reason: invalidReason(cause.kind === 'idFormat' ? { ...cause, id: bookText(cause.id) } : cause),
      notices,
    }),
    create: null,
    complete: null,
    proposedId: null,
    draftBlocked: false,
  };
}

/**
 * Plan de cada proyecto del libro (§3.3): estado, acciones posibles (tabla de §3.2), líneas de la vista previa y lo
 * que se escribiría ya validado por `guardSections`. En modo completar solo se planifica el proyecto del objetivo.
 * Los IDs propuestos salen de `nextFreeId` sobre carpeta ∪ app ∪ libro, en orden del libro y sin repetirse.
 */
export function planImport(
  book: ProjectContent[],
  app: AppView,
  params: TeamParams,
  mode: ImportMode,
): ImportPlan[] {
  const creating = mode === 'create';
  const target = mode === 'create' ? null : mode.complete;
  const inApp = new Map(app.projects.map((p) => [p.id, p]));
  const reserved = new Set<string>([
    ...app.folderIds,
    ...inApp.keys(),
    ...book.map((p) => p.sourceId.trim()),
  ]);
  const propose = (): string | null => {
    const next = nextFreeId(reserved);
    if (!next.ok) return null;
    reserved.add(next.value);
    return next.value;
  };

  return book
    .filter((p) => target === null || p.sourceId.trim() === target)
    .map((p): ImportPlan => {
      const sourceId = p.sourceId.trim();
      const name = p.general.name.trim();
      const project = inApp.get(sourceId);
      const shownName = name === '' ? (project?.general.name ?? '') : name;
      const base = [
        ...p.warnings.map((text): Notice => ({ kind: 'quality', text })),
        ...paramsNotices(p, params),
      ];
      if (!PROJECT_ID_PATTERN.test(sourceId))
        return invalidPlan(sourceId, shownName, { kind: 'idFormat', id: sourceId }, base);
      if (project === undefined && name === '')
        return invalidPlan(sourceId, shownName, { kind: 'noName' }, base);

      const created = name === '' ? null : build(emptyProject(name), p, true, []);

      if (project === undefined) {
        // Libre en la app: nuevo, o conflicto si lo ocupa la copia de otra persona en la carpeta.
        const conflict = app.folderIds.has(sourceId);
        const proposedId = conflict && creating ? propose() : null;
        if (conflict && creating && proposedId === null)
          return invalidPlan(sourceId, shownName, { kind: 'noIdsLeft' }, base);
        const state: ProjectState = conflict ? 'conflict' : 'new';
        const choices: ImportAction[] = !creating ? [] : conflict ? ['newId'] : ['create'];
        return {
          sourceId,
          state,
          choices,
          preview: preview({
            sourceId,
            name: shownName,
            state,
            choices,
            proposedId,
            summary: summaryOf(created?.rows ?? emptyProject(name)),
            notices: [...base, ...(created?.notices ?? [])],
          }),
          create: created?.rows ?? null,
          complete: null,
          proposedId,
          draftBlocked: false,
        };
      }

      const completed = build(project, p, false, app.draftSections(sourceId));
      const upToDate = completed.changed.length === 0;
      const state: ProjectState = upToDate ? 'upToDate' : 'exists';
      const proposedId = !upToDate && creating && created !== null ? propose() : null;
      const choices: ImportAction[] = upToDate
        ? []
        : creating && proposedId !== null
          ? ['complete', 'newId']
          : ['complete'];
      const lines = describe(project, completed.rows);
      const draftBlocked = completed.notices.some((n) => n.kind === 'draft');
      const sections: Partial<SectionRows> = {};
      const before: Partial<SectionRows> = {};
      for (const section of completed.changed) {
        Object.assign(sections, { [section]: clone(completed.rows[section]) });
        Object.assign(before, { [section]: clone(project[section]) });
      }
      return {
        sourceId,
        state,
        choices,
        preview: preview({
          sourceId,
          name: shownName,
          state,
          choices,
          proposedId,
          // Con «Crear con ID nuevo» la vista previa también dice qué traería el proyecto que se crearía (G2, punto 4).
          ...(choices.includes('newId') && created !== null ? { summary: summaryOf(created.rows) } : {}),
          fills: lines.fills,
          adds: lines.adds,
          differs: completed.differs,
          notices: [...base, ...completed.notices],
          draftBlocked,
        }),
        create: created?.rows ?? null,
        complete: { sections, before },
        proposedId,
        draftBlocked,
      };
    });
}

/** «Nada que importar»: cada proyecto del libro sale «Sin cambios». */
export const isNothingToImport = (plans: readonly ImportPlan[]): boolean =>
  plans.length > 0 && plans.every((p) => p.state === 'upToDate');

/** Cuántos proyectos tienen alguna sección que no se toca por un borrador sin guardar (reservas T238). */
export const draftBlockedCount = (plans: readonly ImportPlan[]): number =>
  plans.filter((p) => p.draftBlocked).length;
