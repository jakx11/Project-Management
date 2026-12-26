import type { VigenteSource } from '../schedule/vigentes';

// Textos del origen de los hitos y del % de avance vigentes (boceto pmo-cronograma, pantallas 53 a 58; CR-13, CR-17).

export const ORIGIN_TEXT: Readonly<Record<VigenteSource, string>> = {
  cronograma: 'Del cronograma',
  referencia: 'Referencia (capturado a mano)',
  fechas: 'Estimado por las fechas del proyecto',
  levantamiento: 'Del Levantamiento',
};

export const MILESTONES_FROM_SCHEDULE =
  'Los hitos se calculan con base en el cronograma. Los capturados a mano se conservan como referencia.';
export const NO_SCHEDULE_YET =
  'Este proyecto aún no tiene cronograma: valen los hitos y el % de avance capturados a mano. Al agregar la primera tarea pasarán a calcularse del cronograma.';
export const NO_PROGRESS = 'sin cronograma ni valor de referencia';
export const NO_PROGRESS_DATES = 'sin fechas suficientes ni valor de referencia';
