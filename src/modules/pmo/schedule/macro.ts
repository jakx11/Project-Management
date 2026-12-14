import type { PhaseNumber, Task } from './types';

// Las 4 tareas macro con que nace un proyecto nuevo con cronograma (spec pmo-v1-2-cambios C-08, CA-10, S11):
// sin fechas ni duración; la persona las completa o las borra (importar un cronograma agrega por ID: no las sustituye).

const MACRO: readonly { id: string; activity: string; phase: PhaseNumber }[] = [
  { id: 'M-1', activity: 'Inicio', phase: 2 },
  { id: 'M-2', activity: 'Planificación y Diseño', phase: 3 },
  { id: 'M-3', activity: 'Ejecución e Implementación', phase: 4 },
  { id: 'M-4', activity: 'Transferencia y Cierre', phase: 6 },
];

/** Las 4 macro, objetos nuevos en cada llamada. */
export function macroTasks(): Task[] {
  return MACRO.map(({ id, activity, phase }) => ({
    id,
    phase,
    activity,
    owner: null,
    front: null,
    isMilestone: false,
    dependsOn: null,
    durationDays: null,
    plannedStart: null,
    plannedEnd: null,
    actualStart: null,
    actualEnd: null,
    baselineStart: null,
    baselineEnd: null,
    progressPct: null,
    notes: null,
    acceptanceCriteria: null,
  }));
}
