import type { ReactNode } from 'react';
import type { HealthStatus } from '../../modules/pmo/domain/types';
import { StateIcon } from './icons';

export type Tone = 'good' | 'warn' | 'crit' | 'neutral';
const GLYPH = { good: 'ok', warn: 'warn', crit: 'crit', neutral: 'wait' } as const;

/** Píldora de estado: tinte pálido + texto + glifo; nunca solo color (DESIGN.md). */
export function Pill({ tone, children, glyph = true }: { tone: Tone; children: ReactNode; glyph?: boolean }) {
  return (
    <span className={`pill ${tone}`}>
      {glyph ? <StateIcon glyph={GLYPH[tone]} /> : null}
      {children}
    </span>
  );
}

const HEALTH_TONE: Record<HealthStatus, Tone> = { Saludable: 'good', Atención: 'warn', Crítico: 'crit' };

export const HealthPill = ({ status }: { status: HealthStatus }) => (
  <Pill tone={HEALTH_TONE[status]}>{status}</Pill>
);
