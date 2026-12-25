import { Pill, type Tone } from '../../../../renderer/ui/Pill';
import type { PlantStatus } from '../../portfolio/plants';
import { dec } from './portfolio-tab-format';

// Piezas que comparten las vistas de la pestaña «Plantas»: estatus, porcentajes y el enlace a la ficha.

export const STATUS_TONE: Record<PlantStatus, Tone> = { Rojo: 'crit', Ámbar: 'warn', Verde: 'good' };

export const StatusPill = ({ status }: { status: PlantStatus }) => (
  <Pill tone={STATUS_TONE[status]}>{status}</Pill>
);

export const pctText = (n: number): string => `${dec(n, n % 1 === 0 ? 0 : 1)} %`;

export const codText = (days: number): string =>
  days >= 0 ? `en ${String(days)} d` : `hace ${String(-days)} d`;

export const PlantLink = ({
  id,
  name,
  openProject,
}: {
  id: string;
  name: string;
  openProject: (key: string) => void;
}) => (
  <button
    type="button"
    className="plt-link"
    onClick={() => {
      openProject(id);
    }}
  >
    {name}
  </button>
);
