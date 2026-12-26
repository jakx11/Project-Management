import { DEFAULT_SCHEDULE_FIELDS } from '../model';
import { BENEFIT_TYPES } from '../domain/benefits';
import { suggestedApproversFor, type ControlPointNumber } from '../domain/control-points';
import { ANCHORS, MANUAL_FACTORS, PHASES, WEIGHTED_FACTORS, type Rating } from '../domain/types';
import type {
  BenefitRecord,
  ClassificationData,
  ControlPointRecord,
  GeneralData,
  MilestoneRecord,
  Project,
  RaidRecord,
  TestRecord,
} from '../model';
import type { ProjectContent } from '../portfolio/model';
import { emptySchedule } from '../schedule/types';

// Generador con semilla fija para la propiedad AC4 (T208; lo reutilizan T212 y T222). Solo pruebas: sin dependencia
// nueva de pruebas basadas en propiedades (plan §0.3). Todo es inventado.

/** Casos por corrida de la propiedad. */
export const CASES = 200;

/** PRNG mulberry32: mismo `seed`, misma secuencia. Devuelve números en [0, 1). */
export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rng = () => number;

const chance = (rng: Rng, p: number): boolean => rng() < p;
const int = (rng: Rng, min: number, max: number): number => min + Math.floor(rng() * (max - min + 1));
function pick<T>(rng: Rng, list: readonly T[]): T {
  const item = list[Math.floor(rng() * list.length)];
  if (item === undefined) throw new Error('lista vacía');
  return item;
}
const maybe = <T>(rng: Rng, value: T, p = 0.5): T | null => (chance(rng, p) ? value : null);

const WORDS = [
  'Ana',
  'Luis',
  'Planta',
  'Norte',
  'Sur',
  'Red',
  'Datos',
  'Turbina',
  'Riesgo',
  'Ahorro',
  'Énfasis',
];
const text = (rng: Rng): string => `${pick(rng, WORDS)} ${pick(rng, WORDS)}`;
const date = (rng: Rng): string =>
  `2027-${String(int(rng, 1, 12)).padStart(2, '0')}-${String(int(rng, 1, 28)).padStart(2, '0')}`;
const rating = (rng: Rng): Rating => maybe(rng, int(rng, 1, 5) as Rating);
/** Valor que no valida: calificación fuera de rango. */
const badRating = (): Rating => 7 as unknown as Rating;

function general(rng: Rng, name: string, book: boolean): GeneralData {
  const start = maybe(rng, date(rng));
  const end = start === null ? maybe(rng, date(rng)) : maybe(rng, start.replace('2027', '2028'));
  const g: GeneralData = {
    ...DEFAULT_SCHEDULE_FIELDS,
    name,
    businessOwner: maybe(rng, text(rng)),
    itBusinessPartner: maybe(rng, text(rng)),
    projectManager: maybe(rng, text(rng)),
    sponsor: maybe(rng, text(rng)),
    location: maybe(rng, text(rng)),
    phase: maybe(rng, pick(rng, PHASES)),
    status: maybe(rng, pick(rng, ['Activo', 'En pausa', 'Cerrado'] as const), 0.7),
    startDate: start,
    plannedEndDate: end,
    approvedBudgetUsd: maybe(rng, pick(rng, [0, 420_000, 1_250_000.5])),
    executedBudgetUsd: maybe(rng, pick(rng, [0, 126_000, 3.37])),
    scheduleProgressPct: maybe(rng, pick(rng, [0, 30, 100])),
    pendingDecision: maybe(rng, text(rng)),
    statusComment: maybe(rng, text(rng)),
    projectType: maybe(rng, text(rng)),
  };
  if (book && chance(rng, 0.15)) g.approvedBudgetUsd = -5; // no valida
  if (book && chance(rng, 0.15)) g.scheduleProgressPct = 150; // no valida
  if (book && chance(rng, 0.15)) g.plannedEndDate = '2026-01-01'; // fin antes del inicio
  if (book && chance(rng, 0.1)) g.startDate = '2027-02-30'; // fecha que no existe
  if (book && chance(rng, 0.2)) g.sponsor = '   ';
  return g;
}

function classification(rng: Rng, book: boolean): ClassificationData {
  const factors = Object.fromEntries(
    MANUAL_FACTORS.map((f) => [f, rating(rng)]),
  ) as ClassificationData['factors'];
  const anchors = Object.fromEntries(ANCHORS.map((a) => [a, rating(rng)])) as ClassificationData['anchors'];
  const group = int(rng, 0, 2);
  const c: ClassificationData = {
    factors,
    techChecklist: group === 2 ? [chance(rng, 0.5), false, true, false, chance(rng, 0.5), false] : null,
    techForced: group === 1,
    anchors,
  };
  if (group === 0) c.factors.techComplexity = null;
  if (book && chance(rng, 0.15)) c.factors.businessImpact = badRating();
  return c;
}

const DECISIONS = ['Pendiente', 'Aprobar', 'Aprobar con condiciones', 'En espera', 'No aprobar'] as const;
const CONFORMITIES = ['No aplica', 'Pendiente', 'Conforme', 'Con observaciones', 'Veto'] as const;

function controlPoint(rng: Rng, n: ControlPointNumber, book: boolean): ControlPointRecord {
  const approver =
    book && chance(rng, 0.3) ? pick(rng, suggestedApproversFor(n)) : maybe(rng, text(rng), 0.4);
  return {
    n,
    plannedDate: maybe(rng, date(rng), 0.5),
    actualDate: maybe(rng, book && chance(rng, 0.1) ? '2027-13-40' : date(rng), 0.3),
    decision: chance(rng, 0.5) ? 'Pendiente' : pick(rng, DECISIONS),
    approver,
    cyberOtConformity: chance(rng, 0.5) ? 'No aplica' : pick(rng, CONFORMITIES),
    notes: maybe(rng, text(rng), 0.3),
  };
}

const POINTS: readonly ControlPointNumber[] = [1, 2, 3, 4, 5, 6, 7];

/** Un ID de fila: de la app (mismo o con otras mayúsculas), nuevo, o ninguno. */
function rowId(rng: Rng, prefix: string, appIds: readonly (string | null)[], book: boolean): string | null {
  const known = appIds.filter((id): id is string => id !== null);
  const roll = rng();
  if (book && known.length > 0 && roll < 0.35) {
    const id = pick(rng, known);
    return chance(rng, 0.3) ? ` ${id.toLowerCase()} ` : id;
  }
  if (roll < 0.15) return null;
  return `${prefix}-${String(int(rng, 1, 12)).padStart(2, '0')}`;
}

function milestones(rng: Rng, appIds: readonly (string | null)[], book: boolean): MilestoneRecord[] {
  return Array.from({ length: int(rng, 0, 4) }, () => ({
    milestoneId: rowId(rng, 'H', appIds, book),
    name: text(rng),
    owner: maybe(rng, text(rng)),
    date: book && chance(rng, 0.1) ? '2027-02-31' : maybe(rng, date(rng)),
    acceptanceCriteria: maybe(rng, text(rng)),
    status: maybe(rng, pick(rng, ['Saludable', 'Atención', 'En riesgo', 'Crítico', 'Completado'] as const)),
  }));
}

function raid(rng: Rng, appIds: readonly (string | null)[], book: boolean): RaidRecord[] {
  return Array.from({ length: int(rng, 0, 3) }, () => ({
    itemId: rowId(rng, 'R', appIds, book),
    type: pick(rng, ['Riesgo', 'Incidencia', 'Dependencia', 'Supuesto'] as const),
    description: maybe(rng, text(rng)),
    probability: book && chance(rng, 0.1) ? badRating() : rating(rng),
    impact: rating(rng),
    affectedAnchor: maybe(rng, pick(rng, ANCHORS)),
    owner: maybe(rng, text(rng)),
    mitigation: maybe(rng, text(rng)),
    triggerEvent: null,
    contingency: null,
    reviewDate: maybe(rng, date(rng)),
    status: maybe(rng, pick(rng, ['Abierto', 'En mitigación', 'Cerrado', 'Materializado'] as const)),
  }));
}

function tests(rng: Rng, appIds: readonly (string | null)[], book: boolean): TestRecord[] {
  return Array.from({ length: int(rng, 0, 3) }, () => ({
    testId: rowId(rng, 'PR', appIds, book),
    name: text(rng),
    result: maybe(rng, pick(rng, ['Pasa', 'No pasa', 'Pendiente'] as const)),
    severity: maybe(rng, pick(rng, ['Crítica', 'Alta', 'Media', 'Baja', 'N-A'] as const)),
    comment: maybe(rng, text(rng)),
    scheduledDate: maybe(rng, date(rng)),
    executedDate: maybe(rng, date(rng)),
  }));
}

const BENEFIT_NAMES = [
  'Ahorro de energía',
  'ahorro de energia.',
  'Menos paros',
  'MENOS PAROS',
  'Calidad',
  '',
];

function benefits(rng: Rng): BenefitRecord[] {
  return Array.from({ length: int(rng, 0, 3) }, () => ({
    name: pick(rng, BENEFIT_NAMES),
    type: maybe(rng, pick(rng, BENEFIT_TYPES)),
    kpi: maybe(rng, text(rng)),
    baseline: maybe(rng, int(rng, 0, 100)),
    target: maybe(rng, int(rng, 0, 100)),
    measurementDate: maybe(rng, date(rng)),
    actual: maybe(rng, int(rng, 0, 100)),
    status: null,
  }));
}

/** Quita IDs repetidos de la app (al guardar no se permiten); deja los vacíos, que son datos viejos. */
function uniqueIds<R>(rows: R[], id: (row: R) => string | null): R[] {
  const seen = new Set<string>();
  return rows.filter((row) => {
    const key = (id(row) ?? '').trim().toLowerCase();
    if (key === '') return true;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const ID = 'P-001';

/** Un proyecto `A` de la app (siete casillas PC, listas con y sin ID) y un libro `B` con el mismo ID. */
export function randomCase(rng: Rng): { app: Project; book: ProjectContent } {
  const appMilestones = uniqueIds(milestones(rng, [], false), (r) => r.milestoneId);
  const appRaid = uniqueIds(raid(rng, [], false), (r) => r.itemId);
  const appTests = uniqueIds(tests(rng, [], false), (r) => r.testId);
  const appBenefits = benefits(rng).filter((b) => b.name !== '');
  const app: Project = {
    id: ID,
    general: general(rng, 'Proyecto de la app', false),
    classification: classification(rng, false),
    controlPoints: POINTS.map((n) => controlPoint(rng, n, false)),
    milestones: appMilestones,
    raid: appRaid,
    tests: appTests,
    benefits: appBenefits,
    schedule: emptySchedule(),
    transfer: null,
    plant: null,
    publicationStatus: 'Publicado',
    lastPublishedAt: null,
    paramsSnapshot: null,
    lastLevel: null,
    createdAt: '2027-01-01T00:00:00.000Z',
    updatedAt: '2027-01-01T00:00:00.000Z',
  };
  const bookPoints = POINTS.filter(() => chance(rng, 0.6)).map((n) => controlPoint(rng, n, true));
  const book: ProjectContent = {
    sourceId: ID,
    general: general(rng, chance(rng, 0.8) ? app.general.name : 'Otro nombre', true),
    classification: classification(rng, true),
    weights: WEIGHTED_FACTORS.map(() => 0.1),
    weightsSource: pick(rng, ['libro', 'estándar'] as const),
    ranges: { budget: [50_000, 150_000, 500_000, 2_000_000], duration: [2, 4, 8, 14] },
    rangesSource: 'estándar',
    scheduleDigest: null,
    controlPoints: bookPoints,
    milestones: milestones(
      rng,
      appMilestones.map((r) => r.milestoneId),
      true,
    ),
    raid: raid(
      rng,
      appRaid.map((r) => r.itemId),
      true,
    ),
    tests: tests(
      rng,
      appTests.map((r) => r.testId),
      true,
    ),
    benefits: [...(chance(rng, 0.5) ? appBenefits.slice(0, 1) : []), ...benefits(rng)],
    warnings: [],
  };
  return { app, book };
}
