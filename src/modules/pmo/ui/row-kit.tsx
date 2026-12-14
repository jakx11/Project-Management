import { PencilIcon, TrashIcon } from '../../../renderer/ui/icons';

// Piezas de las listas con filas agregables (CA-15, CA-16): el botón «+ Agregar …» (arriba y debajo de la última
// fila) y los íconos de lápiz y papelera de cada fila.

/** Botón «+ Agregar …»; el «+» es decorativo y el nombre accesible es solo el texto. */
export function AddRowButton({
  label,
  onClick,
  disabled,
  ariaDisabled,
  describedBy,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  /** Sigue enfocable pero no actúa (con `describedBy` que explica por qué). */
  ariaDisabled?: boolean;
  describedBy?: string;
}) {
  return (
    <button
      className="btn small add-row"
      type="button"
      disabled={disabled}
      aria-disabled={ariaDisabled === true ? true : undefined}
      aria-describedby={describedBy}
      onClick={() => {
        if (ariaDisabled !== true) onClick();
      }}
    >
      <span aria-hidden="true">+</span> {label}
    </button>
  );
}

/** Lápiz (editar) y, si la fila se puede borrar, papelera; `what` completa el nombre: «Editar <what>». */
export function RowActions({
  what,
  onEdit,
  onRemove,
  disabled,
}: {
  what: string;
  /** Sin él no hay lápiz (filas que ya se editan en su sitio). */
  onEdit?: () => void;
  onRemove?: () => void;
  disabled?: boolean;
}) {
  return (
    <span className="row-actions">
      {onEdit === undefined ? null : (
        <button
          className="btn small icon edit"
          type="button"
          disabled={disabled}
          aria-label={`Editar ${what}`}
          title={`Editar ${what}`}
          onClick={onEdit}
        >
          <PencilIcon />
        </button>
      )}
      {onRemove === undefined ? null : (
        <button
          className="btn small icon danger"
          type="button"
          disabled={disabled}
          aria-label={`Eliminar ${what}`}
          title={`Eliminar ${what}`}
          onClick={onRemove}
        >
          <TrashIcon />
        </button>
      )}
    </span>
  );
}
