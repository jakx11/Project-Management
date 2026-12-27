import type { HealthStatus } from '../../domain/types';
import { PLANT_STATUSES, type PlantStatus } from '../../portfolio/plants';
import { NO_MANAGER, NO_TYPE, type Filters, type LevelFilter } from '../../portfolio/aggregate-types';
import {
  HEALTH_OPTIONS,
  LEVEL_OPTIONS,
  initialControls,
  type FilterOptions,
  type ViewControls,
} from './portfolio-state';
import type { TabKey } from './tab-types';

// Barra de filtros (boceto T114, decisión 3): debajo de las pestañas, no fija. Archivo, gerente, tipo, nivel, salud,
// «Incluir cerrados» y corte en Portafolio, Riesgos y Hitos; en Proyecto, el selector de proyecto y el corte.

export interface ProjectOption {
  key: string;
  name: string;
  closed: boolean;
}

interface Props {
  tab: Exclude<TabKey, 'datos'>;
  controls: ViewControls;
  options: FilterOptions;
  projects: ProjectOption[];
  /** Tipos de planta presentes en la lectura (pestaña Plantas). */
  plantTypes: string[];
  /** Proyecto efectivamente elegido (el primero si no se eligió ninguno). */
  projectKey: string | null;
  today: string;
  onChange: (next: ViewControls) => void;
}

const orNull = (value: string): string | null => (value === '' ? null : value);

interface SelectProps {
  id: string;
  label: string;
  all: string;
  value: string | null;
  values: { value: string; label: string }[];
  onPick: (value: string | null) => void;
  className?: string;
}

function FilterSelect({ id, label, all, value, values, onPick, className }: SelectProps) {
  return (
    <div className={className === undefined ? 'field' : `field ${className}`}>
      <label htmlFor={id}>{label}</label>
      <select className="input" id={id} value={value ?? ''} onChange={(e) => onPick(orNull(e.target.value))}>
        <option value="">{all}</option>
        {values.map((v) => (
          <option key={v.value} value={v.value}>
            {v.label}
          </option>
        ))}
      </select>
    </div>
  );
}

const same = (values: string[]) => values.map((v) => ({ value: v, label: v }));

export function PortfolioFilters({
  tab,
  controls,
  options,
  projects,
  projectKey,
  plantTypes,
  today,
  onChange,
}: Props) {
  const setFilter = (patch: Partial<Filters>) =>
    onChange({ ...controls, filters: { ...controls.filters, ...patch } });
  const { filters } = controls;
  const list = tab !== 'proyecto';
  const plants = tab === 'plantas';
  const setPlants = (patch: Partial<ViewControls['plants']>) =>
    onChange({ ...controls, plants: { ...controls.plants, ...patch } });
  const managerSelect = (
    <FilterSelect
      id="f-mgr"
      label="Gerente"
      all="Todos"
      value={filters.manager}
      values={same([...options.managers, NO_MANAGER])}
      onPick={(manager) => setFilter({ manager })}
    />
  );
  return (
    <form className="fbar" aria-label="Filtros del Tablero" onSubmit={(e) => e.preventDefault()}>
      {plants ? (
        <>
          {managerSelect}
          <FilterSelect
            id="f-ptype"
            label="Tipo de planta"
            all="Todos"
            value={controls.plants.type}
            values={same(plantTypes)}
            onPick={(type) => setPlants({ type })}
          />
          <FilterSelect
            id="f-pstatus"
            label="Estatus"
            all="Todos"
            value={controls.plants.status}
            values={same([...PLANT_STATUSES])}
            onPick={(status) => setPlants({ status: status as PlantStatus | null })}
          />
        </>
      ) : list ? (
        <>
          <FilterSelect
            className="fld-file"
            id="f-file"
            label="Archivo"
            all="Todos los archivos"
            value={filters.file}
            values={options.files}
            onPick={(file) => setFilter({ file })}
          />
          {managerSelect}
          <FilterSelect
            id="f-type"
            label="Tipo de proyecto"
            all="Todos"
            value={filters.projectType}
            values={same([...options.types, NO_TYPE])}
            onPick={(projectType) => setFilter({ projectType })}
          />
          <FilterSelect
            id="f-level"
            label="Nivel"
            all="Todos"
            value={filters.level}
            values={same(LEVEL_OPTIONS)}
            onPick={(level) => setFilter({ level: level as LevelFilter | null })}
          />
          <FilterSelect
            id="f-health"
            label="Salud"
            all="Todas"
            value={filters.health}
            values={same(HEALTH_OPTIONS)}
            onPick={(health) => setFilter({ health: health as HealthStatus | null })}
          />
        </>
      ) : (
        <div className="field fld-proj">
          <label htmlFor="f-proj">Proyecto</label>
          <select
            className="input"
            id="f-proj"
            value={projectKey ?? ''}
            onChange={(e) => onChange({ ...controls, projectKey: orNull(e.target.value) })}
          >
            {projects.map((p) => (
              <option key={p.key} value={p.key} title={p.closed ? 'Proyecto cerrado' : undefined}>
                {p.key} · {p.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="field fld-cut">
        <label htmlFor="f-cut">Fecha de corte</label>
        <input
          className="input"
          type="date"
          id="f-cut"
          value={controls.cutoff}
          onChange={(e) => onChange({ ...controls, cutoff: e.target.value === '' ? today : e.target.value })}
        />
      </div>
      {list ? (
        <div className="tail">
          <label className="fchk">
            <input
              type="checkbox"
              checked={controls.includeClosed}
              onChange={(e) => onChange({ ...controls, includeClosed: e.target.checked })}
            />
            Incluir cerrados
          </label>
          <button
            className="btn ghost small"
            type="button"
            onClick={() =>
              onChange({
                ...initialControls(today),
                cutoff: controls.cutoff,
                projectKey: controls.projectKey,
              })
            }
          >
            Quitar filtros
          </button>
        </div>
      ) : null}
      <p className="fnote">
        {plants
          ? 'La fecha de corte recalcula atrasos, estatus y días para el COD. Los filtros se reinician al abrir el Tablero.'
          : 'La fecha de corte recalcula hitos vencidos y salud. Los filtros se reinician al abrir el Tablero.'}
      </p>
    </form>
  );
}
