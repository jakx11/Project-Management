import { useEffect, useRef, type KeyboardEvent } from 'react';
import { StateIcon } from '../../../../renderer/ui/icons';
import { OWNERS, PHASE_NAMES } from '../../schedule/compute';
import { PHASE_NUMBERS, type Task } from '../../schedule/types';
import { filterName, filterNumber } from '../../../../renderer/ui/input-filters';
import type { TaskForm } from './task-form';

// Fila nueva en blanco de la tabla de tareas (CA-09, T519), al estilo de una hoja: se escribe en la propia tabla y
// Enter o Tab recorren las celdas editables. Solo la actividad es obligatoria. La edición avanzada (hito, criterios,
// notas, fechas reales) sigue en el diálogo, con el lápiz de la fila ya creada.

/** Las celdas por las que Enter avanza, en orden; Enter en la última guarda la tarea. */
export const ENTRY_FIELDS = [
  'activity',
  'durationDays',
  'plannedStart',
  'plannedEnd',
  'owner',
  'dependsOn',
  'progressPct',
] as const;
type EntryField = (typeof ENTRY_FIELDS)[number];

const LABELS: Record<EntryField | 'phase', string> = {
  activity: 'Actividad',
  durationDays: 'Duración',
  plannedStart: 'Inicio planificado',
  plannedEnd: 'Fin planificado',
  owner: 'Responsable',
  dependsOn: 'Dependencia',
  progressPct: '% avance',
  phase: 'Fase',
};

const labelOf = (field: EntryField | 'phase'): string => `${LABELS[field]} de la tarea nueva`;

export function TaskEntryRow({
  form,
  errors,
  tasks,
  level,
  focusTick,
  onChange,
  onCommit,
  onCancel,
  onLeave,
}: {
  form: TaskForm;
  /** Mensajes por campo que ya se pueden mostrar. */
  errors: Record<string, string>;
  tasks: readonly Task[];
  /** Nivel que tendrá en el árbol: 1 principal. */
  level: number;
  /** Cambia cada vez que se abre una fila nueva: el foco va a «Actividad». */
  focusTick: number;
  onChange: (form: TaskForm) => void;
  /** Guarda la tarea; `next` abre otra fila en blanco debajo. */
  onCommit: (next: boolean) => void;
  onCancel: () => void;
  /** El foco salió de la fila. */
  onLeave: () => void;
}) {
  const row = useRef<HTMLTableRowElement>(null);
  /** Pasa el foco a una celda de la fila (se busca en el DOM: solo se usa desde eventos y efectos). */
  const focusField = (field: EntryField) =>
    row.current?.querySelector<HTMLElement>(`[data-field="${field}"]`)?.focus();
  useEffect(() => {
    row.current?.querySelector<HTMLElement>('[data-field="activity"]')?.focus();
  }, [focusTick]);

  const set = (field: keyof TaskForm, value: string) => onChange({ ...form, [field]: value });
  const keys = (field: EntryField | 'phase') => (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onCancel();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const at = field === 'phase' ? ENTRY_FIELDS.length - 1 : ENTRY_FIELDS.indexOf(field);
      const next = ENTRY_FIELDS[at + 1];
      if (e.ctrlKey || e.metaKey || next === undefined || field === 'phase') onCommit(true);
      else focusField(next);
    }
  };
  const bind = (field: EntryField | 'phase') => ({
    'data-field': field,
    'aria-label': labelOf(field),
    'aria-invalid': errors[field] === undefined ? undefined : (true as const),
    'aria-describedby': errors[field] === undefined ? undefined : 'cr-entry-errors',
    onKeyDown: keys(field),
  });
  const messages = Object.values(errors);

  return (
    <>
      <tr
        ref={row}
        id="fila-nueva"
        className="cr-entry"
        aria-label="Tarea nueva"
        onBlur={(e) => {
          const to = e.relatedTarget;
          if (to instanceof Node && !e.currentTarget.contains(to)) onLeave();
        }}
      >
        <td style={{ width: 52 }} data-label="ID">
          <span className="mono">{form.id}</span>
        </td>
        <td
          className="cut"
          style={level === 1 ? undefined : { paddingLeft: `${String(14 + (level - 1) * 18)}px` }}
        >
          {/* Crece en varias líneas: el nombre se ve completo mientras se escribe (CR-15). */}
          <textarea
            {...bind('activity')}
            aria-required
            className="input cr-name"
            rows={1}
            value={form.activity}
            onChange={(e) => set('activity', e.target.value.replace(/[\r\n]+/g, ' '))}
            autoComplete="off"
            placeholder="Escriba la actividad"
          />
        </td>
        <td className="r l2" data-label="Duración">
          <input
            {...bind('durationDays')}
            className="input r"
            inputMode="decimal"
            value={form.durationDays}
            onChange={(e) => set('durationDays', filterNumber(e.target.value, { negative: false }))}
            autoComplete="off"
          />
        </td>
        <td className="r l2 nw" data-label="Inicio planificado">
          <input
            {...bind('plannedStart')}
            className="input"
            type="date"
            value={form.plannedStart}
            onChange={(e) => set('plannedStart', e.target.value)}
          />
        </td>
        <td className="r l2 nw" data-label="Fin planificado">
          <input
            {...bind('plannedEnd')}
            className="input"
            type="date"
            value={form.plannedEnd}
            onChange={(e) => set('plannedEnd', e.target.value)}
          />
        </td>
        <td className="l2" data-label="Responsable">
          <input
            {...bind('owner')}
            className="input"
            list="cr-entry-owners"
            value={form.owner}
            onChange={(e) => set('owner', filterName(e.target.value))}
            autoComplete="off"
          />
          <datalist id="cr-entry-owners">
            {OWNERS.map((o) => (
              <option key={o} value={o} />
            ))}
          </datalist>
        </td>
        <td className="r l2" data-label="Dependencia">
          <select
            {...bind('dependsOn')}
            className="input"
            value={form.dependsOn}
            onChange={(e) => set('dependsOn', e.target.value)}
          >
            <option value="">Ninguna</option>
            {tasks.map((t) => (
              <option key={t.id} value={t.id}>
                {`${t.id} · ${t.activity}`}
              </option>
            ))}
          </select>
        </td>
        <td className="r l2 nw" data-label="% avance">
          <input
            {...bind('progressPct')}
            className="input r"
            inputMode="decimal"
            value={form.progressPct}
            onChange={(e) => set('progressPct', filterNumber(e.target.value, { negative: false }))}
            autoComplete="off"
          />
        </td>
        <td className="l2" data-label="Fase">
          <select
            {...bind('phase')}
            className="input"
            value={form.phase}
            onChange={(e) => set('phase', e.target.value)}
          >
            {PHASE_NUMBERS.map((n) => (
              <option key={n} value={String(n)}>
                {`${String(n)} · ${PHASE_NAMES[n]}`}
              </option>
            ))}
          </select>
        </td>
        <td>
          <span className="meta">Nueva</span>
        </td>
        <td className="r">
          <span className="row-actions">
            <button className="btn small primary" type="button" onClick={() => onCommit(false)}>
              Agregar
              <span className="vh"> tarea {form.id}</span>
            </button>
            <button className="btn small" type="button" onClick={onCancel}>
              Cancelar
              <span className="vh"> tarea nueva</span>
            </button>
          </span>
        </td>
      </tr>
      {messages.length === 0 ? null : (
        <tr id="fila-nueva-errores" className="cr-entry-errors">
          <td colSpan={11}>
            <div id="cr-entry-errors" role="alert">
              {messages.map((m) => (
                <span key={m} className="err" style={{ display: 'block' }}>
                  <StateIcon glyph="crit" />
                  {m}
                </span>
              ))}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
