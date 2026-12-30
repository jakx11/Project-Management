import type { HealthStatus } from '../domain/types';

// Modelo puro de la línea de pulso (rediseño «sala de control»): decide qué tramo es aprobado, vivo o futuro y con qué
// amplitud late. No calcula salud (viene de `view.computed.health`), no usa fechas ni azar: el componente solo pinta.

export type SegmentKind = 'approved' | 'live' | 'future';
export interface PulseSegment {
  from: number;
  to: number;
  kind: SegmentKind;
  amplitude: 0 | 1 | 2 | 3;
}
export interface PulseNode {
  index: number;
  state: 'approved' | 'current' | 'future';
}
export interface PulseModel {
  segments: PulseSegment[];
  nodes: PulseNode[];
  caption: string;
}
export interface PulseInput {
  stations: 7;
  /** Puntos con decisión Aprobar / Aprobar con condiciones (0..7). */
  approved: number;
  /** Estación de la fase actual (0..6); `null` si el proyecto no tiene nivel. */
  currentIndex: number | null;
  health: HealthStatus;
}

const LIVE_AMPLITUDE: Record<HealthStatus, 1 | 2 | 3> = { Saludable: 1, Atención: 2, Crítico: 3 };
const HEALTH_WORD: Record<HealthStatus, string> = {
  Saludable: 'saludable',
  Atención: 'atención',
  Crítico: 'crítico',
};

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, Math.trunc(n)));

export function pulseModel(input: PulseInput): PulseModel {
  const n = input.stations;
  const last = n - 1;
  if (input.currentIndex === null) {
    return {
      segments: Array.from({ length: last }, (_, i) => ({
        from: i,
        to: i + 1,
        kind: 'future',
        amplitude: 0,
      })),
      nodes: Array.from({ length: n }, (_, index) => ({ index, state: 'future' })),
      caption: 'Pulso: sin nivel asignado · sin tramo vivo',
    };
  }
  const approved = clamp(input.approved, 0, n);
  const current = clamp(input.currentIndex, 0, last);
  const allDone = approved >= n;
  const segments: PulseSegment[] = Array.from({ length: last }, (_, i) => {
    const kind: SegmentKind = allDone || i + 1 <= current ? 'approved' : i === current ? 'live' : 'future';
    const amplitude = kind === 'approved' ? 1 : kind === 'live' ? LIVE_AMPLITUDE[input.health] : 0;
    return { from: i, to: i + 1, kind, amplitude };
  });
  const nodes: PulseNode[] = Array.from({ length: n }, (_, index) => ({
    index,
    state: allDone || index < current ? 'approved' : index === current ? 'current' : 'future',
  }));
  const live = segments.find((s) => s.kind === 'live');
  const tramo =
    live === undefined ? 'sin tramo vivo' : `tramo vivo entre PC${live.from + 1} y PC${live.to + 1}`;
  return {
    segments,
    nodes,
    caption: `Pulso: ${HEALTH_WORD[input.health]} · ${approved} de ${n} aprobados · ${tramo}`,
  };
}
