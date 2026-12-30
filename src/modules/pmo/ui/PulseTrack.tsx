import { useEffect, useState } from 'react';
import type { HealthStatus } from '../domain/types';
import type { PulseModel, PulseSegment } from './pulse-model';

// Línea de pulso de la matriz de Puntos de Control (rediseño «sala de control»). Solo pinta lo que dice `pulseModel`:
// ningún cálculo de salud aquí. El SVG cubre las 7 columnas de la matriz (cada estación en el centro de su columna) y se
// estira en horizontal; el trazo no se deforma (`vector-effect: non-scaling-stroke`). Los nodos son HTML, en la matriz.

const COLS = 7;
const W = 700; // 100 unidades por columna
const MID = 7.5; // eje del trazo: centro de los nodos de 15 px
const AMP_PX: Record<PulseSegment['amplitude'], number> = { 0: 0, 1: 2, 2: 4, 3: 7 };

const x = (station: number): number => station * (W / COLS) + W / COLS / 2;
const f = (n: number): string => (Math.round(n * 10) / 10).toString();

/** Trazo de un tramo: línea plana con latidos (picos arriba y abajo) a distancias fijas; nada es aleatorio. */
export function segmentPath(seg: PulseSegment): string {
  const x0 = x(seg.from);
  const x1 = x(seg.to);
  const len = x1 - x0;
  const a = AMP_PX[seg.amplitude];
  if (a === 0) return `M${f(x0)} ${MID}H${f(x1)}`;
  const beats = seg.kind === 'live' ? 2 : 1;
  const w = 10; // semiancho de un latido
  let d = `M${f(x0)} ${MID}`;
  for (let b = 0; b < beats; b += 1) {
    const c = x0 + (len * (b + 1)) / (beats + 1);
    d += `H${f(c - w)}L${f(c - w / 2)} ${f(MID + a * 0.4)}L${f(c)} ${f(MID - a)}L${f(c + w / 2)} ${f(MID + a * 0.6)}L${f(c + w)} ${MID}`;
  }
  return `${d}H${f(x1)}`;
}

export function usePrefersReducedMotion(): boolean {
  const query = (): MediaQueryList | null =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;
  const [reduce, setReduce] = useState<boolean>(() => query()?.matches ?? false);
  useEffect(() => {
    const mq = query();
    if (mq === null) return undefined;
    const on = (): void => setReduce(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduce;
}

/** `animate` solo se pasa verdadero si el sistema no pide movimiento reducido (ver `usePrefersReducedMotion`). */
export function PulseTrack({
  model,
  animate,
  health,
}: {
  model: PulseModel;
  animate: boolean;
  health?: HealthStatus;
}) {
  return (
    <svg
      className="pulse-track"
      data-health={health}
      role="img"
      aria-label={model.caption}
      viewBox={`0 0 ${W} 15`}
      preserveAspectRatio="none"
      focusable="false"
    >
      {model.segments.map((seg) => (
        <path
          key={`${seg.from}-${seg.to}`}
          className={`pulse-seg ${seg.kind}${animate && seg.kind === 'live' ? ' pulse-anim' : ''}`}
          data-kind={seg.kind}
          data-amplitude={seg.amplitude}
          d={segmentPath(seg)}
          fill="none"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={seg.kind === 'future' ? '2 6' : undefined}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}
