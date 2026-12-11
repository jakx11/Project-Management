import type { ReactNode, Ref } from 'react';
import type { ImportAction, ImportPreview } from '../../../../renderer/api';
import { hrefOf } from '../../../../renderer/route';
import { PageHeader } from '../../../../renderer/ui/PageHeader';
import { Pill } from '../../../../renderer/ui/Pill';
import { UI_TEXTS } from '../../import/reasons';
import { splitLast } from './import-parts';

// Piezas de la pantalla de importación: cabecera, errores en línea, carga y barra de resumen (D3, D8, D14, D15, D17).

export type Selection = Record<string, ImportAction | null>;

/** Un error en línea (D15): de la lectura (`inspect`) o del guardado (`apply`). */
export interface Failure {
  code: string;
  message: string;
  stage: 'inspect' | 'apply';
  /** Con un fallo al aplicar que no invalida la vista previa (`Unexpected`, `InvalidSelection`): volver a ella. */
  preview?: ImportPreview;
}

export function ImportHeader({
  target,
  projectName,
  preview,
}: {
  target: string | null;
  projectName: string | null;
  preview: ImportPreview | null;
}) {
  const file =
    preview === null ? null : (
      <span>
        {UI_TEXTS.file}: <b className="imp-file">{preview.file}</b>
      </span>
    );
  if (target === null) {
    return (
      <PageHeader
        eyebrow={UI_TEXTS.eyebrowCreate}
        {...splitLast(UI_TEXTS.importFromExcel)}
        meta={
          preview === null ? undefined : (
            <>
              {file}
              <span>{UI_TEXTS.projectsInBook(preview.projects.length)}</span>
            </>
          )
        }
      />
    );
  }
  return (
    <PageHeader
      eyebrow={UI_TEXTS.eyebrowComplete}
      id={target}
      {...splitLast(UI_TEXTS.completeFromExcel)}
      meta={
        projectName === null && file === null ? undefined : (
          <>
            {projectName === null ? null : <span>{projectName}</span>}
            {file}
          </>
        )
      }
    />
  );
}

export function FailureNotice({
  boxRef,
  failure,
  onChooseOther,
  onBack,
}: {
  /** El aviso recibe el foco al aparecer (`tabIndex=-1`): el botón que se pulsó ya no está. */
  boxRef?: Ref<HTMLDivElement>;
  failure: Failure;
  onChooseOther: () => void;
  onBack: (preview: ImportPreview) => void;
}) {
  if (failure.code === 'NoTeamFolder') {
    return (
      <div className="notice section-gap warn-edge imp-focus" role="alert" tabIndex={-1} ref={boxRef}>
        <Pill tone="warn">{UI_TEXTS.noFolder}</Pill>
        <p>{failure.message}</p>
        <div className="act">
          <a className="btn" href={hrefOf.folder}>
            {UI_TEXTS.chooseTeamFolder}
          </a>
        </div>
      </div>
    );
  }
  const back = failure.preview;
  return (
    <div className="notice section-gap crit-edge imp-focus" role="alert" tabIndex={-1} ref={boxRef}>
      <Pill tone="crit">{failure.stage === 'inspect' ? UI_TEXTS.cannotRead : UI_TEXTS.notImportedPill}</Pill>
      <p>{failure.message}</p>
      <div className="act">
        {back === undefined ? (
          <button className="btn" type="button" onClick={onChooseOther}>
            {UI_TEXTS.chooseOtherFile}
          </button>
        ) : (
          <button className="btn" type="button" onClick={() => onBack(back)}>
            {UI_TEXTS.backToPreview}
          </button>
        )}
      </div>
    </div>
  );
}

/** D17: la forma final con barras grises y «Leyendo el libro…» en una región de estado. */
export function Loading() {
  const row = (i: number) => (
    <li className="imp-row" key={i}>
      <span className="c-id">
        <span className="sk" style={{ width: 44 }} />
      </span>
      <div className="c-main">
        <span className="sk" style={{ width: '70%' }} />
        <div style={{ marginTop: 8 }}>
          <span className="sk" style={{ width: '40%' }} />
        </div>
      </div>
      <span className="c-state">
        <span className="sk" style={{ width: 96 }} />
      </span>
    </li>
  );
  return (
    <div className="imp-grid" aria-busy="true">
      <section className="panel" aria-labelledby="h-libro">
        <div className="panel-h">
          <h2 id="h-libro">{UI_TEXTS.bookProjects}</h2>
        </div>
        <div className="imp-load" role="status">
          <span className="bar">
            <i />
          </span>
          {UI_TEXTS.loading}
        </div>
        <ul className="imp-list">{[0, 1, 2, 3].map(row)}</ul>
      </section>
      <section className="panel detail" aria-hidden="true">
        <div className="detail-h">
          <span className="sk" style={{ width: '60%' }} />
        </div>
        <div style={{ marginTop: 16 }}>
          <span className="sk" style={{ width: '100%' }} />
        </div>
        <div style={{ marginTop: 12 }}>
          <span className="sk" style={{ width: '80%' }} />
        </div>
      </section>
    </div>
  );
}

/** Resumen antes de aplicar (D8, D14): barra fija con los conteos y un solo botón con el número. */
export function SummaryBar({
  preview,
  selection,
  target,
  busy,
  onApply,
}: {
  preview: ImportPreview;
  selection: Selection;
  target: string | null;
  busy: boolean;
  onApply: () => void;
}) {
  let msg: ReactNode;
  let label: string;
  let total: number;
  if (preview.mode !== 'create') {
    const p = preview.projects[0];
    const fills = p === undefined ? 0 : p.fills.length + p.truncated.fills;
    const adds = p === undefined ? 0 : p.adds.length + p.truncated.adds;
    const differs = p === undefined ? 0 : p.differs.length + p.truncated.differs;
    total = p !== undefined && p.choices.includes('complete') ? 1 : 0;
    label = UI_TEXTS.completeProject(preview.mode.complete);
    msg =
      total === 0 ? (
        UI_TEXTS.nothingToFillOrAdd
      ) : (
        <>
          <Pill tone="acc" icon="fill">
            {UI_TEXTS.willFill(fills)}
          </Pill>
          <Pill tone="good" icon="plus">
            {UI_TEXTS.willAdd(adds)}
          </Pill>
          {differs > 0 ? <span>{UI_TEXTS.differsNotApplied(differs)}</span> : null}
        </>
      );
  } else {
    let create = 0;
    let complete = 0;
    for (const p of preview.projects) {
      const action = selection[p.sourceId] ?? null;
      if (action === 'create' || action === 'newId') create += 1;
      else if (action === 'complete') complete += 1;
    }
    total = create + complete;
    label = UI_TEXTS.importN(total);
    msg =
      total === 0 ? (
        UI_TEXTS.noneMarked
      ) : (
        <>
          <Pill tone="acc">{UI_TEXTS.willCreate(create)}</Pill>
          {complete > 0 ? (
            <Pill tone="warn" icon="fill">
              {UI_TEXTS.willComplete(complete)}
            </Pill>
          ) : null}
          <span>{UI_TEXTS.notImported(preview.projects.length - total)}</span>
        </>
      );
  }
  return (
    <div className="imp-bar" role="region" aria-label={UI_TEXTS.summaryRegion}>
      <p className="msg" aria-live="polite">
        {msg}
      </p>
      <a className="btn" href={target === null ? hrefOf.projects : hrefOf.project(target)}>
        {UI_TEXTS.cancel}
      </a>
      <button
        className="btn primary"
        type="button"
        disabled={total === 0 || busy}
        aria-busy={busy || undefined}
        onClick={onApply}
      >
        {busy ? UI_TEXTS.importing : label}
      </button>
    </div>
  );
}
