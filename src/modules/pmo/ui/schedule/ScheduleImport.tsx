import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Client, Result } from '../../../../renderer/api';
import { Dialog } from '../../../../renderer/ui/Dialog';
import { StateIcon, type Glyph } from '../../../../renderer/ui/icons';
import { Pill } from '../../../../renderer/ui/Pill';
import { diffText, UI_TEXTS } from '../../import/reasons';
import type { UndoResult } from '../../import/service';
import {
  confirmFirstTaskWithReference,
  confirmProjectIdMismatch,
  SCHEDULE_GROUP_LABELS,
  SCHEDULE_NOTHING_TO_IMPORT,
  skipLine,
} from '../../schedule-import/reasons';
import type { ScheduleImportPreview, ScheduleImportResult } from '../../schedule-import/types';
import { UndoDialog, UndoErrorNotice, UndoneList, type UndoInfo } from '../import/import-result';
import { looksTechnical } from '../portfolio/DataTabModel';
import '../import/import.css';

// «Importar cronograma desde Excel» (T354; boceto pmo-cronograma 31–39, G1 §8.4). El botón abre el cuadro nativo
// directo (D-B7); la vista previa es una pantalla propia (D-B8) con los cinco grupos abiertos (D-B9). Mostrar nunca
// aplica (CR-32): solo `Importar cronograma` llama a `apply`, tras las confirmaciones que pida la vista previa.
// El renderer solo recibe el DTO de texto (`ScheduleImportPreview`); aquí todo entra como texto, nunca como marcado.

export const IMPORT_FAILED = 'No se pudo importar el cronograma. Vuelve a intentarlo.';
export const OPEN_FAILED = 'No se pudo leer el libro. Vuelve a intentarlo.';
const UNDO_FAILED = 'No se pudo deshacer la importación. Vuelve a intentarlo.';
const RELOAD_FAILED =
  'Se importó, pero no se pudo actualizar la pantalla. Cambia de pestaña y vuelve para verlo.';

const safe = (message: string, generic: string): string => {
  const text = message.trim();
  return text === '' || looksTechnical(text) ? generic : text;
};

/** Con estos códigos la vista previa ya no sirve: hay que elegir el archivo otra vez. */
const STALE_CODES = new Set(['PreviewExpired', 'PreviewStale']);

interface Failure {
  code: string;
  message: string;
  /** Qué falló: la lectura del libro, el aplicar o releer el proyecto. */
  stage?: 'inspect' | 'apply' | 'reload';
}

type Phase =
  | { kind: 'idle' }
  | { kind: 'reading' }
  | { kind: 'preview'; preview: ScheduleImportPreview }
  | { kind: 'result'; preview: ScheduleImportPreview; result: ScheduleImportResult }
  | { kind: 'undone'; undo: UndoResult };

const total = (list: readonly unknown[], more: number): number => list.length + more;

async function call<T>(run: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    return await run();
  } catch {
    return { ok: false, code: 'Unexpected', message: '' };
  }
}

export interface ScheduleImportApi {
  reading: boolean;
  /** Elegir el libro y leerlo (abre el cuadro nativo). */
  start: () => void;
  /** Lo que va en la pestaña mientras no hay pantalla de importación: errores y la oferta de deshacer. */
  banner: ReactNode;
  /** La pantalla de la importación (vista previa, resultado o deshecho); `null` si no hay. */
  screen: ReactNode;
}

/**
 * Estado de la importación del cronograma. `reload` relee el proyecto tras aplicar o deshacer (devuelve si pudo);
 * `savedTick` cambia con cada guardado de la pestaña: otra edición invalida el deshacer, así que se vuelve a preguntar.
 */
export function useScheduleImport({
  client,
  projectId,
  projectName,
  reload,
  savedTick,
}: {
  client: Client;
  projectId: string;
  projectName: string;
  reload: () => Promise<boolean>;
  savedTick: number;
}): ScheduleImportApi {
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [failure, setFailure] = useState<Failure | null>(null);
  const [applying, setApplying] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [offered, setOffered] = useState(false);
  const [undoConfirming, setUndoConfirming] = useState(false);
  const [undoing, setUndoing] = useState(false);
  const [undoError, setUndoError] = useState<Failure | null>(null);
  const [stale, setStale] = useState(false);
  const busy = useRef(false);
  const undoBusy = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const alive = useRef(true);
  const phaseRef = useRef(phase);
  useEffect(() => {
    phaseRef.current = phase;
  });
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  // CR-34: se ofrece «Deshacer importación» solo si el registro es de una importación de cronograma de este proyecto.
  const refreshOffer = useCallback(async () => {
    const result = await call(() => client.import.status());
    if (!alive.current) return;
    const undo = result.ok ? result.value.undo : null;
    setOffered(undo !== null && undo.source === 'cronograma' && undo.completed.includes(projectId));
  }, [client, projectId]);
  useEffect(() => {
    void refreshOffer();
  }, [refreshOffer, savedTick]);

  useEffect(() => {
    if (phase.kind === 'preview' || phase.kind === 'result' || phase.kind === 'undone')
      heading.current?.focus();
  }, [phase.kind]);

  const start = useCallback(() => {
    if (busy.current) return;
    busy.current = true;
    const before = phaseRef.current;
    setFailure(null);
    setUndoError(null);
    setStale(false);
    setPhase({ kind: 'reading' });
    void call(() => client.scheduleImport.inspect({ projectId })).then((result) => {
      busy.current = false;
      if (!alive.current) return;
      if (!result.ok) {
        setFailure({ code: result.code, message: safe(result.message, OPEN_FAILED), stage: 'inspect' });
        // Con una vista previa abierta, un fallo al elegir otro libro la conserva.
        setPhase(before.kind === 'preview' ? before : { kind: 'idle' });
        return;
      }
      if ('canceled' in result.value) {
        setPhase(before.kind === 'preview' ? before : { kind: 'idle' });
        return;
      }
      setPhase({ kind: 'preview', preview: result.value });
    });
  }, [client, projectId]);

  const close = () => {
    setPhase({ kind: 'idle' });
    setFailure(null);
    setUndoError(null);
    setStale(false);
    setConfirming(false);
    // La pantalla se desmonta: el foco vuelve al botón que la abrió.
    setTimeout(() => document.getElementById('sched-import-btn')?.focus(), 0);
  };

  const apply = async (preview: ScheduleImportPreview) => {
    if (busy.current) return;
    busy.current = true;
    setConfirming(false);
    setApplying(true);
    setFailure(null);
    const result = await call(() => client.scheduleImport.apply({ token: preview.token, confirmed: true }));
    busy.current = false;
    if (!alive.current) return;
    setApplying(false);
    if (!result.ok) {
      setFailure({ code: result.code, message: safe(result.message, IMPORT_FAILED), stage: 'apply' });
      setStale(STALE_CODES.has(result.code));
      return;
    }
    setPhase({ kind: 'result', preview, result: result.value });
    const reloaded = await reload();
    if (alive.current && !reloaded) setFailure({ code: 'Reload', message: RELOAD_FAILED, stage: 'reload' });
    void refreshOffer();
  };

  const undo = async () => {
    if (undoBusy.current) return;
    undoBusy.current = true;
    setUndoing(true);
    const result = await call(() => client.import.undo());
    undoBusy.current = false;
    if (!alive.current) return;
    setUndoing(false);
    setUndoConfirming(false);
    if (result.ok) {
      setOffered(false);
      setUndoError(null);
      setFailure(null);
      setPhase({ kind: 'undone', undo: result.value });
      const reloaded = await reload();
      if (alive.current && !reloaded) setFailure({ code: 'Reload', message: RELOAD_FAILED, stage: 'reload' });
      return;
    }
    setUndoError({ code: result.code, message: safe(result.message, UNDO_FAILED) });
    if (result.code === 'UndoStale' || result.code === 'NothingToUndo') setOffered(false);
  };

  const undoInfo: UndoInfo = { created: [], completed: [projectId], source: 'cronograma' };
  const undoDialog =
    undoConfirming && offered ? (
      <UndoDialog
        info={undoInfo}
        busy={undoing}
        onCancel={() => setUndoConfirming(false)}
        onConfirm={() => void undo()}
      />
    ) : null;
  const undoNotice =
    undoError === null ? null : (
      <UndoErrorNotice error={undoError} canRetry={offered} onRetry={() => setUndoConfirming(true)} />
    );
  const failureNotice =
    failure === null ? null : (
      <div className="notice section-gap crit-edge imp-focus" role="alert">
        <Pill tone={failure.stage === 'reload' ? 'warn' : 'crit'}>
          {failure.stage === 'inspect'
            ? UI_TEXTS.cannotRead
            : failure.stage === 'reload'
              ? 'Pantalla sin actualizar'
              : UI_TEXTS.notImportedPill}
        </Pill>
        <p>{failure.message}</p>
      </div>
    );

  let screen: ReactNode = null;
  if (phase.kind === 'preview') {
    screen = (
      <PreviewScreen
        preview={phase.preview}
        projectId={projectId}
        projectName={projectName}
        headingRef={heading}
        applying={applying}
        confirming={confirming}
        stale={stale}
        failure={failureNotice}
        onChooseOther={start}
        onCancel={close}
        onApply={() => {
          if (phase.preview.confirmations.length > 0) setConfirming(true);
          else void apply(phase.preview);
        }}
        onConfirm={() => void apply(phase.preview)}
        onDismissConfirm={() => setConfirming(false)}
      />
    );
  } else if (phase.kind === 'result') {
    screen = (
      <ResultScreen
        preview={phase.preview}
        result={phase.result}
        headingRef={heading}
        offered={offered}
        notice={
          <>
            {failureNotice}
            {undoNotice}
          </>
        }
        onUndo={() => setUndoConfirming(true)}
        onDone={close}
      >
        {undoDialog}
      </ResultScreen>
    );
  } else if (phase.kind === 'undone') {
    screen = (
      <section className="panel section-gap" aria-labelledby="h-res">
        <div className="panel-h">
          <h2 id="h-res" className="res-h" tabIndex={-1} ref={heading}>
            {UI_TEXTS.undone}
          </h2>
        </div>
        {failureNotice}
        <UndoneList undo={phase.undo} />
        <div className="savebar">
          <button className="btn primary" type="button" onClick={close}>
            Ir al cronograma
          </button>
        </div>
      </section>
    );
  }

  const banner =
    phase.kind === 'idle' || phase.kind === 'reading' ? (
      <>
        {failureNotice}
        {undoNotice}
        {offered ? (
          <div className="notice noprint" style={{ marginBottom: 16 }}>
            <Pill tone="neutral">{UI_TEXTS.canUndo}</Pill>
            <p>{UI_TEXTS.undoOffer([], [projectId])}</p>
            <div className="act">
              <button className="btn" type="button" onClick={() => setUndoConfirming(true)}>
                {UI_TEXTS.undoImport}
              </button>
            </div>
          </div>
        ) : null}
        {undoDialog}
      </>
    ) : null;

  return { reading: phase.kind === 'reading', start, banner, screen };
}

export function ImportButton({ reading, onStart }: { reading: boolean; onStart: () => void }) {
  return (
    <button
      id="sched-import-btn"
      className="btn"
      type="button"
      aria-disabled={reading ? true : undefined}
      onClick={() => {
        if (!reading) onStart();
      }}
    >
      {reading ? UI_TEXTS.loading : 'Importar cronograma desde Excel'}
    </button>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Vista previa (32), confirmaciones (33, 34) y «Importando…» (35)
// ---------------------------------------------------------------------------------------------------------------

type GroupKey = 'adds' | 'fills' | 'differs' | 'skipped' | 'notices';
const GROUP_UI: Record<GroupKey, [string, Glyph]> = {
  adds: ['add', 'plus'],
  fills: ['fill', 'fill'],
  differs: ['diff', 'neq'],
  skipped: ['note', 'crit'],
  notices: ['note', 'warn'],
};

function GroupBox({
  kind,
  count,
  more,
  hint,
  children,
}: {
  kind: GroupKey;
  count: number;
  more: number;
  hint?: string;
  children: ReactNode;
}) {
  if (count === 0) return null;
  const [cls, glyph] = GROUP_UI[kind];
  return (
    <details className="imp-g" open>
      <summary>
        <span className={`gi ${cls}`}>
          <StateIcon glyph={glyph} size={12} />
        </span>
        <span>{SCHEDULE_GROUP_LABELS[kind]}</span> <span className="n">{count}</span>
        {hint === undefined ? null : <span className="hint">{hint}</span>}
        <svg className="chev" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
          <path
            d="M3.5 5.5 7 9l3.5-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </summary>
      <div className="gbody">
        {children}
        {more > 0 ? <div className="imp-more">{UI_TEXTS.more(more)}</div> : null}
      </div>
    </details>
  );
}

const Lines = ({ children }: { children: ReactNode }) => <ul className="imp-lines">{children}</ul>;

function ConfirmDialog({
  preview,
  projectId,
  projectName,
  busy,
  onConfirm,
  onCancel,
}: {
  preview: ScheduleImportPreview;
  projectId: string;
  projectName: string;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const mismatch = preview.confirmations.includes('projectIdMismatch');
  const first = preview.confirmations.includes('firstTaskWithReference');
  const mismatchTexts = confirmProjectIdMismatch(preview.bookProjectId ?? '', projectId, projectName);
  const firstTexts = confirmFirstTaskWithReference();
  // Con las dos a la vez se confirma de una vez; el botón nombra el proyecto (la confirmación del ID manda).
  const main = mismatch ? mismatchTexts : firstTexts;
  return (
    <Dialog
      title={mismatch ? `¿Importar en ${projectId}?` : '¿Importar el cronograma?'}
      onClose={onCancel}
      describedBy="sched-imp-confirm"
      foot={
        <>
          <button className="btn" type="button" onClick={onCancel}>
            {main.cancel}
          </button>
          <button className="btn primary" type="button" disabled={busy} onClick={onConfirm}>
            {main.confirm}
          </button>
        </>
      }
    >
      <div id="sched-imp-confirm">
        {mismatch ? <p className="sub">{mismatchTexts.text}</p> : null}
        {first ? <p className="sub">{firstTexts.text}</p> : null}
      </div>
    </Dialog>
  );
}

function PreviewScreen({
  preview,
  projectId,
  projectName,
  headingRef,
  applying,
  confirming,
  stale,
  failure,
  onChooseOther,
  onCancel,
  onApply,
  onConfirm,
  onDismissConfirm,
}: {
  preview: ScheduleImportPreview;
  projectId: string;
  projectName: string;
  headingRef: React.Ref<HTMLHeadingElement>;
  applying: boolean;
  confirming: boolean;
  stale: boolean;
  failure: ReactNode;
  onChooseOther: () => void;
  onCancel: () => void;
  onApply: () => void;
  onConfirm: () => void;
  onDismissConfirm: () => void;
}) {
  const t = preview.truncated;
  const adds = total(preview.adds, t.adds);
  const fills = total(preview.fills, t.fills);
  const differs = total(preview.differs, t.differs);
  const skipped = total(preview.skipped, t.skipped);
  return (
    <div className="schedule-import">
      <div className="titlerow">
        <p className="sub">{UI_TEXTS.previewNote}</p>
        <div className="actions">
          <button className="btn" type="button" onClick={onChooseOther} disabled={applying}>
            {UI_TEXTS.chooseOtherFile}
          </button>
        </div>
      </div>
      {failure}
      <section className="panel section-gap detail" aria-labelledby="h-prev">
        <div className="detail-h">
          <h2 id="h-prev" className="res-h" tabIndex={-1} ref={headingRef}>
            Vista previa del cronograma
          </h2>
          <span className="muted">
            {projectId} · {projectName} · Archivo: <b className="imp-file">{preview.file}</b>
          </span>
        </div>
        {preview.nothingToImport ? (
          <div className="empty" role="status">
            <p>
              <Pill tone="neutral" icon="wait">
                Sin cambios
              </Pill>{' '}
              {SCHEDULE_NOTHING_TO_IMPORT}
            </p>
          </div>
        ) : null}
        <GroupBox kind="adds" count={adds} more={t.adds}>
          <Lines>
            {preview.adds.map((l, i) => (
              <li className="imp-line" key={`${String(i)}-${l.label}`}>
                <span className="k">{l.label}</span>
              </li>
            ))}
          </Lines>
        </GroupBox>
        <GroupBox kind="fills" count={fills} more={t.fills}>
          <Lines>
            {preview.fills.map((l, i) => (
              <li className="imp-line" key={`${String(i)}-${l.label}`}>
                <span className="k">{l.label}</span>
              </li>
            ))}
          </Lines>
        </GroupBox>
        <GroupBox kind="differs" count={differs} more={t.differs}>
          <p className="imp-intro">{UI_TEXTS.differsIntro}</p>
          <Lines>
            {preview.differs.map((l, i) => (
              <li className="imp-line" key={`${String(i)}-${l.label}`}>
                <span className="k">{l.label}</span>
                <span className="v">{diffText(l.app, l.book)}</span>
              </li>
            ))}
          </Lines>
        </GroupBox>
        <GroupBox
          kind="skipped"
          count={skipped}
          more={t.skipped}
          hint="Corrige estas filas en el Excel si las necesitas."
        >
          <ul className="imp-notes">
            {preview.skipped.map((l, i) => (
              <li key={`${String(i)}-${l.label}`}>
                <StateIcon glyph="crit" />
                <span>{skipLine(l.label, l.reason)}</span>
              </li>
            ))}
          </ul>
        </GroupBox>
        <GroupBox kind="notices" count={total(preview.notices, t.notices)} more={t.notices}>
          <ul className="imp-notes">
            {preview.notices.map((text, i) => (
              <li key={`${String(i)}-${text}`}>
                <StateIcon glyph="warn" />
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </GroupBox>
      </section>
      <div className="imp-bar" role="region" aria-label={UI_TEXTS.summaryRegion}>
        <p className="msg" aria-live="polite">
          {applying ? (
            <b>{UI_TEXTS.importing}</b>
          ) : preview.nothingToImport ? null : (
            <>
              <Pill tone="good" icon="plus">
                {UI_TEXTS.willAdd(adds)}
              </Pill>
              <Pill tone="acc" icon="fill">
                {UI_TEXTS.willFill(fills)}
              </Pill>
              {differs > 0 ? <span>{UI_TEXTS.differsNotApplied(differs)}</span> : null}
              {skipped > 0 ? <span>{UI_TEXTS.notImported(skipped)}</span> : null}
            </>
          )}
        </p>
        <button className="btn" type="button" disabled={applying} onClick={onCancel}>
          {UI_TEXTS.cancel}
        </button>
        {preview.nothingToImport ? null : (
          <button
            className="btn primary"
            type="button"
            disabled={applying || stale}
            aria-busy={applying || undefined}
            onClick={onApply}
          >
            {applying ? UI_TEXTS.importing : 'Importar cronograma'}
          </button>
        )}
      </div>
      {confirming ? (
        <ConfirmDialog
          preview={preview}
          projectId={projectId}
          projectName={projectName}
          busy={applying}
          onConfirm={onConfirm}
          onCancel={onDismissConfirm}
        />
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Resultado (36) y «Deshacer importación» (38)
// ---------------------------------------------------------------------------------------------------------------

const plural = (n: number, one: string, many: string): string => `${String(n)} ${n === 1 ? one : many}`;

function ResultScreen({
  preview,
  result,
  headingRef,
  offered,
  notice,
  onUndo,
  onDone,
  children,
}: {
  preview: ScheduleImportPreview;
  result: ScheduleImportResult;
  headingRef: React.Ref<HTMLHeadingElement>;
  offered: boolean;
  notice: ReactNode;
  onUndo: () => void;
  onDone: () => void;
  children: ReactNode;
}) {
  return (
    <section className="panel section-gap" aria-labelledby="h-res">
      <div className="panel-h">
        <h2 id="h-res" className="res-h" tabIndex={-1} ref={headingRef}>
          {result.applied ? UI_TEXTS.applied : UI_TEXTS.nothingImported}
        </h2>
        <span className="meta">
          <span className="imp-file">{preview.file}</span>
        </span>
      </div>
      {notice}
      <ul className="imp-lines">
        <li className="imp-line">
          <span className="k">{plural(result.tasksAdded, 'tarea agregada', 'tareas agregadas')}</span>
        </li>
        <li className="imp-line">
          <span className="k">
            {plural(result.keyDatesAdded, 'fecha clave agregada', 'fechas clave agregadas')}
          </span>
        </li>
        <li className="imp-line">
          <span className="k">{plural(result.filled, 'campo llenado', 'campos llenados')}</span>
        </li>
      </ul>
      <p>
        {result.publication === 'Publicado' ? (
          <Pill tone="good">Publicado</Pill>
        ) : (
          <>
            <Pill tone="warn">Pendiente de publicar</Pill>{' '}
            <span className="muted">{UI_TEXTS.publishesLater}</span>
          </>
        )}
      </p>
      <div className="savebar">
        {offered ? (
          <>
            <span className="msg">{UI_TEXTS.undoHint}</span>
            <button className="btn" type="button" onClick={onUndo}>
              {UI_TEXTS.undoImport}
            </button>
          </>
        ) : null}
        <button className="btn primary" type="button" onClick={onDone}>
          Ir al cronograma
        </button>
      </div>
      {children}
    </section>
  );
}
