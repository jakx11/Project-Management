import { PHASES, type Phase } from '../domain/types';
import type { PhaseNumber } from './types';

// Los 12 pasos del protocolo de Plantas Nuevas vistos desde el cronograma: el paso de una tarea sale de su ID (no hay
// campo nuevo: las apps 2.0 siguen leyendo la copia) y cada paso cae en una fase PULSE. Puro.

export const PLANT_STEPS = 12;

/** `P8-04` o `P8-04.1` → 8; sin ese formato (o fuera de 1 a 12), `null`: «Sin paso». */
export function stepOf(id: string): number | null {
  const match = /^P(\d{1,2})-\d+(\.\d+)*$/i.exec(id.trim());
  if (match === null) return null;
  const step = Number(match[1]);
  return step >= 1 && step <= PLANT_STEPS ? step : null;
}

/** Fase PULSE de un paso (S4): 1 → Inicio; 2–7 → Planificación; 8–9 → Ejecución; 10–11 → Despliegue; 12 → Cierre. */
export function phaseOfStep(step: number | null): Phase {
  if (step === null || step >= 12) return 'Cierre';
  if (step >= 10) return 'Despliegue';
  if (step >= 8) return 'Ejecución';
  return step >= 2 ? 'Planificación' : 'Inicio';
}

export const phaseNumberOfStep = (step: number | null): PhaseNumber =>
  (PHASES.indexOf(phaseOfStep(step)) + 1) as PhaseNumber;
