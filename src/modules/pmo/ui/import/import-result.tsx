import type { ReactNode, Ref } from 'react';
import type { ImportPreview, ImportResult, ImportStatus, UndoResult } from '../../../../renderer/api';
import { hrefOf } from '../../../../renderer/route';
import { Dialog } from '../../../../renderer/ui/Dialog';
import { Pill } from '../../../../renderer/ui/Pill';
import { UI_TEXTS, notAppliedSummary } from '../../import/reasons';

// Resultado de la importación y «Deshacer importación» (boceto pmo-importacion, D10–D13; T234).

export type UndoInfo = NonNullable<ImportStatus['undo']>;

const Ids = ({ ids }: { ids: readonly string[] }) => (
  <>
    {ids.map((id, i) => (
      <span key={id}>
        {i === 0 ? null : ' · '}
        <span className="mono">{id}</span>
      </span>
    ))}
  </>
);

const Publication = ({ value }: { value: 'Publicado' | 'Pendiente de publicar' }) =>
  value === 'Publicado' ? (
    <Pill tone="good">Publicado</Pill>
  ) : (
    <>
      <Pill tone="warn">Pendiente de publicar</Pill> <span className="muted">{UI_TEXTS.publishesLater}</span>
    </>
  );

/** D10, D11: resultado por proyecto (o el resumen de un lote que no se escribió); el foco va a su encabezado. */
export function ResultPanel({
  headingRef,
  preview,
  result,
  foot,
}: {
  headingRef: Ref<HTMLHeadingElement>;
  preview: ImportPreview;
  result: ImportResult;
  foot: ReactNode;
}) {
  const nameOf = (sourceId: string) => preview.projects.find((p) => p.sourceId === sourceId)?.name ?? '';
  const title =
    result.applied.length === 0
      ? UI_TEXTS.nothingImported
      : result.failed.length > 0
        ? UI_TEXTS.appliedPartly
        : UI_TEXTS.applied;
  return (
    <section className="panel section-gap" aria-labelledby="h-res">
      <div className="panel-h">
        <h2 id="h-res" className="res-h" tabIndex={-1} ref={headingRef}>
          {title}
        </h2>
        <span className="meta">
          <span className="imp-file">{preview.file}</span>
        </span>
      </div>
      <div className="tablewrap">
        <table className="data stackable tbl-res">
          <thead>
            <tr>
              <th>ID</th>
              <th>Proyecto</th>
              <th>{UI_TEXTS.resultColumn}</th>
              <th>{result.applied.length === 0 ? UI_TEXTS.reasonColumn : UI_TEXTS.changesColumn}</th>
              <th>Publicación</th>
            </tr>
          </thead>
          <tbody>
            {result.applied.map((a) => (
              <tr key={a.sourceId}>
                <td>
                  <span className="mono">{a.id}</span>
                </td>
                <td className="cut">
                  <a className="rowlink" href={hrefOf.project(a.id)}>
                    {nameOf(a.sourceId)}
                  </a>
                  {a.id === a.sourceId ? null : <small>{UI_TEXTS.inBook(a.sourceId)}</small>}
                </td>
                <td className="l2" data-label={UI_TEXTS.resultColumn}>
                  <Pill tone="good">{a.kind === 'created' ? UI_TEXTS.created : UI_TEXTS.completed}</Pill>
                </td>
                <td className="l2" data-label={UI_TEXTS.changesColumn}>
                  {UI_TEXTS.changes(a.filled, a.added)}
                </td>
                <td className="l2" data-label="Publicación">
                  <Publication value={a.publication} />
                </td>
              </tr>
            ))}
            {result.failed.map((f) => (
              <tr key={f.sourceId}>
                <td>
                  <span className="mono">{f.sourceId}</span>
                </td>
                <td className="cut">{nameOf(f.sourceId)}</td>
                <td className="l2" data-label={UI_TEXTS.resultColumn}>
                  <Pill tone="crit">{UI_TEXTS.notImportedPill}</Pill>
                </td>
                <td className="l2" data-label={UI_TEXTS.reasonColumn}>
                  <span className="muted">{f.reason}</span>
                </td>
                <td className="l2" data-label="Publicación">
                  <span className="dash">—</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {result.notApplied.length === 0 ? null : (
        <div className="notice section-gap warn-edge" role="status">
          <Pill tone="warn">{UI_TEXTS.waiting}</Pill>
          <p>
            {notAppliedSummary(result.notApplied.length)}
            <br />
            <span className="muted">
              {UI_TEXTS.waiting}: <Ids ids={result.notApplied} />
            </span>
          </p>
        </div>
      )}
      <div className="savebar">{foot}</div>
    </section>
  );
}

/** D12: confirmación con lo que se quita y lo que vuelve a su estado anterior; el foco empieza en «Cancelar». */
export function UndoDialog({
  info,
  busy,
  onCancel,
  onConfirm,
}: {
  info: UndoInfo;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog
      title={UI_TEXTS.undoConfirmTitle}
      onClose={onCancel}
      foot={
        <>
          <button className="btn" type="button" onClick={onCancel}>
            {UI_TEXTS.cancel}
          </button>
          <button className="btn danger" type="button" disabled={busy} onClick={onConfirm}>
            {UI_TEXTS.undoImport}
          </button>
        </>
      }
    >
      <p className="sub">{UI_TEXTS.undoConfirmBody}</p>
      <dl className="res-list">
        {info.created.length === 0 ? null : (
          <>
            <dt>{UI_TEXTS.toRemove}</dt>
            <dd>
              <Ids ids={info.created} /> {UI_TEXTS.createdOnImport}{' '}
              {UI_TEXTS.createdDraftsToo(info.created.length)}
            </dd>
          </>
        )}
        {info.completed.length === 0 ? null : (
          <>
            <dt>{UI_TEXTS.toRestore}</dt>
            <dd>
              <Ids ids={info.completed} />
            </dd>
          </>
        )}
      </dl>
    </Dialog>
  );
}

/** Un deshacer que no se hizo (D15): `UndoStale`/`NothingToUndo` retiran la oferta; lo demás deja reintentar. */
export function UndoErrorNotice({
  boxRef,
  error,
  canRetry,
  onRetry,
}: {
  /** El aviso recibe el foco al aparecer (`tabIndex=-1`): el diálogo se cerró y su botón puede ya no estar. */
  boxRef?: Ref<HTMLDivElement>;
  error: { code: string; message: string };
  canRetry: boolean;
  onRetry: () => void;
}) {
  const stale = error.code === 'UndoStale' || error.code === 'NothingToUndo';
  return (
    <div
      className={`notice section-gap imp-focus ${stale ? 'warn-edge' : 'crit-edge'}`}
      role="alert"
      tabIndex={-1}
      ref={boxRef}
    >
      <Pill tone={stale ? 'warn' : 'crit'}>{UI_TEXTS.notUndone}</Pill>
      <p>{error.message}</p>
      {stale || !canRetry ? null : (
        <div className="act">
          <button className="btn" type="button" onClick={onRetry}>
            {UI_TEXTS.retry}
          </button>
        </div>
      )}
    </div>
  );
}

/** Lo que dejó «Deshacer importación»: lo quitado y lo restaurado con su publicación (AC7, AC9). */
export function UndoneList({ undo }: { undo: UndoResult }) {
  return (
    <dl className="res-list">
      {undo.removed.length === 0 ? null : (
        <>
          <dt>{UI_TEXTS.removed}</dt>
          <dd>
            <Ids ids={undo.removed} />
          </dd>
        </>
      )}
      {undo.restored.length === 0 ? null : (
        <>
          <dt>{UI_TEXTS.restored}</dt>
          <dd>
            {undo.restored.map((id, i) => (
              <span key={id}>
                {i === 0 ? null : ' · '}
                <span className="mono">{id}</span>{' '}
                {undo.pending.includes(id) ? (
                  <Pill tone="warn">Pendiente de publicar</Pill>
                ) : (
                  <Pill tone="good">Publicado</Pill>
                )}
              </span>
            ))}
          </dd>
        </>
      )}
    </dl>
  );
}
