import type { ProjectView } from '../../../../renderer/api';
import type { TransferData, TransferSummary } from '../../transfer/types';
import type { TransferErrors } from './transfer-state';

// Contrato común de las seis vistas de la pestaña «Transferencia y cierre» (T427). Cada vista recibe la
// transferencia del borrador ya resumida con «hoy», y la cambia solo con `edit` (se guarda como borrador).

export const TRANSFER_VIEWS = [
  ['resumen', 'Resumen'],
  ['entrega', 'Entrega'],
  ['paquete', 'Verificación'],
  ['pendientes', 'Pendientes'],
  ['contratos', 'Contratos y servicios'],
  ['cierre', 'Cierre y firmas'],
] as const;
export type TransferViewKey = (typeof TRANSFER_VIEWS)[number][0];

export interface TransferViewProps {
  transfer: TransferData;
  /** Calculado por `summarize` con «hoy» local, el presupuesto y el cronograma del proyecto: la única regla. */
  summary: TransferSummary;
  today: string;
  /** El proyecto (datos generales de solo lectura, cronograma, presupuesto). */
  view: ProjectView;
  /** Copia de otra persona: todos los controles deshabilitados. */
  readOnly: boolean;
  /** Errores del guardado por campo (`contracts.3.end`). */
  errors: TransferErrors;
  edit: (fn: (t: TransferData) => TransferData) => void;
  /** Guarda ya el borrador pendiente: se llama al salir de un campo. */
  flush: () => Promise<void>;
  /** Cambia de vista (p. ej. «Ver en la Verificación»). */
  go: (view: TransferViewKey) => void;
}
