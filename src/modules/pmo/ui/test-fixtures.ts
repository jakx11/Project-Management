import { DEFAULT_SCHEDULE_FIELDS } from '../model';
import type { ProjectView } from '../../../renderer/api';
import { ANNEX_A_PARAMS } from '../domain/types';
import type { Project } from '../model';
import { emptySchedule } from '../schedule/types';
import { computeProject } from '../main/compute';

// Datos de prueba de la interfaz: el caso SCADA del boceto aprobado (Anexo B del spec). Nombres de personas inventados.

export const TODAY = '2026-12-02';

export function scadaProject(patch: Partial<Project> = {}): Project {
  return {
    id: 'P-014',
    general: {
      ...DEFAULT_SCHEDULE_FIELDS,
      name: 'Modernización SCADA Planta Umaña',
      businessOwner: 'Operaciones de Generación',
      itBusinessPartner: 'Kevin Matute',
      projectManager: 'Lucía Andino',
      sponsor: 'Ramón Castellanos',
      location: 'Planta Umaña',
      phase: 'Planificación',
      status: 'Activo',
      startDate: '2026-07-06',
      plannedEndDate: '2027-02-26',
      approvedBudgetUsd: 420000,
      executedBudgetUsd: 168000,
      scheduleProgressPct: 31,
      pendingDecision: null,
      statusComment: null,
      projectType: 'Infraestructura OT',
    },
    classification: {
      factors: {
        businessImpact: 4,
        techComplexity: 4,
        implementationComplexity: 3,
        dependencies: 3,
        operationalCriticality: 4,
        areasInvolved: 3,
        vendorCount: 3,
        residualRisk: 3,
      },
      // Integraciones, Entorno OT y Exigencia técnica: 3 casillas → puntaje 4 (el mismo que antes, a mano).
      techChecklist: [true, false, true, false, false, true],
      techForced: false,
      anchors: { cyber: 4, ot: 4, regulatory: 2, continuity: 3 },
    },
    controlPoints: [
      ['2026-08-14', '2026-08-18', 'Aprobar', 'No aplica'],
      ['2026-10-02', '2026-10-06', 'Aprobar con condiciones', 'Conforme'],
      ['2026-12-15', null, 'Pendiente', 'Pendiente'],
      ['2027-01-29', null, 'Pendiente', 'Pendiente'],
      ['2027-02-12', null, 'Pendiente', 'Pendiente'],
      ['2027-02-26', null, 'Pendiente', 'No aplica'],
      ['2027-08-27', null, 'Pendiente', 'No aplica'],
    ].map(([plannedDate, actualDate, decision, cyberOtConformity], i) => ({
      n: (i + 1) as 1,
      plannedDate: plannedDate as string,
      actualDate: actualDate as string | null,
      decision: decision as 'Aprobar',
      approver: null,
      cyberOtConformity: cyberOtConformity as 'Conforme',
      notes: null,
    })),
    milestones: [
      ['H-01', 'Ingeniería básica aprobada', '2026-08-14', 'Completado'],
      ['H-02', 'Compra de RTU adjudicada', '2026-10-02', 'Completado'],
      ['H-03', 'FAT del nuevo SCADA en fábrica', '2026-12-11', 'Saludable'],
      ['H-04', 'Montaje de RTU en Planta Umaña', '2027-01-22', 'Saludable'],
    ].map(([milestoneId, name, date, status]) => ({
      milestoneId: milestoneId as string,
      name: name as string,
      owner: 'Kevin Matute',
      date: date as string,
      acceptanceCriteria: 'Protocolo firmado',
      status: status as 'Completado',
    })),
    raid: [
      ['R-01', 'Riesgo', 'Repuestos de RTU con 10 semanas de entrega', 2, 3, 'Abierto'],
      ['R-02', 'Dependencia', 'Enlace de fibra a la subestación', 2, 2, 'Abierto'],
      ['R-03', 'Riesgo', 'Ventana de parada de planta sin confirmar', 3, 3, 'En mitigación'],
      ['R-05', 'Riesgo', 'Rotación del integrador', 2, 2, 'Cerrado'],
    ].map(([itemId, type, description, probability, impact, status]) => ({
      itemId: itemId as string,
      type: type as 'Riesgo',
      description: description as string,
      probability: probability as 1,
      impact: impact as 1,
      affectedAnchor: null,
      owner: 'Lucía Andino',
      mitigation: null,
      triggerEvent: null,
      contingency: null,
      reviewDate: null,
      status: status as 'Abierto',
    })),
    tests: [],
    benefits: [],
    schedule: emptySchedule(),
    transfer: null,
    plant: null,
    publicationStatus: 'Publicado',
    lastPublishedAt: '2026-12-02T14:32:00',
    paramsSnapshot: ANNEX_A_PARAMS,
    lastLevel: 'Estratégico',
    createdAt: '2026-12-01T10:00:00',
    updatedAt: '2026-12-02T14:32:00',
    ...patch,
  };
}

/** Lo que devuelve `projects.get`: el proyecto + lo calculado con el dominio real + avisos. */
export function scadaView(patch: Partial<Project> = {}, notices: string[] = []): ProjectView {
  const project = scadaProject(patch);
  return { ...project, computed: computeProject(project, ANNEX_A_PARAMS, TODAY), notices };
}
