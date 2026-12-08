import { useEffect, useRef, useState } from 'react';
import type {
  Client,
  ImportPreview,
  ImportResult,
  ProjectPreview,
  Result,
  UndoResult,
} from '../../../../renderer/api';
import { Pill } from '../../../../renderer/ui/Pill';
import {
  ERROR_TEXTS,
  NOTHING_TO_IMPORT,
  NOTHING_TO_IMPORT_DRAFTS,
  STATE_LABELS,
  UI_TEXTS,
} from '../../import/reasons';
import { ImportDetail } from './ImportDetail';
import { ImportList } from './ImportList';
import { ResultPanel, UndoDialog, UndoErrorNotice, UndoneList, type UndoInfo } from './import-result';
import {
  FailureNotice,
  ImportHeader,
  Loading,
  SummaryBar,
  type Failure,
  type Selection,
} from './import-screen-parts';
import './import.css';

// Importar desde Excel (boceto aprobado pmo-importacion, G2; D3–D17). Pregunta de la pantalla: «¿Qué trae este libro
// y qué pasará en mi app si lo importo?». El cuadro de archivos y la lectura son del proceso principal: aquí solo
// viajan el `target`, el token y qué hacer con cada proyecto (plan §3.1). Nunca una ruta ni el contenido del libro.

type Phase =
  | { kind: 'start' }
  | { kind: 'loading' }
  | { kind: 'preview'; preview: ImportPreview }
  | { kind: 'result'; preview: ImportPreview; result: ImportResult }
  | { kind: 'undone'; undo: UndoResult };

const DETAIL_ID = 'imp-detalle';
const LIST_HEADING_ID = 'h-libro';

/** Una llamada al proceso principal que nunca lanza: un fallo inesperado es `Unexpected` con su texto (principio 11). */
async function call<T>(run: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    return await run();
  } catch {
    return { ok: false, code: 'Unexpected', message: ERROR_TEXTS.Unexpected };
  }
}

/** «Nuevo» viene marcado; lo demás empieza en «No importar» (D7). En modo completar, el único proyecto se completa. */
const defaultSelection = (preview: ImportPreview): Selection =>
  Object.fromEntries(
    preview.projects.map((p) => [
      p.sourceId,
      p.state === 'new' && p.choices.includes('create')
        ? 'create'
        : preview.mode !== 'create' && p.choices.includes('complete')
          ? 'complete'
          : null,
    ]),
  );

const firstCurrent = (projects: ProjectPreview[]): string | null =>
  (projects.find((p) => p.choices.length > 0) ?? projects[0])?.sourceId ?? null;

export function ImportScreen({
  client,
  target,
  onDone,
}: {
  client: Client;
  /** `null` = importar proyectos nuevos («Mis proyectos»); un ID = completar ese proyecto. */
  target: string | null;
  /** «Ir a Mis proyectos»: la app vuelve a la lista y la relee. */
  onDone: () => void;
}) {
  const [phase, setPhase] = useState<Phase>({ kind: 'start' });
  const [failure, setFailure] = useState<Failure | null>(null);
  const [selection, setSelection] = useState<Selection>({});
  const [current, setCurrent] = useState<string | null>(null);
  const [appProject, setAppProject] = useState<{ name: string; closed: boolean } | null>(null);
  const [applying, setApplying] = useState(false);
  const [undoInfo, setUndoInfo] = useState<UndoInfo | null>(null);
  const [undoError, setUndoError] = useState<{ code: string; message: string } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [undoing, setUndoing] = useState(false);
  // El estado `undoing` deshabilita el botón al pintar; la ref corta además dos activaciones en el mismo lote.
  const undoingNow = useRef(false);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const failureBox = useRef<HTMLDivElement>(null);
  const undoErrorBox = useRef<HTMLDivElement>(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  // D13: al entrar (o volver) se pregunta si hay una importación que deshacer; salir de la pantalla no la pierde.
  useEffect(() => {
    let live = true;
    void call(() => client.import.status()).then((r) => {
      if (live && r.ok && r.value.undo !== null) setUndoInfo(r.value.undo);
    });
    return () => {
      live = false;
    };
  }, [client]);

  // Modo completar: nombre y estado del proyecto de la app (cabecera y aviso de cerrado, D14). Solo lectura.
  useEffect(() => {
    if (target === null) return;
    let live = true;
    void call(() => client.projects.get(target)).then((r) => {
      if (live && r.ok)
        setAppProject({ name: r.value.general.name, closed: r.value.general.status === 'Cerrado' });
    });
    return () => {
      live = false;
    };
  }, [client, target]);

  // D10, D11: el foco llega al encabezado del resultado (o de la importación deshecha). Al llegar a la vista previa
  // (tras «Leyendo el libro…» o al volver a ella), el botón que se pulsó ya no existe: el foco va al encabezado de la
  // lista o, en modo completar, al detalle del proyecto, en vez de caer a <body>.
  useEffect(() => {
    if (phase.kind === 'result' || phase.kind === 'undone') resultHeading.current?.focus();
    else if (phase.kind === 'preview')
      document.getElementById(phase.preview.mode === 'create' ? LIST_HEADING_ID : DETAIL_ID)?.focus();
  }, [phase]);

  // Un error en línea (lectura, guardado o deshacer) recibe el foco: su botón queda a un Tab.
  useEffect(() => {
    if (failure !== null) failureBox.current?.focus();
  }, [failure]);
  useEffect(() => {
    if (undoError !== null) undoErrorBox.current?.focus();
  }, [undoError]);

  const inspect = async () => {
    const before = phase;
    setPhase({ kind: 'loading' });
    const result = await call(() => client.import.inspect({ target }));
    if (!alive.current) return;
    if (!result.ok) {
      setFailure({ code: result.code, message: result.message, stage: 'inspect' });
      setPhase({ kind: 'start' });
      return;
    }
    if ('canceled' in result.value) {
      // Cancelar el cuadro no cambia nada (D4): ni mensaje ni se pierde lo que había en pantalla.
      setPhase(before);
      return;
    }
    const preview = result.value;
    setFailure(null);
    setSelection(defaultSelection(preview));
    setCurrent(firstCurrent(preview.projects));
    setPhase({ kind: 'preview', preview });
  };

  /** Aplica lo marcado (D8). Un fallo sin nada escrito muestra el resumen; «Importar los demás» repite con `true`. */
  const apply = async (preview: ImportPreview, continueOnFailure: boolean) => {
    const selections = preview.projects.flatMap((p) => {
      const action = selection[p.sourceId] ?? null;
      return action === null ? [] : [{ sourceId: p.sourceId, action }];
    });
    if (selections.length === 0 || applying) return;
    setApplying(true);
    const result = await call(() =>
      client.import.apply({ token: preview.token, selections, continueOnFailure }),
    );
    if (!alive.current) return;
    setApplying(false);
    if (!result.ok) {
      const keep = result.code === 'Unexpected' || result.code === 'InvalidSelection';
      setFailure({
        code: result.code,
        message: result.message,
        stage: 'apply',
        ...(keep ? { preview } : {}),
      });
      setPhase({ kind: 'start' });
      return;
    }
    const value = result.value;
    if (value.applied.length > 0) {
      setUndoError(null);
      setUndoInfo(
        value.undoAvailable
          ? {
              created: value.applied.filter((a) => a.kind === 'created').map((a) => a.id),
              completed: value.applied.filter((a) => a.kind === 'completed').map((a) => a.id),
              source: 'portafolio' as const,
            }
          : null,
      );
    }
    setPhase({ kind: 'result', preview, result: value });
  };

  /** D12: tras confirmar. `UndoStale` y `NothingToUndo` retiran la oferta; `CannotUnpublish` deja reintentar. */
  const undo = async () => {
    if (undoingNow.current) return;
    undoingNow.current = true;
    setUndoing(true);
    const result = await call(() => client.import.undo());
    undoingNow.current = false;
    if (!alive.current) return;
    setUndoing(false);
    setConfirming(false);
    if (result.ok) {
      setUndoInfo(null);
      setUndoError(null);
      setPhase({ kind: 'undone', undo: result.value });
      return;
    }
    setUndoError({ code: result.code, message: result.message });
    if (result.code === 'UndoStale' || result.code === 'NothingToUndo') setUndoInfo(null);
  };

  // D5: por debajo de 1100 px el detalle va debajo de la lista; al abrir un proyecto se desplaza a él y recibe el foco.
  const open = (sourceId: string) => {
    setCurrent(sourceId);
    if (window.matchMedia?.('(max-width: 1100px)').matches !== true) return;
    requestAnimationFrame(() => {
      const detail = document.getElementById(DETAIL_ID);
      detail?.scrollIntoView({ block: 'start' });
      detail?.focus({ preventScroll: true });
    });
  };

  const header = (preview: ImportPreview | null) => (
    <ImportHeader target={target} projectName={appProject?.name ?? null} preview={preview} />
  );
  const undoNotice =
    undoError === null ? null : (
      <UndoErrorNotice
        boxRef={undoErrorBox}
        error={undoError}
        canRetry={undoInfo !== null}
        onRetry={() => setConfirming(true)}
      />
    );
  const undoDialog =
    confirming && undoInfo !== null ? (
      <UndoDialog
        info={undoInfo}
        busy={undoing}
        onCancel={() => setConfirming(false)}
        onConfirm={() => void undo()}
      />
    ) : null;
  const undoButton = (
    <button className="btn" type="button" onClick={() => setConfirming(true)}>
      {UI_TEXTS.undoImport}
    </button>
  );
  const toMyProjects = (
    <button className="btn primary" type="button" onClick={onDone}>
      {UI_TEXTS.goToMyProjects}
    </button>
  );
  const chooseOther = (
    <button className="btn" type="button" onClick={() => void inspect()}>
      {UI_TEXTS.chooseOtherFile}
    </button>
  );

  if (phase.kind === 'loading') {
    return (
      <>
        {header(null)}
        <Loading />
      </>
    );
  }

  if (phase.kind === 'result') {
    const { preview, result } = phase;
    return (
      <>
        {header(null)}
        {undoNotice}
        <ResultPanel
          headingRef={resultHeading}
          preview={preview}
          result={result}
          foot={
            result.applied.length === 0 ? (
              <>
                <button className="btn" type="button" onClick={() => setPhase({ kind: 'preview', preview })}>
                  {UI_TEXTS.backToPreview}
                </button>
                {result.notApplied.length === 0 ? null : (
                  <button
                    className="btn primary"
                    type="button"
                    disabled={applying}
                    onClick={() => void apply(preview, true)}
                  >
                    {UI_TEXTS.importTheRest}
                  </button>
                )}
              </>
            ) : (
              <>
                {undoInfo === null ? null : (
                  <>
                    <p className="msg">{UI_TEXTS.undoHint}</p>
                    {undoButton}
                  </>
                )}
                {toMyProjects}
              </>
            )
          }
        />
        {undoDialog}
      </>
    );
  }

  if (phase.kind === 'undone') {
    return (
      <>
        {header(null)}
        <section className="panel section-gap" aria-labelledby="h-res">
          <div className="panel-h">
            <h2 id="h-res" className="res-h" tabIndex={-1} ref={resultHeading}>
              {UI_TEXTS.undone}
            </h2>
          </div>
          <UndoneList undo={phase.undo} />
          <div className="savebar">
            {chooseOther}
            {toMyProjects}
          </div>
        </section>
      </>
    );
  }

  if (phase.kind === 'preview') {
    const { preview } = phase;
    const complete = preview.mode !== 'create';
    const project = preview.projects.find((p) => p.sourceId === current) ?? preview.projects[0];
    const onChange = (id: string, action: Selection[string]) => setSelection((s) => ({ ...s, [id]: action }));
    return (
      <>
        {header(preview)}
        <div className="titlerow">
          <p className="sub">{complete ? UI_TEXTS.notOverwritten : UI_TEXTS.previewNote}</p>
          <div className="actions">{chooseOther}</div>
        </div>
        {preview.bookWarnings.map((text, i) => (
          <div className="notice section-gap" role="status" key={`${String(i)}-${text}`}>
            <Pill tone="neutral">Aviso</Pill>
            <p>{text}</p>
          </div>
        ))}
        {preview.nothingToImport ? (
          <div className="empty section-gap" role="status">
            <p>
              <Pill tone="neutral">{STATE_LABELS.upToDate}</Pill>{' '}
              {preview.draftBlocked > 0 ? NOTHING_TO_IMPORT_DRAFTS : NOTHING_TO_IMPORT}
            </p>
          </div>
        ) : null}
        {complete && appProject?.closed === true ? (
          <div className="notice section-gap" role="status">
            <Pill tone="neutral">Aviso</Pill>
            <p>{UI_TEXTS.closedProject}</p>
          </div>
        ) : null}
        {complete ? (
          project === undefined ? null : (
            <div className="section-gap">
              <ImportDetail key={project.sourceId} project={project} mode="complete" id={DETAIL_ID} />
            </div>
          )
        ) : preview.nothingToImport ? (
          <div className="section-gap">
            <ImportList projects={preview.projects} selection={selection} onChange={onChange} />
          </div>
        ) : (
          <div className="imp-grid">
            <ImportList
              projects={preview.projects}
              selection={selection}
              onChange={onChange}
              current={current}
              onOpen={open}
              detailId={DETAIL_ID}
            />
            {project === undefined ? null : (
              <ImportDetail
                key={project.sourceId}
                project={project}
                choice={selection[project.sourceId] ?? null}
                id={DETAIL_ID}
              />
            )}
          </div>
        )}
        <SummaryBar
          preview={preview}
          selection={selection}
          target={target}
          busy={applying}
          onApply={() => void apply(preview, false)}
        />
      </>
    );
  }

  const folderMissing = failure?.code === 'NoTeamFolder';
  return (
    <>
      {header(null)}
      {undoNotice}
      {undoInfo === null ? null : (
        <div className="notice section-gap acc-edge" role="status">
          <Pill tone="acc" icon="warn">
            {UI_TEXTS.canUndo}
          </Pill>
          <p>{UI_TEXTS.undoOffer(undoInfo.created, undoInfo.completed)}</p>
          <div className="act">{undoButton}</div>
        </div>
      )}
      {failure === null ? null : (
        <FailureNotice
          boxRef={failureBox}
          failure={failure}
          onChooseOther={() => void inspect()}
          onBack={(preview) => {
            setFailure(null);
            setPhase({ kind: 'preview', preview });
          }}
        />
      )}
      <section className="panel section-gap" aria-labelledby="h-elegir">
        <div className="panel-h">
          <h2 id="h-elegir">{UI_TEXTS.chooseBook}</h2>
        </div>
        <div className="imp-start">
          <ol className="steps">
            <li className="now">
              <span className="n">1</span>
              <div>
                <h3>{UI_TEXTS.step1Title}</h3>
                <p>{target === null ? UI_TEXTS.step1Create : UI_TEXTS.step1Complete(target)}</p>
              </div>
            </li>
            <li>
              <span className="n">2</span>
              <div>
                <h3>{UI_TEXTS.step2Title}</h3>
                <p>{UI_TEXTS.step2Text}</p>
              </div>
            </li>
            <li>
              <span className="n">3</span>
              <div>
                <h3>{UI_TEXTS.step3Title}</h3>
                <p>{UI_TEXTS.step3Text}</p>
              </div>
            </li>
          </ol>
          <div className="go">
            <button
              className="btn primary"
              type="button"
              disabled={folderMissing}
              onClick={() => void inspect()}
            >
              {UI_TEXTS.chooseFile}
            </button>
            <p>{UI_TEXTS.windowsDialog}</p>
          </div>
        </div>
      </section>
      {undoDialog}
    </>
  );
}
