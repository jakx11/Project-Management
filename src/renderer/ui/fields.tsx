import type { ReactNode } from 'react';
import { StateIcon } from './icons';
import { Pill } from './Pill';
import { Tip } from './Tip';
import type { Rating } from '../../modules/pmo/domain/types';
import { filterName, filterNumber } from './input-filters';

// Campos de captura (DESIGN.md «Campos»): etiqueta arriba, control de 34 px, error bajo el campo con ✕ y la regla en
// palabras. Cada campo avisa al salir (`onBlur`) para que el borrador se guarde (CA-16).

interface Common {
  id: string;
  label: string;
  hint?: string;
  error?: string | undefined;
  wide?: boolean;
  /** Ayuda flotante junto a la etiqueta: qué va en el campo. */
  tip?: string;
  /** Solo lectura en los campos de texto, fecha y número (p. ej. un valor calculado). */
  disabled?: boolean;
  /** Sin él no se puede guardar: asterisco en la etiqueta y `aria-required` en el control. */
  required?: boolean;
}

/** «* Campo obligatorio», una vez en cada formulario que tenga alguno. */
export function RequiredNote() {
  return (
    <p className="req-note">
      <span aria-hidden="true">*</span> Campo obligatorio
    </p>
  );
}

const describedBy = (id: string, c: Common) => (c.error ? `e-${id}` : c.hint ? `h-${id}` : undefined);

function Wrap({ id, label, hint, error, wide, tip, required, children }: Common & { children: ReactNode }) {
  return (
    <div className={`field${wide ? ' wide' : ''}`}>
      {tip === undefined ? (
        <label htmlFor={id} className={required ? 'req' : undefined}>
          {label}
        </label>
      ) : (
        <div className="label-row">
          <label htmlFor={id} className={required ? 'req' : undefined}>
            {label}
          </label>
          <Tip label={`Qué va en: ${label}`} text={tip} />
        </div>
      )}
      {children}
      {error ? (
        <span className="err" id={`e-${id}`}>
          <StateIcon glyph="crit" />
          {error}
        </span>
      ) : hint ? (
        <span className="hint" id={`h-${id}`}>
          {hint}
        </span>
      ) : null}
    </div>
  );
}

export function TextField(
  c: Common & {
    value: string;
    onChange: (value: string) => void;
    onBlur: () => void;
    type?: 'text' | 'date';
    /** `name`: nombre de persona (solo letras y `. - ' ,`; CA-14). */
    kind?: 'text' | 'name';
    placeholder?: string;
  },
) {
  return (
    <Wrap {...c}>
      <input
        className="input"
        id={c.id}
        type={c.type ?? 'text'}
        value={c.value}
        placeholder={c.placeholder}
        disabled={c.disabled}
        onChange={(e) => c.onChange(c.kind === 'name' ? filterName(e.target.value) : e.target.value)}
        onBlur={c.onBlur}
        aria-invalid={c.error ? true : undefined}
        aria-required={c.required}
        aria-describedby={describedBy(c.id, c)}
        autoComplete="off"
      />
    </Wrap>
  );
}

export function NumberField(
  c: Common & {
    value: string;
    unit: string;
    /** El campo admite signo `-` (CA-14). */
    negative?: boolean;
    onChange: (value: string) => void;
    onBlur: () => void;
  },
) {
  return (
    <Wrap {...c}>
      <div className="unit">
        <input
          className="input r"
          id={c.id}
          inputMode="decimal"
          disabled={c.disabled}
          value={c.value}
          onChange={(e) => c.onChange(filterNumber(e.target.value, { negative: c.negative === true }))}
          onBlur={c.onBlur}
          aria-invalid={c.error ? true : undefined}
          aria-required={c.required}
          aria-describedby={describedBy(c.id, c)}
          autoComplete="off"
        />
        <span>{c.unit}</span>
      </div>
    </Wrap>
  );
}

export function SelectField(
  c: Common & {
    value: string;
    options: readonly (string | { value: string; label: string })[];
    onChange: (value: string) => void;
    onBlur: () => void;
    /** Texto de la opción vacía; sin él, no hay opción vacía. */
    empty?: string;
  },
) {
  return (
    <Wrap {...c}>
      <select
        className="input"
        id={c.id}
        value={c.value}
        onChange={(e) => c.onChange(e.target.value)}
        onBlur={c.onBlur}
        aria-invalid={c.error ? true : undefined}
        aria-required={c.required}
        aria-describedby={describedBy(c.id, c)}
      >
        {c.empty === undefined ? null : <option value="">{c.empty}</option>}
        {c.options.map((o) => {
          const { value, label } = typeof o === 'string' ? { value: o, label: o } : o;
          return (
            <option key={value} value={value}>
              {label}
            </option>
          );
        })}
      </select>
    </Wrap>
  );
}

export function TextAreaField(
  c: Common & { value: string; onChange: (value: string) => void; onBlur: () => void },
) {
  return (
    <Wrap {...c}>
      <textarea
        className="input"
        id={c.id}
        value={c.value}
        onChange={(e) => c.onChange(e.target.value)}
        onBlur={c.onBlur}
        aria-invalid={c.error ? true : undefined}
        aria-required={c.required}
        aria-describedby={describedBy(c.id, c)}
      />
    </Wrap>
  );
}

/** Calificación 1-5: cinco botones juntos (`radiogroup`); sin calificar, borde punteado. */
export function Rate({
  value,
  label,
  onChange,
  onBlur,
  invalid,
  describedBy: described,
}: {
  value: Rating;
  label: string;
  onChange: (value: Rating) => void;
  onBlur?: () => void;
  /** Hay un error de esta calificación (`aria-invalid`; el foco va a su primer botón). */
  invalid?: boolean;
  describedBy?: string | undefined;
}) {
  return (
    <div
      className={`rate${value === null ? ' unrated' : ''}`}
      role="radiogroup"
      aria-label={label}
      aria-invalid={invalid ? true : undefined}
      aria-describedby={described}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={n === value}
          aria-label={String(n)}
          onClick={() => onChange(n === value ? null : (n as Rating))}
          onBlur={onBlur}
        >
          {n}
        </button>
      ))}
    </div>
  );
}

/** Texto del aviso de guardado, igual en todas las secciones (un solo sitio para cambiarlo). */
export const SAVED_TEXT = 'Guardado exitosamente';

/** Aviso de guardado: píldora con glifo y texto, nunca solo color. */
export function SavedPill() {
  return <Pill tone="good">{SAVED_TEXT}</Pill>;
}

/**
 * Pie de cada vista de captura: estado del borrador, descartar y el botón «Guardar …». El aviso de guardado va
 * aquí, junto al botón que la persona acaba de pulsar (arriba del panel quedaba fuera de pantalla), y se queda
 * hasta que vuelva a editar o cambie de sección.
 */
export function SaveBar({
  label,
  changes,
  stamp,
  failure,
  busy,
  saved = false,
  unsaved = false,
  onDiscard,
  onSave,
  extra,
}: {
  label: string;
  changes: number;
  stamp: string | null;
  failure: string | null;
  busy: boolean;
  /** Se guardó y no hay cambios nuevos desde entonces. */
  saved?: boolean;
  /** Lo que se ve aún no existe en la base (la plantilla de la transferencia): guardar se permite sin cambios. */
  unsaved?: boolean;
  onDiscard: () => void;
  onSave: () => void;
  extra?: ReactNode;
}) {
  return (
    <div className="savebar">
      <span className="msg" role="status">
        {failure !== null ? (
          <span className="err">
            <StateIcon glyph="crit" />
            {failure}
          </span>
        ) : changes > 0 ? (
          <span className="draft">
            <StateIcon glyph="wait" />
            {stamp === null ? 'Borrador sin guardar' : `Borrador guardado ${stamp}`} · {changes}{' '}
            {changes === 1 ? 'cambio' : 'cambios'} sin guardar
          </span>
        ) : saved ? (
          <SavedPill />
        ) : (
          'Sin cambios.'
        )}
        {extra}
      </span>
      <button className="btn" type="button" disabled={changes === 0 || busy} onClick={onDiscard}>
        Descartar cambios
      </button>
      <button
        className="btn primary"
        type="button"
        disabled={(changes === 0 && !unsaved) || busy}
        onClick={onSave}
      >
        {label}
      </button>
    </div>
  );
}

/** Error bajo un control: ✕ y la regla en palabras (también dentro de una celda de tabla). */
export function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <span className="err" id={id}>
      <StateIcon glyph="crit" />
      {children}
    </span>
  );
}

/** Campo de calificación 1-5 con etiqueta y error, para los formularios (no para las listas de factores). */
export function RateField(c: {
  id: string;
  label: string;
  value: Rating;
  onChange: (value: Rating) => void;
  onBlur: () => void;
  error?: string | undefined;
}) {
  return (
    <div className="field">
      <span className="label">{c.label}</span>
      <Rate
        value={c.value}
        label={c.label}
        onChange={c.onChange}
        onBlur={c.onBlur}
        invalid={Boolean(c.error)}
        describedBy={c.error ? `e-${c.id}` : undefined}
      />
      {c.error ? <FieldError id={`e-${c.id}`}>{c.error}</FieldError> : null}
    </div>
  );
}
