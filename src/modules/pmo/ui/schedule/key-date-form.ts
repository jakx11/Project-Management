import type { KeyDate } from '../../schedule/types';

// Una fecha clave como texto de formulario (boceto 19). Vacío = sin dato.

export interface KeyDateForm {
  name: string;
  plannedDate: string;
  actualDate: string;
  linkedTaskId: string;
}

export const keyDateToForm = (k: KeyDate): KeyDateForm => ({
  name: k.name,
  plannedDate: k.plannedDate ?? '',
  actualDate: k.actualDate ?? '',
  linkedTaskId: k.linkedTaskId ?? '',
});

export const blankKeyDate = (): KeyDate => ({
  name: '',
  plannedDate: null,
  actualDate: null,
  linkedTaskId: null,
});

export const formToKeyDate = (f: KeyDateForm): KeyDate => ({
  name: f.name,
  plannedDate: f.plannedDate === '' ? null : f.plannedDate,
  actualDate: f.actualDate === '' ? null : f.actualDate,
  linkedTaskId: f.linkedTaskId.trim() === '' ? null : f.linkedTaskId,
});

/** Texto del margen con signo: `+3`, `−2` (signo menos) o `0`. */
export const signed = (n: number): string => (n > 0 ? `+${String(n)}` : n < 0 ? `−${String(-n)}` : '0');
