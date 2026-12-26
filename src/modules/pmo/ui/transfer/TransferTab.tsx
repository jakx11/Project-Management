import { useState } from 'react';
import type { Client, ProjectView } from '../../../../renderer/api';
import { Pill } from '../../../../renderer/ui/Pill';
import {
  applyList,
  capturedPoints,
  createdMessage,
  customGroups,
  isGenericList,
} from '../../transfer/delivery';
import type { TransferSeed } from '../../transfer/seed';
import { TEXTS } from '../../transfer/texts';
import { SaveBar } from '../../../../renderer/ui/fields';
import { ActaFinal } from './ActaFinal';
import { ActaTransferencia } from './ActaTransferencia';
import { CloseView } from './CloseView';
import { ContractsView } from './ContractsView';
import { DeliveryView } from './DeliveryView';
import { ExportBar, useTransferExport } from './ExportBar';
import { SwapNotices, SwapOffer, useListSwap } from './list-swap';
import { PackageView } from './PackageView';
import { PunchView } from './PunchView';
import { SummaryView } from './SummaryView';
import { useTransfer, useTransferView } from './transfer-state';
import { TRANSFER_VIEWS, type TransferViewKey, type TransferViewProps } from './view-props';
import './transfer.css';

// Pestaña «Transferencia y cierre» (T427; boceto pmo-transferencia-cierre, D1–D15). Armazón: abrir el proyecto
// (cargando / error al abrir), las seis vistas como chips, los avisos de estado (plantilla creada sin guardar,
// borrador recuperado, solo lectura) y la barra «Guardar transferencia». Las vistas reciben la transferencia del
// borrador ya resumida y la cambian con `edit`.

export function TransferTab({
  client,
  id,
  today,
  readOnly = false,
  onSaved,
  seedOf,
}: {
  client: Client;
  id: string;
  today: string;
  /** Copia publicada de otra persona: se ve y no se cambia. */
  readOnly?: boolean;
  onSaved?: (view: ProjectView) => void;
  /** Lo que prellena una transferencia aún sin guardar (CA-23). */
  seedOf?: (view: ProjectView) => TransferSeed | undefined;
}) {
  const load = useTransferView(client, id);

  if (load.state === 'loading') return <Opening />;
  if (load.state === 'error') {
    return (
      <div className="transfer-tab">
        <div className="notice" role="alert">
          <Pill tone="crit">{TEXTS.t176}</Pill>
          <p>{load.message}</p>
          <div className="act">
            <button className="btn" type="button" onClick={load.retry}>
              Reintentar
            </button>
          </div>
        </div>
      </div>
    );
  }
  return (
    <TransferOpened
      key={load.view.id}
      client={client}
      view={load.view}
      today={today}
      readOnly={readOnly}
      seed={seedOf?.(load.view)}
      onSaved={(view) => {
        load.setView(view);
        onSaved?.(view);
      }}
    />
  );
}

function Opening() {
  return (
    <div className="transfer-tab" aria-busy="true">
      <p className="sr" role="status">
        {TEXTS.t212}
      </p>
      <div className="tc-tools">
        <span className="sk" style={{ width: 420 }} />
      </div>
    </div>
  );
}

/** Antes de editar, el cambio automático de lista (si toca). */
function TransferOpened(props: EditorProps) {
  const swap = useListSwap(props.client, props.view, props.seed?.list, props.readOnly, props.onSaved);
  if (swap === null) return <Opening />;
  return <TransferEditor {...props} view={swap.view} swapped={swap.swapped} swapFailure={swap.failure} />;
}

interface EditorProps {
  client: Client;
  view: ProjectView;
  today: string;
  readOnly: boolean;
  onSaved: (view: ProjectView) => void;
  seed: TransferSeed | undefined;
}

const recovered = (n: number): string =>
  `La app se cerró antes de guardar. ${n === 1 ? 'Se recuperó 1 cambio' : `Se recuperaron ${String(n)} cambios`}; falta pulsar «Guardar transferencia».`;

function TransferEditor({
  client,
  view,
  today,
  readOnly,
  onSaved,
  seed,
  swapped,
  swapFailure,
}: EditorProps & { swapped: boolean; swapFailure: string | null }) {
  const state = useTransfer(client, view, today, {
    readOnly,
    onSaved,
    ...(seed === undefined ? {} : { seed }),
  });
  const [shown, setShown] = useState<TransferViewKey>('resumen');
  const [published, setPublished] = useState(view.publicationStatus);
  const list = seed?.list;
  const errorList = Object.values(state.errors);
  const exporter = useTransferExport(client, view.id);
  const actaInput = {
    id: view.id,
    general: view.general,
    transfer: state.transfer,
    summary: state.summary,
    today,
  };

  const props: TransferViewProps = {
    transfer: state.transfer,
    summary: state.summary,
    today,
    view,
    readOnly,
    errors: state.errors,
    edit: state.edit,
    flush: state.flush,
    go: setShown,
  };
  const save = async () => {
    const result = await state.save();
    if (result.ok) setPublished(result.view.publicationStatus);
  };

  return (
    <div className="transfer-tab">
      {readOnly ? (
        <div className="notice" style={{ marginBottom: 16 }} role="status">
          <Pill tone="neutral">{TEXTS.t210}</Pill>
          <p>{TEXTS.t211}</p>
        </div>
      ) : null}
      <SwapNotices swapped={swapped} failure={swapFailure} />
      {state.listed && state.restored ? (
        <div className="notice" style={{ marginBottom: 16 }} role="status">
          <Pill tone="acc">Lista de plantas</Pill>
          <p>Se cambió a la lista de plantas. No había puntos capturados; lo demás se conserva.</p>
        </div>
      ) : null}
      {!readOnly && list !== undefined && isGenericList(state.transfer, list) ? (
        <SwapOffer
          captured={capturedPoints(state.transfer)}
          groups={customGroups(state.transfer)}
          total={list.points.length}
          onConfirm={() => state.edit((t) => applyList(t, list))}
        />
      ) : null}
      {!readOnly && !state.started && !state.restored ? (
        <div className="notice" style={{ marginBottom: 16 }} role="status">
          <Pill tone="acc">{TEXTS.t005}</Pill>
          <p>{createdMessage(state.transfer)}</p>
        </div>
      ) : null}
      {!readOnly && state.restored ? (
        <div className="notice" style={{ marginBottom: 16 }} role="status">
          <Pill tone="neutral">{TEXTS.t208}</Pill>
          <p>{recovered(state.changes)}</p>
        </div>
      ) : null}
      {errorList.length > 0 ? (
        <div className="notice" style={{ marginBottom: 16 }} role="alert">
          <Pill tone="crit">
            {errorList.length === 1 ? '1 dato no válido' : `${String(errorList.length)} datos no válidos`}
          </Pill>
          <p>
            No se guardó nada. Corrija lo marcado.
            {errorList.slice(0, 8).map((message) => (
              <span key={message} style={{ display: 'block' }}>
                {message}
              </span>
            ))}
            {errorList.length > 8 ? (
              <span style={{ display: 'block' }}>… y {String(errorList.length - 8)} más.</span>
            ) : null}
          </p>
        </div>
      ) : null}
      <div className="tc-tools">
        <div className="chips tc-views" role="group" aria-label="Vista de la transferencia">
          {TRANSFER_VIEWS.map(([key, label]) => (
            <button
              key={key}
              className="chip"
              type="button"
              aria-pressed={key === shown}
              onClick={() => setShown(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <ExportBar
        enabled={state.started && state.changes === 0}
        job={exporter.job}
        note={exporter.note}
        run={(job) => void exporter.run(job)}
      />
      {exporter.preview}
      {shown === 'resumen' ? <SummaryView {...props} /> : null}
      {shown === 'entrega' ? <DeliveryView {...props} /> : null}
      {shown === 'paquete' ? <PackageView {...props} /> : null}
      {shown === 'pendientes' ? <PunchView {...props} /> : null}
      {shown === 'contratos' ? <ContractsView {...props} /> : null}
      {shown === 'cierre' ? <CloseView {...props} /> : null}
      {exporter.printing === 'transferencia' ? <ActaTransferencia input={actaInput} /> : null}
      {exporter.printing === 'final' ? <ActaFinal input={actaInput} /> : null}
      {readOnly ? null : (
        <SaveBar
          label={TEXTS.t065}
          changes={state.changes}
          unsaved={!state.started}
          stamp={state.stamp}
          failure={state.failure}
          busy={state.busy}
          saved={state.justSaved}
          onDiscard={() => void state.discard()}
          onSave={() => void save()}
          extra={
            state.started && published === 'Pendiente de publicar' ? (
              <Pill tone="warn">Pendiente de publicar</Pill>
            ) : null
          }
        />
      )}
    </div>
  );
}
