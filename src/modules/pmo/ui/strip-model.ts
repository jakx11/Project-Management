import type { ProjectView } from '../../../renderer/api';
import { fmt1, fmtInt } from '../../../renderer/ui/format';
import type { HealthStatus, Level } from '../domain/types';
import type { Kpis } from '../portfolio/aggregate-types';
import { kpiFigures } from './kpi-figures';
import { dec, musd, plural } from './portfolio/portfolio-tab-format';

// Modelo de la franja de instrumentos (Resumen y Tablero): una celda protagonista y celdas de lectura. Solo da forma a
// cifras ya calculadas (`kpiFigures`, agregado del portafolio); no recalcula nada. «—» con nota cuando no hay valor.

export interface Cell {
  label: string;
  value: string;
  unit?: string;
  note?: string;
  state?: HealthStatus;
  /** Nombre accesible del «—» (por defecto «Sin dato»). */
  dashLabel?: string;
}
export interface Strip {
  hero: Cell;
  cells: Cell[];
}

const DASH = '—';
const LEVELS_DESC: Level[] = ['Estratégico', 'Estándar', 'Simple'];

function projectStrip(view: ProjectView, today: string): Strip {
  const k = kpiFigures(view, today);
  const cp = k.controlPoints;
  const cpPct = cp === null || cp.total === 0 ? 0 : (cp.approved / cp.total) * 100;
  const late = k.overdueMilestones;
  return {
    hero: {
      label: 'Salud del proyecto',
      value: k.health.status,
      state: k.health.status,
      note: k.health.reason,
    },
    cells: [
      cp === null
        ? {
            label: 'Puntos de Control aprobados',
            value: DASH,
            note: 'Falta la clasificación',
            dashLabel: 'Sin calcular',
          }
        : {
            label: 'Puntos de Control aprobados',
            value: String(cp.approved),
            unit: `de ${String(cp.total)}`,
            note: `${fmtInt(Math.round(cpPct))} % del recorrido`,
          },
      {
        label: 'Hitos vencidos',
        value: String(late),
        state: late > 0 ? 'Atención' : 'Saludable',
        note:
          late > 0
            ? `${plural(late, 'pendiente', 'pendientes')} con fecha anterior a hoy`
            : 'Ningún pendiente con fecha pasada',
      },
      {
        label: 'Riesgos altos vigentes',
        value: String(k.highRisks),
        state: k.highRisks > 0 ? 'Crítico' : 'Saludable',
        note: k.highRisks > 0 ? 'Sin cerrar, de nivel Alto' : 'Ninguno sin cerrar',
      },
      k.benefits === null
        ? {
            label: 'Avance de beneficios',
            value: DASH,
            note: 'Sin valor real todavía',
            dashLabel: 'Sin datos',
          }
        : {
            label: 'Avance de beneficios',
            value: fmt1(k.benefits.average),
            unit: '%',
            note: `Promedio de ${plural(k.benefits.measured, 'beneficio medido', 'beneficios medidos')}`,
          },
    ],
  };
}

function worst(h: Kpis['health']): HealthStatus {
  return h.Crítico > 0 ? 'Crítico' : h.Atención > 0 ? 'Atención' : 'Saludable';
}

function portfolioStrip(kpis: Kpis): Strip {
  const levels = LEVELS_DESC.filter((l) => kpis.projects.byLevel[l] > 0).map(
    (l) => `${String(kpis.projects.byLevel[l])} ${l}`,
  );
  const { plants = 0 } = kpis.projects;
  if (plants > 0) levels.push(`${String(plants)} ${plants === 1 ? 'planta nueva' : 'plantas nuevas'}`);
  if (kpis.projects.unclassified > 0) levels.push(`${String(kpis.projects.unclassified)} sin clasificar`);
  const { health, budget, highRisks, overdueMilestones, benefits } = kpis;
  const state = worst(health);
  return {
    hero: {
      label: 'Salud',
      value: state,
      state,
      note: `${plural(health.Crítico, 'crítico', 'críticos')} · ${String(health.Atención)} en atención · ${plural(health.Saludable, 'saludable', 'saludables')}`,
    },
    cells: [
      { label: 'Proyectos', value: String(kpis.projects.total), note: levels.join(' · ') },
      budget.executedPct === null
        ? { label: 'Presupuesto ejecutado', value: DASH, note: 'Sin presupuesto aprobado' }
        : {
            label: 'Presupuesto ejecutado',
            value: dec(budget.executedPct, 0),
            unit: '% del aprobado',
            note: `USD ${musd(budget.executedUsd)} de ${musd(budget.approvedUsd)}`,
          },
      {
        label: 'Riesgos Altos vigentes',
        value: String(highRisks.count),
        state: highRisks.count > 0 ? 'Crítico' : 'Saludable',
        note: `en ${plural(highRisks.projects, 'proyecto', 'proyectos')}`,
      },
      {
        label: 'Hitos vencidos',
        value: String(overdueMilestones.count),
        state: overdueMilestones.count > 0 ? 'Atención' : 'Saludable',
        note: 'pendientes con fecha anterior al corte',
      },
      benefits.averageProgressPct === null
        ? { label: 'Beneficios', value: DASH, note: 'Sin beneficios medidos' }
        : {
            label: 'Beneficios',
            value: dec(benefits.averageProgressPct, 0),
            unit: '% de avance',
            note: `promedio de ${plural(benefits.projects, 'proyecto', 'proyectos')} con beneficios medidos`,
          },
    ],
  };
}

export function stripModel(kind: 'project', source: { view: ProjectView; today: string }): Strip;
export function stripModel(kind: 'portfolio', source: Kpis): Strip;
export function stripModel(
  kind: 'project' | 'portfolio',
  source: { view: ProjectView; today: string } | Kpis,
): Strip {
  return kind === 'project'
    ? projectStrip((source as { view: ProjectView }).view, (source as { today: string }).today)
    : portfolioStrip(source as Kpis);
}
