import { roundPct } from '../../schedule/compute';
import type { ReactNode } from 'react';
import { StateIcon, type Glyph } from '../../../../renderer/ui/icons';
import { Pill, type Tone } from '../../../../renderer/ui/Pill';
import type { KeyDateStatus, TaskStatus } from '../../schedule/types';

// Piezas comunes de las vistas del cronograma: estado con texto, glifo y tono (nunca solo color; D-B3) y la raya con
// nombre accesible.

export const TASK_TONE: Record<TaskStatus, [Tone, Glyph]> = {
  Completada: ['good', 'ok'],
  Atrasada: ['crit', 'crit'],
  'En riesgo': ['warn', 'warn'],
  'En curso': ['acc', 'prog'],
  'No iniciada': ['neutral', 'wait'],
};

export const KEY_DATE_TONE: Record<KeyDateStatus, [Tone, Glyph]> = {
  'En fecha': ['good', 'ok'],
  Choque: ['crit', 'crit'],
  'Sin actividad ligada': ['warn', 'warn'],
  'Sin fecha': ['neutral', 'wait'],
};

export const TaskPill = ({ status }: { status: TaskStatus }) => (
  <Pill tone={TASK_TONE[status][0]} icon={TASK_TONE[status][1]}>
    {status}
  </Pill>
);

export const KeyDatePill = ({ status }: { status: KeyDateStatus }) => (
  <Pill tone={KEY_DATE_TONE[status][0]} icon={KEY_DATE_TONE[status][1]}>
    {status}
  </Pill>
);

export const Dash = ({ label = 'Sin dato' }: { label?: string }) => (
  <span className="dash" role="img" aria-label={label}>
    —
  </span>
);

export const MilestoneMark = ({ children = 'Hito' }: { children?: ReactNode }) => (
  <span className="cr-mt">
    <StateIcon glyph="dia" size={10} />
    {children}
  </span>
);

/** «2 actividades · 40 %»: el resumen de un paso en la Tabla, el Gantt y la hoja. */
export const stepMeta = (count: number, pct: number | null): string =>
  `${String(count)} ${count === 1 ? 'actividad' : 'actividades'}${pct === null ? '' : ` · ${String(roundPct(pct))} %`}`;
