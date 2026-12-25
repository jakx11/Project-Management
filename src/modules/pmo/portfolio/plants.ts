// Reglas del reporte de plantas (spec plantas-reporte). Puras: la fecha de corte entra como dato; no leen reloj ni
// disco, y no conocen el documento de la planta: solo los tipos neutros de `shared/plant`.
import type { PlantReport, PlantReportPoint } from '../../../shared/plant/types';
import { NO_MANAGER } from './aggregate-types';
import type { PortfolioProject } from './model';

export const PLANT_STATUSES = ['Rojo', 'Ámbar', 'Verde'] as const;
export type PlantStatus = (typeof PLANT_STATUSES)[number];

/** Umbrales del estatus (spec, «Comportamiento»). */
export const RED_LATE = 3;
export const RED_COD_DAYS = 30;
export const AMBER_COD_DAYS = 90;
export const AMBER_PCT = 70;
/** Ventana de «Próximos hitos», en días desde el corte. */
export const MILESTONE_DAYS = 30;

export interface PlantFilters {
  manager: string | null;
  type: string | null;
  status: PlantStatus | null;
}

export const NO_PLANT_FILTERS: PlantFilters = { manager: null, type: null, status: null };

export interface PlantsOptions {
  cutoff: string;
  includeClosed: boolean;
  filters: PlantFilters;
}

export interface LatePoint extends PlantReportPoint {
  step: number;
  days: number;
}

export interface PlantCell {
  n: number;
  /** `late` manda sobre `ready`. */
  kind: 'late' | 'ready' | 'partial' | 'none';
  /** % entero de puntos hechos entre los aplicables. */
  pct: number;
}

export interface PlantKeyDateView {
  key: string;
  name: string;
  date: string | null;
  days: number | null;
  /** Dentro de los 30 días siguientes al corte. */
  soon: boolean;
}

export interface PlantRow {
  key: string;
  name: string;
  manager: string | null;
  closed: boolean;
  report: PlantReport;
  done: number;
  /** Puntos aplicables (☑ + ☐). */
  active: number;
  /** ☑ entre aplicables, con un decimal. */
  pct: number;
  gatesReady: number;
  gates: number;
  /** Primer paso sin compuerta lista; `null` con todas. */
  current: { n: number; name: string } | null;
  cells: PlantCell[];
  late: LatePoint[];
  undated: number;
  keyDates: PlantKeyDateView[];
  cod: string | null;
  codDays: number | null;
  status: PlantStatus;
  /** Por qué no es verde; vacío en verde. */
  reasons: string[];
  missingDates: number;
  unsigned: number;
}

export interface UnreadablePlant {
  key: string;
  name: string;
  manager: string | null;
  issue: string;
}

export interface PlantTotals {
  plants: number;
  mw: number;
  withoutMw: number;
  red: number;
  amber: number;
  green: number;
  /** Media simple del avance de las plantas; `null` sin plantas. */
  avgPct: number | null;
  gatesReady: number;
  gates: number;
  late: number;
  latePlants: number;
  undated: number;
  pendingHigh: number;
  openTickets: number;
  incompleteTickets: number;
}

export interface PlantMilestone {
  key: string;
  name: string;
  label: string;
  date: string;
  days: number;
}

export interface PlantsView {
  /** Hay alguna planta en la lectura, filtrada o no. */
  any: boolean;
  /** Rojo, ámbar, verde y, dentro, más atrasos primero. */
  rows: PlantRow[];
  unreadable: UnreadablePlant[];
  /** Tipos de planta de todas las plantas, para el filtro. */
  types: string[];
  totals: PlantTotals;
  /** Atrasados de las filas, mayor atraso primero. */
  late: (LatePoint & { key: string; name: string })[];
  milestones: PlantMilestone[];
  /** Frases de la «Lectura del portafolio» del PDF. */
  reading: string[];
}

const DAY_MS = 86_400_000;
const daysFrom = (cutoff: string, date: string): number =>
  Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${cutoff}T00:00:00Z`)) / DAY_MS);

const plural = (n: number, one: string, many: string): string => `${String(n)} ${n === 1 ? one : many}`;
const dmy = (iso: string): string => iso.split('-').reverse().join('/');
const oneDecimal = (n: number): number => Math.round(n * 10) / 10;
const percent = (part: number, whole: number): number => (whole === 0 ? 0 : (part / whole) * 100);

function statusOf(
  late: number,
  codDays: number | null,
  allReady: boolean,
  pct: number,
): { status: PlantStatus; reasons: string[] } {
  const lateText = plural(late, 'punto atrasado', 'puntos atrasados');
  const codText =
    codDays === null
      ? ''
      : codDays < 0
        ? `COD vencido hace ${plural(-codDays, 'día', 'días')}`
        : `COD en ${plural(codDays, 'día', 'días')}`;

  const red: string[] = [];
  if (late >= RED_LATE) red.push(lateText);
  if (codDays !== null && codDays <= RED_COD_DAYS && !allReady)
    red.push(`${codText} con compuertas sin cerrar`);
  if (red.length > 0) return { status: 'Rojo', reasons: red };

  const amber: string[] = [];
  if (late > 0) amber.push(lateText);
  if (codDays !== null && codDays <= AMBER_COD_DAYS && pct < AMBER_PCT) {
    amber.push(`${codText} con avance menor a ${String(AMBER_PCT)} %`);
  }
  return { status: amber.length > 0 ? 'Ámbar' : 'Verde', reasons: amber };
}

function rowOf(project: PortfolioProject, report: PlantReport, cutoff: string): PlantRow {
  let done = 0;
  let active = 0;
  let undated = 0;
  const late: LatePoint[] = [];
  const cells = report.steps.map((step): PlantCell => {
    const applies = step.points.filter((p) => p.mark !== 'N/A');
    const checked = applies.filter((p) => p.mark === '☑').length;
    done += checked;
    active += applies.length;
    let lateHere = false;
    for (const p of applies) {
      if (p.mark === '☑') continue;
      if (p.due === null) undated += 1;
      else if (p.due < cutoff) {
        lateHere = true;
        late.push({ ...p, step: step.n, days: daysFrom(p.due, cutoff) });
      }
    }
    const pct = Math.round(percent(checked, applies.length));
    const kind = lateHere ? 'late' : step.gateReady ? 'ready' : checked > 0 ? 'partial' : 'none';
    return { n: step.n, kind, pct };
  });
  late.sort((a, b) => b.days - a.days);

  const gatesReady = report.steps.filter((s) => s.gateReady).length;
  const current = report.steps.find((s) => !s.gateReady);
  const keyDates = report.keyDates.map((k): PlantKeyDateView => {
    const days = k.date === null ? null : daysFrom(cutoff, k.date);
    return { ...k, days, soon: days !== null && days >= 0 && days <= MILESTONE_DAYS };
  });
  const cod = keyDates.find((k) => k.key === 'cod');
  const pct = oneDecimal(percent(done, active));

  return {
    key: project.key,
    name: project.general.name,
    manager: project.general.projectManager,
    closed: project.general.status === 'Cerrado',
    report,
    done,
    active,
    pct,
    gatesReady,
    gates: report.steps.length,
    current: current === undefined ? null : { n: current.n, name: current.name },
    cells,
    late,
    undated,
    keyDates,
    cod: cod?.date ?? null,
    codDays: cod?.days ?? null,
    ...statusOf(late.length, cod?.days ?? null, gatesReady === report.steps.length, pct),
    missingDates: keyDates.filter((k) => k.date === null).length,
    unsigned: report.approvals.filter((a) => !a.signed).length,
  };
}

const RANK: Record<PlantStatus, number> = { Rojo: 0, Ámbar: 1, Verde: 2 };

const sum = <T>(items: T[], value: (item: T) => number): number => items.reduce((a, i) => a + value(i), 0);

function totalsOf(rows: PlantRow[]): PlantTotals {
  const count = (status: PlantStatus) => rows.filter((r) => r.status === status).length;
  return {
    plants: rows.length,
    mw: oneDecimal(sum(rows, (r) => r.report.capacityMw ?? 0)),
    withoutMw: rows.filter((r) => r.report.capacityMw === null).length,
    red: count('Rojo'),
    amber: count('Ámbar'),
    green: count('Verde'),
    avgPct: rows.length === 0 ? null : oneDecimal(sum(rows, (r) => r.pct) / rows.length),
    gatesReady: sum(rows, (r) => r.gatesReady),
    gates: sum(rows, (r) => r.gates),
    late: sum(rows, (r) => r.late.length),
    latePlants: rows.filter((r) => r.late.length > 0).length,
    undated: sum(rows, (r) => r.undated),
    pendingHigh: sum(rows, (r) => r.report.requirements.pendingHigh.length),
    openTickets: sum(rows, (r) => r.report.tickets.open),
    incompleteTickets: sum(rows, (r) => r.report.tickets.incomplete),
  };
}

function readingOf(rows: PlantRow[], totals: PlantTotals): string[] {
  if (rows.length === 0) return [];
  const lines = [
    `${plural(totals.red, 'planta', 'plantas')} en rojo, ${String(totals.amber)} en ámbar y ${String(totals.green)} en verde.`,
  ];
  const worst = Math.max(0, ...rows.flatMap((r) => r.late.map((l) => l.days)));
  lines.push(
    totals.late === 0
      ? 'Sin puntos atrasados.'
      : `${plural(totals.late, 'punto atrasado', 'puntos atrasados')} en ${plural(totals.latePlants, 'planta', 'plantas')}; el mayor, de ${plural(worst, 'día', 'días')}.`,
  );
  const [next] = rows
    .filter((r) => r.codDays !== null && r.codDays >= 0)
    .sort((a, b) => (a.codDays ?? 0) - (b.codDays ?? 0));
  if (next?.cod != null) {
    lines.push(
      `Próximo COD: ${next.name}, ${dmy(next.cod)}, con ${String(next.gatesReady)} de ${String(next.gates)} compuertas listas.`,
    );
  }
  if (totals.undated > 0) {
    lines.push(
      totals.undated === 1
        ? '1 punto pendiente no tiene fecha compromiso.'
        : `${String(totals.undated)} puntos pendientes no tienen fecha compromiso.`,
    );
  }
  return lines;
}

/** El reporte de las plantas leídas, al corte y con los filtros de la pestaña. No muta la entrada. */
export function plantsView(projects: PortfolioProject[], opts: PlantsOptions): PlantsView {
  const { cutoff, includeClosed, filters } = opts;
  const plants = projects.filter((p) => p.plantReport !== undefined || p.plantIssue !== undefined);
  const inScope = plants.filter(
    (p) =>
      (includeClosed || p.general.status !== 'Cerrado') &&
      (filters.manager === null || (p.general.projectManager ?? NO_MANAGER) === filters.manager),
  );

  const rows = inScope
    .flatMap((p) => (p.plantReport === undefined ? [] : [rowOf(p, p.plantReport, cutoff)]))
    .filter(
      (r) =>
        (filters.type === null || r.report.types.includes(filters.type)) &&
        (filters.status === null || r.status === filters.status),
    )
    .sort(
      (a, b) =>
        RANK[a.status] - RANK[b.status] ||
        b.late.length - a.late.length ||
        a.name.localeCompare(b.name, 'es'),
    );

  // De una ilegible no se sabe el tipo ni el estatus: con esos filtros puestos no se puede decir que cumple.
  const unreadable =
    filters.type !== null || filters.status !== null
      ? []
      : inScope.flatMap((p) =>
          p.plantReport === undefined
            ? [
                {
                  key: p.key,
                  name: p.general.name,
                  manager: p.general.projectManager,
                  issue: p.plantIssue ?? '',
                },
              ]
            : [],
        );

  const totals = totalsOf(rows);
  return {
    any: plants.length > 0,
    rows,
    unreadable,
    types: [...new Set(plants.flatMap((p) => p.plantReport?.types ?? []))].sort((a, b) =>
      a.localeCompare(b, 'es'),
    ),
    totals,
    late: rows
      .flatMap((r) => r.late.map((l) => ({ ...l, key: r.key, name: r.name })))
      .sort((a, b) => b.days - a.days),
    milestones: rows
      .flatMap((r) =>
        r.keyDates.flatMap((k) =>
          k.soon && k.date !== null && k.days !== null
            ? [{ key: r.key, name: r.name, label: k.name, date: k.date, days: k.days }]
            : [],
        ),
      )
      .sort((a, b) => a.days - b.days),
    reading: readingOf(rows, totals),
  };
}
