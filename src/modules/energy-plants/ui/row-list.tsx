import { Fragment, useState, type ReactNode } from 'react';
import { SelectField, TextAreaField, TextField } from '../../../renderer/ui/fields';
import { filterName } from '../../../renderer/ui/input-filters';
import { AddRowButton, RowActions } from '../../../renderer/ui/row-kit';
import { Tip } from '../../../renderer/ui/Tip';
import type { PlantData } from '../domain/types';
import type { LevEditor } from './plant-state';
import { orNull } from './text';

// Las listas del Levantamiento (CA-10 a CA-13): tabla de encabezado fijo, «Agregar» arriba y abajo, papelera por
// fila y, en las listas anchas, un lápiz que abre los demás campos bajo la fila. Todo se escribe en el documento.

export type ListKey =
  'requirements' | 'equipment' | 'people' | 'tickets' | 'assumptions' | 'approvals' | 'changes';
export type Row<K extends ListKey> = PlantData[K][number];

export type Options = readonly (string | { value: string; label: string })[];

interface TextOptions {
  /** `name`: nombre de persona. `integer`: solo dígitos; el dato es un número. */
  kind?: 'name' | 'integer' | 'date' | 'area';
  wide?: boolean;
}

/** Controles de una fila. `cell*` van en la tabla (con nombre propio); `text` y `select`, en los datos abiertos. */
export function rowFields<K extends ListKey>(
  editor: LevEditor,
  list: K,
  index: number,
  row: Row<K>,
  what: string,
) {
  const set = (patch: Partial<Row<K>>) =>
    editor.edit((d) => ({
      ...d,
      [list]: (d[list] as Row<K>[]).map((r, i) => (i === index ? { ...r, ...patch } : r)),
    }));
  const raw = (key: keyof Row<K> & string): string => {
    const value: unknown = row[key];
    return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
  };
  const errorOf = (key: string) => editor.errors[`${list}[${String(index)}].${key}`];
  const write = (key: keyof Row<K> & string, value: string, kind: TextOptions['kind']) => {
    let next: string | number | null;
    if (kind === 'integer') {
      const digits = value.replace(/\D/g, '').slice(0, 9);
      next = digits === '' ? null : Number(digits);
    } else next = orNull(kind === 'name' ? filterName(value) : value);
    set({ [key]: next } as Partial<Row<K>>);
  };
  const id = (key: string) => `pl-${list}-${String(index)}-${key}`;
  const withCurrent = (options: Options, value: string): Options =>
    value === '' || options.some((o) => (typeof o === 'string' ? o : o.value) === value)
      ? options
      : [...options, value];

  return {
    set,
    cellText(key: keyof Row<K> & string, label: string, kind?: TextOptions['kind']) {
      return (
        <input
          className="input"
          type={kind === 'date' ? 'date' : 'text'}
          inputMode={kind === 'integer' ? 'numeric' : undefined}
          aria-label={`${label} de ${what}`}
          aria-invalid={errorOf(key) === undefined ? undefined : true}
          value={raw(key)}
          onChange={(e) => write(key, e.target.value, kind)}
          onBlur={editor.flush}
          autoComplete="off"
        />
      );
    },
    cellSelect(key: keyof Row<K> & string, label: string, options: Options) {
      return (
        <select
          className="input"
          aria-label={label}
          aria-invalid={errorOf(key) === undefined ? undefined : true}
          value={raw(key)}
          onChange={(e) => set({ [key]: e.target.value } as Partial<Row<K>>)}
          onBlur={editor.flush}
        >
          {withCurrent(options, raw(key)).map((o) => {
            const { value, label: text } = typeof o === 'string' ? { value: o, label: o } : o;
            return (
              <option key={value} value={value}>
                {text}
              </option>
            );
          })}
        </select>
      );
    },
    text(key: keyof Row<K> & string, label: string, tip: string, options: TextOptions = {}) {
      const common = {
        id: id(key),
        label,
        tip,
        value: raw(key),
        onChange: (value: string) => write(key, value, options.kind),
        onBlur: editor.flush,
        error: errorOf(key),
        wide: options.wide === true,
      };
      return options.kind === 'area' ? (
        <TextAreaField {...common} />
      ) : (
        <TextField {...common} type={options.kind === 'date' ? 'date' : 'text'} />
      );
    },
    select(key: keyof Row<K> & string, label: string, tip: string, options: Options, empty = 'Sin definir') {
      return (
        <SelectField
          id={id(key)}
          label={label}
          tip={tip}
          options={withCurrent(options, raw(key))}
          empty={empty}
          value={raw(key)}
          onChange={(value) => set({ [key]: orNull(value) } as Partial<Row<K>>)}
          onBlur={editor.flush}
          error={errorOf(key)}
        />
      );
    },
  };
}

export type RowFields<K extends ListKey> = ReturnType<typeof rowFields<K>>;

export interface Column<K extends ListKey> {
  head: string;
  tip?: string;
  cell: (row: Row<K>, fields: RowFields<K>, what: string) => ReactNode;
}

export function RowList<K extends ListKey>({
  editor,
  list,
  label,
  noun,
  nouns,
  max,
  empty = `Todavía no hay ${nouns}.`,
  nameOf,
  blank,
  columns,
  details,
  visible,
  onAdd,
}: {
  editor: LevEditor;
  list: K;
  /** Nombre de la tabla. */
  label: string;
  noun: string;
  nouns: string;
  max: number;
  /** Texto de la lista vacía, si `Todavía no hay <nouns>` no sirve. */
  empty?: string;
  nameOf: (row: Row<K>) => string | null;
  blank: (rows: Row<K>[]) => Row<K>;
  columns: Column<K>[];
  /** Los demás campos de la fila: con ellos hay lápiz. */
  details?: (row: Row<K>, fields: RowFields<K>, what: string) => ReactNode;
  /** Filtro; una fila abierta se ve siempre. */
  visible?: (row: Row<K>) => boolean;
  onAdd?: () => void;
}) {
  const rows = editor.doc[list] as Row<K>[];
  const [open, setOpen] = useState<ReadonlySet<number>>(new Set());
  // Una fila con un dato rechazado se abre para que se vea qué corregir.
  const rejected = details
    ? Object.keys(editor.errors).flatMap((key) => {
        const match = new RegExp(`^${list}\\[(\\d+)\\]`).exec(key);
        const i = Number(match?.[1]);
        return match === null || open.has(i) ? [] : [i];
      })
    : [];
  if (rejected.length > 0) setOpen(new Set([...open, ...rejected]));

  const full = rows.length >= max;
  const fullId = `full-${list}`;
  const write = (next: Row<K>[]) => editor.edit((d) => ({ ...d, [list]: next }));
  const add = () => {
    onAdd?.();
    if (details) setOpen(new Set([...open, rows.length]));
    write([...rows, blank(rows)]);
  };
  const remove = (index: number) => {
    setOpen(new Set([...open].filter((i) => i !== index).map((i) => (i > index ? i - 1 : i))));
    write(rows.filter((_, i) => i !== index));
    editor.flush();
  };
  const toggle = (index: number) => {
    const next = new Set(open);
    if (!next.delete(index)) next.add(index);
    setOpen(next);
  };
  const addButton = (
    <AddRowButton
      label={`Agregar ${noun}`}
      onClick={add}
      ariaDisabled={full}
      {...(full ? { describedBy: fullId } : {})}
    />
  );
  const shown = rows
    .map((row, index) => ({ row, index }))
    .filter(({ row, index }) => open.has(index) || (visible?.(row) ?? true));

  return (
    <>
      <div className="plant-row plant-list-bar">
        {addButton}
        {full ? (
          <span id={fullId} className="muted">
            Llegaste al máximo de {max} {nouns}.
          </span>
        ) : null}
      </div>
      {shown.length === 0 ? (
        <p className="muted">{rows.length === 0 ? empty : `Ningún ${noun} coincide con el filtro.`}</p>
      ) : (
        <div className="tablewrap">
          <table className="data plant-table" aria-label={label}>
            <thead>
              <tr>
                {columns.map((c) => (
                  <th key={c.head} scope="col">
                    {c.head}
                    {c.tip === undefined ? null : <Tip label={`Qué va en: ${c.head}`} text={c.tip} />}
                  </th>
                ))}
                <th scope="col">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {shown.map(({ row, index }) => {
                const what = nameOf(row) ?? `fila ${String(index + 1)}`;
                const fields = rowFields(editor, list, index, row, what);
                return (
                  <Fragment key={index}>
                    <tr>
                      {columns.map((c) => (
                        <td key={c.head}>{c.cell(row, fields, what)}</td>
                      ))}
                      <td>
                        <RowActions
                          what={what}
                          {...(details ? { onEdit: () => toggle(index) } : {})}
                          onRemove={() => remove(index)}
                        />
                      </td>
                    </tr>
                    {details && open.has(index) ? (
                      <tr className="plant-detail">
                        <td colSpan={columns.length + 1}>
                          <div className="form" role="group" aria-label={`Datos de ${what}`}>
                            {details(row, fields, what)}
                          </div>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <div className="add-row-foot">{addButton}</div>
    </>
  );
}

/** Primer `PREFIJO-n` sin usar. */
export function nextId(prefix: string, ids: readonly (string | null)[], width = 2): string {
  const used = new Set(ids);
  for (let n = 1; ; n++) {
    const id = `${prefix}-${String(n).padStart(width, '0')}`;
    if (!used.has(id)) return id;
  }
}
