// Datos del reporte ejecutivo (spec reporte-ejecutivo): puros, sin reloj ni disco. No inventan reglas: salud,
// avance, presupuesto, riesgos y próximo Punto de Control salen de `summarize` y `riskMatrix`, los del Tablero.
import { riskMatrix, summarize } from '../portfolio/aggregate';
import { NO_FILTERS } from '../portfolio/aggregate-types';
import type { Filters } from '../portfolio/aggregate-types';
import type { PortfolioProject } from '../portfolio/model';
import { controlPoints } from '../domain/control-points';
import type { HealthStatus } from '../domain/types';

/** A = aprobado, P = próximo, N = no aplica a este proyecto, vacío = sin llegar. */
export type RouteMark = 'A' | 'P' | 'N' | '';

export interface ExecutiveMatrixCell {
  /** Probabilidad y impacto de 1 a 5. */
  p: number;
  i: number;
  /** Cuántos riesgos vigentes caen en la celda. */
  n: number;
  z: 'Bajo' | 'Medio' | 'Alto';
}

export interface ExecutivePlantStep {
  n: number;
  name: string;
  done: number;
  active: number;
  gateReady: boolean;
}

export interface ExecutiveProject {
  /** ID mostrado (el de la lista de proyectos). */
  key: string;
  name: string;
  health: HealthStatus;
  phase: string | null;
  /** `null` = sin dato: no entra en el promedio. */
  progressPct: number | null;
  executedPct: number | null;
  approvedUsd: number | null;
  executedUsd: number | null;
  highRisks: number;
  /** Próximo PC; `null` en una planta, sin clasificar o con todos aprobados. */
  nextPc: { n: number; date: string | null; days: number | null } | null;
  /** Siete marcas (aprobado, próximo, sin llegar); `null` en una planta o sin clasificar. */
  route: RouteMark[] | null;
  matrix: ExecutiveMatrixCell[];
  plant: { steps: ExecutivePlantStep[] } | null;
}

export interface ExecutiveData {
  cutoff: string;
  /** Texto de la hora de generación, ya en hora local: no entra en la huella de los datos. */
  generatedLabel: string;
  projects: ExecutiveProject[];
  /** Filtros del Tablero con que se armó; sin filtros no está (CR-17). */
  filtersText?: string;
}

export interface ExecutiveOptions {
  cutoff: string;
  generatedLabel: string;
  /** El reporte de un proyecto también vale si está cerrado; el del portafolio no los cuenta. */
  includeClosed?: boolean;
  filters?: Filters;
}

const DAY_MS = 86_400_000;
const dayNumber = (iso: string): number => {
  const [y = 0, m = 1, d = 1] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / DAY_MS;
};

export function buildExecutiveData(
  portfolio: PortfolioProject[],
  { cutoff, generatedLabel, includeClosed = false, filters = NO_FILTERS }: ExecutiveOptions,
): ExecutiveData {
  const opts = { cutoff, filters, includeClosed };
  const summary = summarize(portfolio, opts);
  const byKey = new Map(portfolio.map((p) => [p.key, p]));
  const projects = summary.rows.map((row): ExecutiveProject => {
    const source = byKey.get(row.key);
    const next = row.nextControlPoint;
    const pc = next.kind === 'next' && next.n !== null ? next : null;
    const nextPc =
      pc === null || pc.n === null
        ? null
        : {
            n: pc.n,
            date: pc.plannedDate,
            days: pc.plannedDate === null ? null : dayNumber(pc.plannedDate) - dayNumber(cutoff),
          };
    const applies =
      source === undefined || row.level === null
        ? null
        : controlPoints(
            row.level,
            source.classification.anchors,
            source.benefits.flatMap((b) => (b.type === null ? [] : [{ type: b.type }])),
          ).map((point) => point.applies);
    const route: RouteMark[] | null =
      row.isPlant || next.kind === 'none' || applies === null
        ? null
        : applies.map((applicable, i): RouteMark => {
            if (!applicable) return 'N';
            if (next.kind === 'allApproved') return 'A';
            const n = next.n ?? 8;
            return i + 1 < n ? 'A' : i + 1 === n ? 'P' : '';
          });
    const matrix =
      source === undefined
        ? []
        : riskMatrix([source], opts)
            .cells.filter((c) => c.count > 0)
            .map((c): ExecutiveMatrixCell => ({ p: c.probability, i: c.impact, n: c.count, z: c.zone }))
            .sort((a, b) => b.p * b.i - a.p * a.i);
    return {
      key: row.key,
      name: row.name,
      health: row.health,
      phase: row.phase,
      progressPct: row.progressPct,
      executedPct: row.executedPct,
      approvedUsd: row.approvedBudgetUsd,
      executedUsd: row.executedBudgetUsd,
      highRisks: row.highRisks,
      nextPc,
      route,
      matrix,
      plant:
        row.plant === null
          ? null
          : {
              steps: row.plant.steps.map((s) => ({
                n: s.n,
                name: s.name,
                done: s.done,
                active: s.active,
                gateReady: s.gateReady,
              })),
            },
    };
  });
  projects.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  return { cutoff, generatedLabel, projects };
}
