import type { ReactNode } from 'react';
import type { HealthStatus } from '../../modules/pmo/domain/types';
import { StateIcon, type Glyph } from './icons';

export type Tone = 'good' | 'warn' | 'crit' | 'neutral' | 'acc';
const GLYPH: Record<Tone, Glyph> = { good: 'ok', warn: 'warn', crit: 'crit', neutral: 'wait', acc: 'plus' };

/** Píldora de estado: tinte pálido + texto + glifo; nunca solo color (DESIGN.md). `icon` cambia el glifo del tono. */
export function Pill({
  tone,
  children,
  glyph = true,
  icon,
}: {
  tone: Tone;
  children: ReactNode;
  glyph?: boolean;
  icon?: Glyph;
}) {
  return (
    <span className={`pill ${tone}`}>
      {glyph ? <StateIcon glyph={icon ?? GLYPH[tone]} /> : null}
      {children}
    </span>
  );
}

const HEALTH_TONE: Record<HealthStatus, Tone> = { Saludable: 'good', Atención: 'warn', Crítico: 'crit' };

export const HealthPill = ({ status }: { status: HealthStatus }) => (
  <Pill tone={HEALTH_TONE[status]}>{status}</Pill>
);
