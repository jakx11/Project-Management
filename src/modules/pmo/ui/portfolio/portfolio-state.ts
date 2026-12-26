import { NO_FILTERS, type Filters, type LevelFilter, type ProjectRow } from '../../portfolio/aggregate-types';
import type { LoadResult, PortfolioProject } from '../../portfolio/model';
import type { PlantFilters } from '../../portfolio/plants';
import type { HealthStatus } from '../../domain/types';
import type { TabKey } from './tab-types';
import type { PortfolioSnapshot } from './usePortfolio';

// Lógica pura de la pantalla del Tablero (T115): qué vista toca, opciones de filtros, avisos y contadores.

export type ScreenView = 'loading' | 'noFolder' | 'unavailable' | 'empty' | 'data';

export function viewOf(s: Pick<PortfolioSnapshot, 'data' | 'failure'>): ScreenView {
  if (s.data === null) {
    if (s.failure === 'NoTeamFolder') return 'noFolder';
    return s.failure === null ? 'loading' : 'unavailable';
  }
  return s.data.projects.length === 0 ? 'empty' : 'data';
}

export const plural = (n: number, one: string, many: string): string =>
  `${String(n)} ${n === 1 ? one : many}`;

/** Lo que el responsable ve y cambia en la barra de filtros; se reinicia al abrir el Tablero (no se guarda). */
export interface ViewControls {
  filters: Filters;
  /** Filtros propios de la pestaña Plantas; no entran en los agregados. */
  plants: Pick<PlantFilters, 'type' | 'status'>;
  includeClosed: boolean;
  /** Fecha de corte `AAAA-MM-DD`; por omisión, hoy. */
  cutoff: string;
  /** Proyecto elegido en la pestaña Proyecto; `null` = el primero. */
  projectKey: string | null;
}

export const initialControls = (today: string): ViewControls => ({
  filters: NO_FILTERS,
  plants: { type: null, status: null },
  includeClosed: false,
  cutoff: today,
  projectKey: null,
});

export const LEVEL_OPTIONS: LevelFilter[] = ['Simple', 'Estándar', 'Estratégico', 'Sin clasificar'];
export const HEALTH_OPTIONS: HealthStatus[] = ['Crítico', 'Atención', 'Saludable'];

export interface FilterOptions {
  files: { value: string; label: string }[];
  managers: string[];
  types: string[];
}

const sorted = (values: Set<string>): string[] => [...values].sort((a, b) => a.localeCompare(b, 'es'));

/** Opciones de los desplegables a partir de TODAS las filas (con cerrados), para que elegir no las vaya quitando. */
export function filterOptions(rows: ProjectRow[], load: LoadResult): FilterOptions {
  const present = new Set(rows.map((r) => r.file));
  const files = load.files
    .filter((f) => present.has(f.file))
    .map((f) => ({ value: f.file, label: f.label === '' ? f.file : f.label }));
  for (const file of present) {
    if (!files.some((f) => f.value === file)) files.push({ value: file, label: file });
  }
  return {
    files,
    managers: sorted(new Set(rows.flatMap((r) => (r.manager === null ? [] : [r.manager])))),
    types: sorted(new Set(rows.flatMap((r) => (r.projectType === null ? [] : [r.projectType])))),
  };
}

export interface DuplicateId {
  id: string;
  keys: string[];
}

/** IDs que están en archivos de autores distintos: el lector ya les puso sufijo (`P-031·A`). */
export function duplicateIds(projects: PortfolioProject[]): DuplicateId[] {
  const byId = new Map<string, string[]>();
  for (const p of projects) {
    if (p.key === p.sourceId) continue;
    byId.set(p.sourceId, [...(byId.get(p.sourceId) ?? []), p.key]);
  }
  return [...byId].map(([id, keys]) => ({ id, keys: keys.sort() }));
}

/** «P-031·A», «P-031·A y P-031·B», «P-031·A, P-031·B y P-031·C». */
export const joinKeys = (keys: string[]): string =>
  keys.length < 2 ? (keys[0] ?? '') : `${keys.slice(0, -1).join(', ')} y ${keys[keys.length - 1] ?? ''}`;

/** Un aviso de calidad y los proyectos a los que afecta (un mismo hecho en varios proyectos es UN aviso). */
export interface QualityNotice {
  text: string;
  projects: PortfolioProject[];
}

export interface DataNotices {
  /** Avisos de calidad por proyecto, sin repetir el mismo texto. */
  quality: QualityNotice[];
  /** Avisos de la lectura que no están ya en ningún proyecto. */
  reading: string[];
}

/**
 * Los avisos de calidad de la pestaña Datos, cada hecho UNA vez: el mismo texto en varios proyectos (p. ej. el ID
 * repetido) se agrupa, y un aviso de la lectura que ya figura en un proyecto no se vuelve a listar.
 */
export function dataNotices(load: LoadResult): DataNotices {
  const byText = new Map<string, PortfolioProject[]>();
  for (const p of load.projects) {
    for (const text of p.transferIssue === null ? p.warnings : [...p.warnings, p.transferIssue]) {
      const owners = byText.get(text) ?? [];
      if (!owners.includes(p)) owners.push(p);
      byText.set(text, owners);
    }
  }
  const quality = [...byText].map(([text, projects]) => ({ text, projects }));
  const reading = [...new Set(load.warnings)].filter((text) => !byText.has(text));
  return { quality, reading };
}

/**
 * Avisos de la pestaña Datos: archivos que no se pudieron leer, avisos de calidad (una unidad por hecho) y avisos de la
 * lectura. La pestaña Datos lista exactamente `dataNotices` más los archivos ilegibles.
 */
export function dataNoticeCount(load: LoadResult): number {
  const { quality, reading } = dataNotices(load);
  return load.problems.length + quality.length + reading.length;
}

/**
 * Los filtros activos en una línea, para el encabezado de la hoja impresa (T119). Proyecto y Datos no usan la barra
 * de filtros: Proyecto dice cuál proyecto se ve y Datos que no hay filtros.
 */
export function printFiltersText(
  tab: TabKey,
  controls: Pick<ViewControls, 'filters' | 'includeClosed'> & Partial<Pick<ViewControls, 'plants'>>,
  options: Pick<FilterOptions, 'files'>,
  projectKey: string | null,
): string {
  if (tab === 'datos') return 'No aplican a esta pestaña';
  if (tab === 'proyecto') return projectKey === null ? 'Sin proyecto' : `Proyecto: ${projectKey}`;
  const { filters } = controls;
  if (tab === 'plantas') {
    const own = [
      filters.manager === null ? null : `Gerente: ${filters.manager}`,
      controls.plants?.type == null ? null : `Tipo de planta: ${controls.plants.type}`,
      controls.plants?.status == null ? null : `Estatus: ${controls.plants.status}`,
    ].filter((p): p is string => p !== null);
    const shown = controls.includeClosed ? 'con plantas cerradas' : 'sin plantas cerradas';
    return `${own.length === 0 ? 'Sin filtros' : own.join(' · ')} · ${shown}`;
  }
  const file = options.files.find((f) => f.value === filters.file)?.label ?? filters.file;
  const parts = [
    file === null ? null : `Archivo: ${file}`,
    filters.manager === null ? null : `Gerente: ${filters.manager}`,
    filters.projectType === null ? null : `Tipo: ${filters.projectType}`,
    filters.level === null ? null : `Nivel: ${filters.level}`,
    filters.health === null ? null : `Salud: ${filters.health}`,
  ].filter((p): p is string => p !== null);
  const closed = controls.includeClosed ? 'con proyectos cerrados' : 'sin proyectos cerrados';
  return `${parts.length === 0 ? 'Sin filtros' : parts.join(' · ')} · ${closed}`;
}
