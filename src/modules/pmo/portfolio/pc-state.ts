import type { ControlPoint } from '../domain/control-points';
import type { PortfolioProject } from './model';

// Estado de un Punto de Control según su registro: lo usan la pestaña Proyecto y su reporte, para que no se
// contradigan.

/** A aprobado, C con condiciones, P pendiente, X no aplica, V vetado. */
export type PcState = 'A' | 'C' | 'P' | 'X' | 'V';

export function pcState(point: ControlPoint, project: PortfolioProject): { state: PcState; label: string } {
  if (!point.applies) return { state: 'X', label: 'No aplica' };
  const record = project.controlPoints.find((c) => c.n === point.n);
  if (record?.cyberOtConformity === 'Veto') return { state: 'V', label: 'Bloqueado por veto Ciber/OT' };
  switch (record?.decision) {
    case 'Aprobar':
      return { state: 'A', label: 'Aprobado' };
    case 'Aprobar con condiciones':
      return { state: 'C', label: 'Aprobado con condiciones' };
    case 'En espera':
    case 'No aprobar':
      return { state: 'P', label: record.decision };
    default:
      return { state: 'P', label: 'Pendiente' };
  }
}
