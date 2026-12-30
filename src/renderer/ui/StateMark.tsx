import type { HealthStatus } from '../../modules/pmo/domain/types';

type Shape = 'diamond' | 'triangle' | 'circle';
const SHAPE: Record<HealthStatus, Shape> = { Crítico: 'diamond', Atención: 'triangle', Saludable: 'circle' };
const PATH: Record<Shape, string> = {
  diamond: 'M10 1.5 18.5 10 10 18.5 1.5 10z',
  triangle: 'M10 2.5 18.4 17.2H1.6z',
  circle: 'M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16z',
};

/** Solo la forma, para lugares donde el texto del estado ya está al lado (siempre decorativa). */
export function StateGlyph({ state, size = 14 }: { state: HealthStatus; size?: number }) {
  const shape = SHAPE[state];
  return (
    <svg
      className="state-glyph"
      data-state={state}
      data-shape={shape}
      width={size}
      height={size}
      viewBox="0 0 20 20"
      aria-hidden="true"
    >
      <path d={PATH[shape]} fill="currentColor" />
    </svg>
  );
}

/**
 * Indicador de estado del rediseño «sala de control»: forma + texto (rombo = crítico, triángulo = atención,
 * círculo = saludable). El estado nunca va solo en color (constitución 19): el glifo es decorativo y el texto es el
 * nombre accesible. El color lo pone la regla `.state-mark[data-state]` de pulse.css.
 */
export function StateMark({ state, size = 14 }: { state: HealthStatus; size?: number }) {
  return (
    <span className="state-mark" data-state={state}>
      <StateGlyph state={state} size={size} />
      <span className="state-text">{state}</span>
    </span>
  );
}
