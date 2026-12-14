import { DEFAULT_SCHEDULE_FIELDS } from '../../model';
import type { LoadResult, PortfolioProject } from '../../portfolio/model';
import { standardRanges, standardWeights } from '../../portfolio/team-params';

// Datos inventados para las pruebas de las pantallas del Tablero. Usan el modelo real; el dominio no se simula.
// Compartido por las pruebas de todas las pestañas: no se edita desde una pestaña (cada una crea los suyos).

type Patch = {
  general?: Partial<PortfolioProject['general']>;
  source?: Partial<PortfolioProject['source']>;
} & Partial<Omit<PortfolioProject, 'general' | 'source'>>;

export function portfolioProject(id: string, patch: Patch = {}): PortfolioProject {
  const { general, source, ...rest } = patch;
  return {
    key: id,
    sourceId: id,
    source: {
      file: 'equipo-a.xlsx',
      label: 'Equipo A',
      author: 'Autor Uno',
      updatedAt: '2026-12-06T10:00:00.000Z',
      format: 'xlsx',
      ...source,
    },
    general: {
      ...DEFAULT_SCHEDULE_FIELDS,
      name: `Proyecto ${id}`,
      businessOwner: 'Área Uno',
      itBusinessPartner: null,
      projectManager: 'Gerente Uno',
      sponsor: null,
      location: null,
      phase: 'Ejecución',
      status: 'Activo',
      startDate: '2026-10-05',
      plannedEndDate: '2027-07-03',
      approvedBudgetUsd: 400_000,
      executedBudgetUsd: 100_000,
      scheduleProgressPct: 30,
      pendingDecision: null,
      statusComment: null,
      projectType: 'Aplicaciones',
      ...general,
    },
    classification: {
      factors: {
        businessImpact: 3,
        techComplexity: 3,
        implementationComplexity: 3,
        dependencies: 3,
        operationalCriticality: 3,
        areasInvolved: 3,
        vendorCount: 3,
        residualRisk: 3,
      },
      techChecklist: null,
      techForced: true,
      anchors: { cyber: 1, ot: 1, regulatory: 1, continuity: 1 },
    },
    weights: standardWeights(),
    weightsSource: 'estándar',
    ranges: standardRanges(),
    rangesSource: 'estándar',
    controlPoints: [],
    milestones: [],
    raid: [],
    tests: [],
    benefits: [],
    scheduleDigest: null,
    transferDigest: null,
    transferIssue: null,
    warnings: [],
    ...rest,
  };
}

/** Un riesgo Alto vigente (probabilidad 5 por impacto 4). */
export const highRisk = (itemId: string): PortfolioProject['raid'][number] => ({
  itemId,
  type: 'Riesgo',
  description: `Riesgo ${itemId}`,
  probability: 5,
  impact: 4,
  affectedAnchor: null,
  owner: 'Dueño Uno',
  mitigation: null,
  triggerEvent: null,
  contingency: null,
  reviewDate: null,
  status: 'Abierto',
});

export function loadResult(projects: PortfolioProject[], patch: Partial<LoadResult> = {}): LoadResult {
  const files = [...new Set(projects.map((p) => p.source.file))].map((file) => ({
    file,
    label: projects.find((p) => p.source.file === file)?.source.label ?? file,
    author: 'Autor Uno',
    updatedAt: '2026-12-06T10:00:00.000Z',
    format: 'xlsx' as const,
    kind: 'proyectos' as const,
    projectCount: projects.filter((p) => p.source.file === file).length,
    idRange: null,
  }));
  return { projects, files, problems: [], warnings: [], ...patch };
}
