import type { ProjectView } from '../../../renderer/api';

// Botón principal de la pantalla del proyecto (CA-08, S9): el siguiente paso lógico del ciclo de vida.

export interface NextStep {
  label: string;
  tab: string;
  sub?: string;
}

export function nextStep(view: ProjectView): NextStep | null {
  const plant = view.computed.plant;
  if (plant !== null) {
    // Una planta no usa Clasificación ni Puntos de Control: sigue la primera compuerta pendiente (CA-04).
    if (view.general.status === 'Cerrado') return null;
    const step = plant.nextStep;
    return step === null
      ? { label: 'Ir a Transferencia y cierre', tab: 'transferencia' }
      : {
          label: `Ir a la compuerta del paso ${String(step.n)}`,
          tab: 'levantamiento',
          sub: `checklist/${String(step.n)}`,
        };
  }
  if (view.computed.classification.kind === 'unclassified') {
    return { label: 'Completar clasificación', tab: 'clasificacion' };
  }
  if (view.general.status === 'Cerrado') return null;
  const next = view.computed.nextControlPoint;
  if (next === null) return null;
  if (next.kind === 'next') return { label: `Registrar decisión de PC${String(next.n)}`, tab: 'pc' };
  return { label: 'Ir a Transferencia y cierre', tab: 'transferencia' };
}
