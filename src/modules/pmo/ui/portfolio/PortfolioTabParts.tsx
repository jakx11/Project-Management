import { Pill } from '../../../../renderer/ui/Pill';
import { StateMark } from '../../../../renderer/ui/StateMark';
import { StateIcon } from '../../../../renderer/ui/icons';
import type { HealthStatus, Level } from '../../domain/types';
import type { ProjectRow } from '../../portfolio/aggregate-types';

// Piezas pequeñas de la pestaña Portafolio que comparten sus secciones: marca de proyecto, nivel y salud de la fila.

export const HEALTH_TONE = { Saludable: 'good', Atención: 'warn', Crítico: 'crit' } as const;
export const HEALTH_GLYPH = { Saludable: 'ok', Atención: 'warn', Crítico: 'crit' } as const;

/** La marca del proyecto (clave con glifo de su salud): abre la pestaña Proyecto. El estado va en el nombre accesible. */
export function ProjectChip({
  projectKey,
  name,
  health,
  onOpen,
}: {
  projectKey: string;
  name: string;
  health: HealthStatus;
  onOpen: (key: string) => void;
}) {
  return (
    <button
      type="button"
      className={`pj ptab-pj ${HEALTH_TONE[health]}`}
      aria-label={`${projectKey}, ${name}, ${health}`}
      title={`${name} · ${health}`}
      onClick={() => {
        onOpen(projectKey);
      }}
    >
      <StateIcon glyph={HEALTH_GLYPH[health]} size={10} />
      {projectKey}
    </button>
  );
}

export const LevelTag = ({ level, plant = false }: { level: Level | null; plant?: boolean }) =>
  plant ? (
    <span className="tag">Planta nueva</span>
  ) : level === null ? (
    <Pill tone="neutral">Sin clasificar</Pill>
  ) : (
    <span className="tag">{level}</span>
  );

export const RowHealth = ({ row }: { row: ProjectRow }) =>
  row.closed ? <Pill tone="neutral">Cerrado</Pill> : <StateMark state={row.health} />;
