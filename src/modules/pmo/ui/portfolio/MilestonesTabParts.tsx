import type { ReactNode } from 'react';
import { Pill, type Tone } from '../../../../renderer/ui/Pill';
import type { HealthStatus } from '../../domain/types';
import type { MilestoneStatus } from '../../domain/health';
import type { ProjectRef, ProjectRow } from '../../portfolio/aggregate-types';
import { ProjectChip } from './PortfolioTabParts';

// Piezas que comparten las secciones de la pestaña Hitos y beneficios.

export type Rows = Map<string, ProjectRow>;

export const rowsOf = (rows: ProjectRow[]): Rows => new Map(rows.map((r) => [r.key, r]));

/** Marca del proyecto que abre su pestaña; el estado de salud va en el nombre accesible (como las otras pestañas). */
export function ProjectButton({
  project,
  health,
  onOpen,
}: {
  project: ProjectRef;
  health: HealthStatus;
  onOpen: (key: string) => void;
}) {
  return <ProjectChip projectKey={project.key} name={project.name} health={health} onOpen={onOpen} />;
}

/** Salud del proyecto desde las filas del resumen; los agregados salen de los mismos visibles, así que siempre está. */
export const healthOf = (rows: Rows, key: string): HealthStatus => rows.get(key)?.health ?? 'Atención';

const MILESTONE_TONE: Record<MilestoneStatus, Tone> = {
  Saludable: 'good',
  Completado: 'good',
  Atención: 'warn',
  'En riesgo': 'warn',
  Crítico: 'crit',
};

export const statusLabel = (status: MilestoneStatus | null): string => status ?? 'Sin estado';

export const StatusPill = ({ status }: { status: MilestoneStatus | null }) => (
  <Pill tone={status === null ? 'neutral' : MILESTONE_TONE[status]}>{statusLabel(status)}</Pill>
);

export function Panel({
  id,
  title,
  meta,
  children,
}: {
  id: string;
  title: string;
  meta?: string;
  children: ReactNode;
}) {
  return (
    <section className="panel" aria-labelledby={id}>
      <div className="panel-h">
        <h2 id={id}>{title}</h2>
        {meta === undefined ? null : <span className="meta">{meta}</span>}
      </div>
      {children}
    </section>
  );
}
