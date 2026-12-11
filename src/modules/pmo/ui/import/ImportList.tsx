import { useId, useState } from 'react';
import type { ImportAction, ProjectPreview, ProjectState } from '../../../../renderer/api';
import { StateIcon } from '../../../../renderer/ui/icons';
import { ACTION_LABELS, STATE_LABELS, UI_TEXTS } from '../../import/reasons';
import { StatePill } from './import-parts';

// Lista de proyectos del libro (boceto pmo-importacion, D6, D7, D16). Un solo control por fila: «Nuevo» con la
// casilla «Crear»; «Ya existe en la app» e «ID ocupado en la carpeta del equipo» con opciones que empiezan en «No importar»;
// el inválido muestra su motivo y no se puede marcar. `null` en la selección = «No importar».

/** Con más de estos proyectos aparece el filtro por estado (D16). */
const FILTER_FROM = 10;
const STATES: ProjectState[] = ['new', 'exists', 'conflict', 'invalid', 'upToDate'];

export function ImportList({
  projects,
  selection,
  onChange,
  current = null,
  onOpen,
  detailId,
}: {
  projects: ProjectPreview[];
  selection: Record<string, ImportAction | null>;
  onChange: (sourceId: string, action: ImportAction | null) => void;
  /** El proyecto cuyo detalle se ve. */
  current?: string | null;
  /** Abrir el detalle de un proyecto; sin él, el nombre es solo texto (lista de «Nada que importar»). */
  onOpen?: (sourceId: string) => void;
  /** `id` del panel de detalle que controla el nombre. */
  detailId?: string;
}) {
  const [filter, setFilter] = useState<ProjectState | 'all'>('all');
  const counts = new Map<ProjectState, number>();
  for (const p of projects) counts.set(p.state, (counts.get(p.state) ?? 0) + 1);
  const withFilter = projects.length > FILTER_FROM;
  const shown = withFilter && filter !== 'all' ? projects.filter((p) => p.state === filter) : projects;

  const chip = (key: ProjectState | 'all', label: string, n: number) => (
    <button
      className="chip"
      type="button"
      key={key}
      aria-pressed={filter === key}
      onClick={() => setFilter(key)}
    >
      {label} <span className="n">{n}</span>
    </button>
  );

  return (
    <section className="panel" aria-labelledby="h-libro">
      <div className="panel-h">
        {/* Destino del foco al llegar a la vista previa (no entra en el orden de Tab). */}
        <h2 id="h-libro" className="imp-focus" tabIndex={-1}>
          {UI_TEXTS.bookProjects}
        </h2>
        <span className="meta">{UI_TEXTS.inBookCount(projects.length)}</span>
      </div>
      {withFilter ? (
        <div className="chips imp-filter" role="group" aria-label={UI_TEXTS.filterLabel}>
          {chip('all', UI_TEXTS.filterAll, projects.length)}
          {STATES.map((s) => {
            const n = counts.get(s) ?? 0;
            return n === 0 ? null : chip(s, STATE_LABELS[s], n);
          })}
        </div>
      ) : null}
      <ul className="imp-list">
        {shown.map((p) => (
          <li className={`imp-row${p.sourceId === current ? ' sel' : ''}`} key={p.sourceId}>
            <span className="c-id">{p.sourceId}</span>
            <div className="c-main">
              {onOpen === undefined ? (
                <span className="imp-name">{p.name}</span>
              ) : (
                <button
                  className="imp-open"
                  type="button"
                  aria-controls={detailId}
                  aria-current={p.sourceId === current ? 'true' : undefined}
                  onClick={() => onOpen(p.sourceId)}
                >
                  {p.name}
                </button>
              )}
              <RowControl
                project={p}
                action={selection[p.sourceId] ?? null}
                onChange={(action) => onChange(p.sourceId, action)}
              />
            </div>
            <span className="c-state">
              <StatePill state={p.state} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function RowControl({
  project: p,
  action,
  onChange,
}: {
  project: ProjectPreview;
  action: ImportAction | null;
  onChange: (action: ImportAction | null) => void;
}) {
  const name = useId();
  if (p.state === 'invalid') {
    return (
      <p className="imp-why crit">
        <StateIcon glyph="crit" />
        <span>{p.reason}</span>
      </p>
    );
  }
  if (p.choices.length === 0) return null;
  const legend = <legend className="imp-sr">{UI_TEXTS.whatToDo(p.sourceId)}</legend>;
  if (p.state === 'new') {
    return (
      <fieldset className="imp-ctl">
        {legend}
        <label>
          <input
            type="checkbox"
            checked={action === 'create'}
            onChange={(e) => onChange(e.target.checked ? 'create' : null)}
          />
          <span>{ACTION_LABELS.create}</span>
        </label>
      </fieldset>
    );
  }
  const options: [ImportAction | null, string][] = [
    [null, UI_TEXTS.doNotImport],
    ...p.choices.map((c): [ImportAction, string] => [
      c,
      c === 'newId'
        ? ACTION_LABELS.newId(p.proposedId ?? '')
        : c === 'complete'
          ? ACTION_LABELS.complete
          : ACTION_LABELS.create,
    ]),
  ];
  return (
    <fieldset className="imp-ctl">
      {legend}
      {options.map(([value, label]) => (
        <label key={value ?? 'none'}>
          <input
            type="radio"
            name={name}
            value={value ?? ''}
            checked={action === value}
            onChange={() => onChange(value)}
          />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}
