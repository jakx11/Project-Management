import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Client, ProjectView, Section } from '../../../renderer/api';
import { Dialog } from '../../../renderer/ui/Dialog';
import { StateIcon } from '../../../renderer/ui/icons';
import { Pill } from '../../../renderer/ui/Pill';
import { SavedPill, RequiredNote } from '../../../renderer/ui/fields';
import { idError, type RowResult } from './row-forms';
import { issueKey, SAVE_FAILED, useFormErrors } from './section-kit';
import { countChanges, useDraft } from '../../../renderer/ui/useDraft';

// Listas con un editor por fila (hitos, RAID, pruebas, beneficios; boceto captura.html #raid-editar, #raid-borrador).
// La tabla muestra lo guardado; cada fila se edita en un diálogo y se guarda sola (la sección entera, con esa fila
// cambiada). Lo que se escribe en el editor es un borrador de la sección (CA-16): la clave `editing` dice qué fila
// era (`'3'`, `'new'`), y vacía quiere decir «no se está editando nada».

type ListSection = Extract<Section, 'milestones' | 'raid' | 'tests' | 'benefits'>;
type Fields = Record<string, string>;
type EditorValues<F extends Fields> = F & { editing: string };

export interface RowEditorConfig<Row, F extends Fields> {
  section: ListSection;
  rows: readonly Row[];
  /** Todos los campos vacíos: forma del borrador. */
  empty: F;
  /** Valores de una fila nueva (siguiente ID, estado por defecto). */
  blank: () => F;
  toForm: (row: Row) => F;
  toRow: (form: F) => RowResult<Row>;
  labels: Record<keyof F, string>;
  /** Cómo se nombra la fila en los avisos: su ID, o su nombre si no tiene. */
  idOf: (form: F) => string;
  /** Campo ID de la fila, si la sección lo exige obligatorio y único (hitos, RAID, pruebas). */
  idField?: keyof F & string;
  /** ID guardado de una fila, para compararlo con el de la que se edita. */
  rowId?: (row: Row) => string | null;
}

/** «A», «A y B», «A, B y C». */
const listEs = (items: readonly string[]): string =>
  items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} y ${items.at(-1) ?? ''}`;

export function useRowEditor<Row, F extends Fields>(
  client: Client,
  view: ProjectView,
  cfg: RowEditorConfig<Row, F>,
  onSaved: (view: ProjectView) => void,
) {
  const emptyValues = { ...cfg.empty, editing: '' } as EditorValues<F>;
  const draft = useDraft<EditorValues<F>>(client, view.id, cfg.section, emptyValues);
  const form = useFormErrors();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [savedTick, setSavedTick] = useState(0);
  const [blocked, setBlocked] = useState(false);

  const values = draft.values;
  const editing = values.editing;
  const fieldsOf = (v: EditorValues<F>): F => {
    const { editing: _editing, ...rest } = v;
    void _editing;
    return rest as unknown as F;
  };
  const fields = fieldsOf(values);
  const rowIndex = editing === '' || editing === 'new' ? -1 : Number(editing);
  const target = rowIndex >= 0 && rowIndex < cfg.rows.length ? rowIndex : -1;
  const original: F = target >= 0 ? cfg.toForm(cfg.rows[target] as Row) : cfg.blank();
  const changedKeys = (Object.keys(cfg.labels) as (keyof F & string)[]).filter(
    (k) => fields[k] !== original[k],
  );

  const dirty = countChanges(fields, original);
  // Hay un borrador de una fila y el editor está cerrado: se ofrece seguir o descartar.
  const pending = editing !== '' && !open && dirty > 0;

  const openRow = (which: number | 'new') => {
    const key = which === 'new' ? 'new' : String(which);
    // Un borrador sin resolver no se pisa en silencio: primero se sigue o se descarta.
    if (pending && editing !== key) {
      setBlocked(true);
      return;
    }
    setBlocked(false);
    setSaved(false);
    setFailure(null);
    form.clearAll();
    setOpen(true);
    if (editing === key) return; // sigue el borrador de esa fila
    draft.replace({
      ...(which === 'new' ? cfg.blank() : cfg.toForm(cfg.rows[which] as Row)),
      editing: key,
    } as EditorValues<F>);
  };

  const discard = async () => {
    await draft.discard();
    form.clearAll();
    setFailure(null);
    setBlocked(false);
    setOpen(false);
  };

  const close = () => {
    // Sin cambios no hay nada que conservar: no queda borrador ni aviso.
    if (dirty === 0) {
      void discard();
      return;
    }
    setOpen(false);
    void draft.flush();
  };

  const setField = (key: keyof F & string, value: string) => {
    form.clear(key);
    setFailure(null);
    draft.replace({ ...draft.values, [key]: value });
  };

  const save = async () => {
    if (busy) return;
    setFailure(null);
    const sent = draft.values;
    const converted = cfg.toRow(fieldsOf(sent));
    const at = target >= 0 ? target : cfg.rows.length;
    const errors: Record<string, string> = converted.ok ? {} : { ...converted.errors };
    if (cfg.idField !== undefined && cfg.rowId !== undefined) {
      const others = cfg.rows.filter((_, i) => i !== at).map(cfg.rowId);
      const problem = idError(sent[cfg.idField] ?? '', others);
      // Primero el ID: es el campo más arriba del editor, y el que lleva el foco.
      if (problem !== null) Object.assign(errors, { [cfg.idField]: problem });
    }
    if (!converted.ok || Object.keys(errors).length > 0) {
      form.fail(errors);
      return;
    }
    const next = [...cfg.rows];
    next[at] = converted.row;
    setBusy(true);
    try {
      const result = await client.projects.update(view.id, cfg.section, next);
      if (result.ok) {
        form.clearAll();
        draft.markSaved(emptyValues, sent);
        setOpen(false);
        setSaved(true);
        setSavedTick((t) => t + 1);
        onSaved(result.value);
      } else if (result.code === 'Validation' && result.issues !== undefined) {
        const mine: Record<string, string> = {};
        const others: string[] = [];
        for (const { field, message } of result.issues) {
          const key = issueKey(cfg.section, field);
          const [row, ...rest] = key.split('.');
          if (Number(row) === at && rest.length > 0) mine[rest.join('.')] ??= message;
          else others.push(message);
        }
        if (others.length > 0) setFailure(others.join(' '));
        form.fail(mine);
      } else setFailure(result.message);
    } catch {
      setFailure(SAVE_FAILED);
    } finally {
      setBusy(false);
    }
  };

  // Tras guardar, el diálogo se desmonta: si el foco no tiene dónde volver, va a la lista.
  useEffect(() => {
    if (savedTick === 0) return;
    if (document.activeElement !== null && document.activeElement !== document.body) return;
    document.querySelector<HTMLElement>('table.data button.rowlink, .empty button')?.focus();
  }, [savedTick]);

  return {
    fields,
    editing,
    isNew: target < 0,
    /** Posición de la fila en la lista al guardarla (al final si es nueva). */
    at: target >= 0 ? target : cfg.rows.length,
    open,
    openRow,
    resume: () => setOpen(true),
    close,
    setField,
    blur: () => void draft.flush(),
    save,
    discard,
    busy,
    failure,
    errors: form.errors,
    scope: form.scope,
    saved,
    /** Hay un borrador de una fila y el editor está cerrado: se ofrece seguir o descartar. */
    pending,
    blocked,
    restored: draft.restored,
    pendingName: target >= 0 ? cfg.idOf(fields) : null,
    changedLabels: changedKeys.map((k) => cfg.labels[k]),
    dirty,
    stamp: draft.stamp,
    draftFailure: draft.failure,
  };
}

export type RowEditor<F extends Fields> = ReturnType<typeof useRowEditor<unknown, F>>;

/** Aviso sobre la lista: había una fila a medio editar (la app se cerró, o se cerró el editor sin guardar). */
export function DraftNotice<F extends Fields>({ editor }: { editor: RowEditor<F> }) {
  if (!editor.pending) return null;
  const what =
    editor.pendingName === null ? 'una fila nueva' : <span className="mono">{editor.pendingName}</span>;
  return (
    <div className="notice" style={{ marginBottom: 16 }}>
      <Pill tone="neutral">Borrador</Pill>
      <p role={editor.blocked ? 'status' : undefined}>
        {editor.blocked ? 'Primero siga editando o descarte este borrador. ' : null}
        {editor.restored ? 'La app se cerró mientras editaba ' : 'Dejó sin guardar '}
        {what}. Lo que escribió quedó guardado como borrador
        {editor.changedLabels.length > 0 ? `: ${listEs(editor.changedLabels)}.` : '.'}
      </p>
      <div className="act">
        <button className="btn" type="button" onClick={editor.resume}>
          Seguir editando
        </button>
        <button className="btn ghost" type="button" onClick={() => void editor.discard()}>
          Descartar
        </button>
      </div>
    </div>
  );
}

/**
 * Aviso de guardado de la fila, sobre la lista. Se queda hasta que la persona abre otra fila, y se trae a la
 * vista (la lista puede ser larga y estar desplazada).
 */
export function SavedNotice({ show, text }: { show: boolean; text: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (show) box.current?.scrollIntoView?.({ block: 'nearest' });
  }, [show]);
  if (!show) return null;
  return (
    <div className="notice" style={{ marginBottom: 16 }} role="status" ref={box}>
      <SavedPill />
      <p>{text}</p>
    </div>
  );
}

export function EditorDialog<F extends Fields>({
  editor,
  title,
  sub,
  saveLabel,
  children,
}: {
  editor: RowEditor<F>;
  title: ReactNode;
  sub?: string | null;
  saveLabel: string;
  children: ReactNode;
}) {
  const count = Object.keys(editor.errors).length;
  const failure = editor.failure ?? editor.draftFailure;
  // Si el guardado falla sin un campo que señalar, el foco va al aviso y no se pierde en el cuerpo.
  useEffect(() => {
    if (failure === null || count > 0) return;
    const box = [...document.querySelectorAll('[data-capture]')].find(
      (el) => el.getAttribute('data-capture') === editor.scope,
    );
    box?.querySelector<HTMLElement>('[data-failure]')?.focus();
  }, [failure, count, editor.scope]);
  return (
    <Dialog
      wide
      title={title}
      onClose={editor.close}
      foot={
        <>
          <span className="draft" style={{ marginRight: 'auto' }}>
            {editor.dirty > 0 ? (
              <>
                <StateIcon glyph="wait" />
                {editor.stamp === null ? 'Borrador sin guardar' : `Borrador guardado ${editor.stamp}`} ·{' '}
                {editor.dirty} {editor.dirty === 1 ? 'cambio' : 'cambios'} sin guardar
              </>
            ) : null}
          </span>
          <button className="btn" type="button" onClick={editor.close}>
            Cerrar
          </button>
          <button
            className="btn primary"
            type="button"
            disabled={editor.busy}
            onClick={() => void editor.save()}
          >
            {saveLabel}
          </button>
        </>
      }
    >
      {sub ? <p className="sub">{sub}</p> : null}
      <div data-capture={editor.scope}>
        {count > 0 ? (
          <div className="notice" style={{ marginBottom: 16 }} role="alert">
            <Pill tone="crit">{count === 1 ? '1 dato no válido' : `${String(count)} datos no válidos`}</Pill>
            <p>No se guardó nada. Corrija los campos marcados.</p>
          </div>
        ) : null}
        {failure !== null ? (
          <div className="notice" style={{ marginBottom: 16 }} role="alert" tabIndex={-1} data-failure>
            <Pill tone="crit">No se guardó</Pill>
            <p>{failure}</p>
          </div>
        ) : null}
        <fieldset disabled={editor.busy} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
          <RequiredNote />
          {children}
        </fieldset>
      </div>
    </Dialog>
  );
}
