import type { ProjectView } from '../../../renderer/api';

// Botón principal de la pantalla del proyecto (CA-08, S9): el siguiente paso lógico del ciclo de vida.

export interface NextStep {
  label: string;
  tab: string;
}

export function nextStep(view: ProjectView): NextStep | null {
  if (view.computed.classification.kind === 'unclassified') {
    return { label: 'Completar clasificación', tab: 'clasificacion' };
  }
  if (view.general.status === 'Cerrado') return null;
  const next = view.computed.nextControlPoint;
  if (next === null) return null;
  if (next.kind === 'next') return { label: `Registrar decisión de PC${String(next.n)}`, tab: 'pc' };
  return { label: 'Ir a Transferencia y cierre', tab: 'transferencia' };
}
