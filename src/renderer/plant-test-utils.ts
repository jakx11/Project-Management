import { energyPlantPort } from '../modules/energy-plants/domain/port';
import { initialDocument } from '../modules/energy-plants/domain/initial';
import type { PlantData } from '../modules/energy-plants/domain/types';
import { ANNEX_A_PARAMS } from '../modules/pmo/domain/types';
import { computeProject } from '../modules/pmo/main/compute';
import type { Project } from '../modules/pmo/model';
import { scadaProject, TODAY } from '../modules/pmo/ui/test-fixtures';
import type { ProjectView } from './api';
import { fakeClient, ok } from './test-utils';

// Planta de ejemplo (datos inventados) para las pruebas de componente de Plantas Nuevas.

export { TODAY };

export function plantDoc(patch: (doc: PlantData) => void = () => undefined): PlantData {
  const doc = initialDocument();
  patch(doc);
  return doc;
}

export function plantView(doc: PlantData = plantDoc(), patch: Partial<Project> = {}): ProjectView {
  const base = scadaProject();
  const project: Project = {
    ...base,
    id: 'P-007',
    general: {
      ...base.general,
      name: 'Planta Solar de ejemplo',
      location: 'Pueblo de ejemplo',
      startDate: '2026-07-06',
      plannedEndDate: null,
      projectManager: 'Ana Prueba',
      sponsor: 'Beto Ejemplo',
      scheduleProgressPct: null,
    },
    milestones: [],
    raid: [],
    lastLevel: null,
    plant: doc,
    ...patch,
  };
  return {
    ...project,
    computed: computeProject(project, ANNEX_A_PARAMS, TODAY, energyPlantPort),
    notices: [],
  };
}

/** Cliente falso que abre la planta y acepta borradores. */
export const plantClient = (view: ProjectView, extra: Parameters<typeof fakeClient>[0] = {}) =>
  fakeClient({
    setup: { getState: () => ok(plantState) },
    ...extra,
    projects: { get: () => ok(view), ...extra.projects },
    drafts: {
      get: () => ok(null),
      save: () => ok(null),
      discard: () => ok(null),
      ...extra.drafts,
    },
  });

const plantState = {
  teamFolder: 'C:/equipo',
  teamFolderAvailable: true,
  theme: 'dark' as const,
  sidebarCollapsed: false,
  author: 'ana',
  appVersion: '2.0.0',
  dbState: 'ok' as const,
};
