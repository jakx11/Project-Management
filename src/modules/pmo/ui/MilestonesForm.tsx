import { useState } from 'react';
import type { Client, ProjectView } from '../../../renderer/api';
import { Dialog } from '../../../renderer/ui/Dialog';
import { HealthPill, Pill } from '../../../renderer/ui/Pill';
import { health } from '../domain/health';
import type { MilestoneRecord } from '../model';
import { SAVE_FAILED } from './section-kit';
import { SelectField, TextAreaField, TextField } from './fields';
import { AddBar, EmptyList, Live, plural, RowLink, SortTh } from './list-parts';
import { DraftNotice, EditorDialog, SavedNotice, useRowEditor } from './row-editor';
import {
  blankMilestone,
  EMPTY_MILESTONE,
  formToMilestone,
  MILESTONE_LABELS,
  MILESTONE_STATUSES,
  milestoneToForm,
} from './row-forms';
import { AddRowButton } from './row-kit';

// Hitos de un proyecto SIN cronograma (S7 de la 1.2, CA-12): se capturan, editan y quitan a mano. Con cronograma los
// hitos son los vigentes y no se editan (`ProjectMilestones`).
// Hitos (boceto captura.html #hitos; CA-11, CA-16). Cada hito se guarda desde su editor. Un hito no completado con
// fecha pasada pone la señal de hitos en Atención aunque su estado diga «Saludable»: se ve en la fila y al editar.

const isLate = (m: MilestoneRecord, today: string): boolean =>
  m.status !== 'Completado' && m.date !== null && m.date < today;

function StatusCell({ status }: { status: MilestoneRecord['status'] }) {
  if (status === 'Completado') return <Pill tone="good">Completado</Pill>;
  if (status === 'Atención' || status === 'En riesgo') return <Pill tone="warn">{status}</Pill>;
  if (status === 'Crítico') return <Pill tone="crit">Crítico</Pill>;
  return <span className="muted">{status ?? 'Sin estado'}</span>;
}

export function MilestonesForm({
  client,
  view,
  today,
  onSaved,
}: {
  client: Client;
  view: ProjectView;
  today: string;
  onSaved: (view: ProjectView) => void;
}) {
  const editor = useRowEditor(
    client,
    view,
    {
      section: 'milestones',
      rows: view.milestones,
      empty: EMPTY_MILESTONE,
      blank: () => blankMilestone(view.milestones),
      toForm: milestoneToForm,
      toRow: formToMilestone,
      labels: MILESTONE_LABELS,
      idOf: (f) => f.milestoneId || f.name,
      idField: 'milestoneId',
      rowId: (r) => r.milestoneId,
    },
    onSaved,
  );
  const [order, setOrder] = useState<'asc' | 'desc'>('asc');
  const [removing, setRemoving] = useState<number | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);
  const [removeFailure, setRemoveFailure] = useState<string | null>(null);
  const [removedName, setRemovedName] = useState<string | null>(null);

  const remove = async () => {
    if (removing === null || removeBusy) return;
    setRemoveBusy(true);
    setRemoveFailure(null);
    try {
      const gone = view.milestones[removing]?.name ?? 'El hito';
      const result = await client.projects.update(
        view.id,
        'milestones',
        view.milestones.filter((_, i) => i !== removing),
      );
      if (result.ok) {
        setRemoving(null);
        setRemovedName(gone);
        onSaved(result.value);
      } else setRemoveFailure(result.message);
    } catch {
      setRemoveFailure(SAVE_FAILED);
    } finally {
      setRemoveBusy(false);
    }
  };
  const rows = view.milestones
    .map((m, i) => ({ m, i }))
    .sort((a, b) => {
      // Sin fecha, al final en los dos sentidos.
      if (a.m.date === null || b.m.date === null)
        return Number(a.m.date === null) - Number(b.m.date === null);
      return (a.m.date < b.m.date ? -1 : a.m.date > b.m.date ? 1 : 0) * (order === 'asc' ? 1 : -1);
    });
  const done = view.milestones.filter((m) => m.status === 'Completado').length;
  const late = view.milestones.filter((m) => isLate(m, today)).length;
  const f = editor.fields;
  const set = (key: keyof typeof f & string) => ({
    value: f[key] ?? '',
    onChange: (value: string) => editor.setField(key, value),
    onBlur: editor.blur,
    error: editor.errors[key],
  });

  // La señal de hitos del proyecto con el hito tal como está en el editor.
  // La vista previa no espera a que haya nombre.
  const draftRow = formToMilestone({ ...f, name: f.name.trim() || '(sin nombre)' });
  const preview = [...view.milestones];
  if (draftRow.ok) preview[editor.at] = draftRow.row;
  const signal = health(
    {
      phase: view.general.phase,
      risks: [],
      milestones: preview.map((m) => ({ status: m.status ?? 'Saludable', date: m.date })),
      tests: [],
      approvedBudgetUsd: null,
      executedBudgetUsd: null,
      scheduleProgressPct: null,
    },
    today,
  ).signals.find((s) => s.name === 'Hitos');

  return (
    <>
      <DraftNotice editor={editor} />
      <SavedNotice show={editor.saved} text="El hito se guardó y el proyecto se recalculó." />
      {removedName === null ? null : (
        <SavedNotice show text={`«${removedName}» se quitó y el proyecto se recalculó.`} />
      )}
      <section className="panel" aria-labelledby="h-hit">
        <div className="panel-h">
          <h2 id="h-hit">Hitos</h2>
          <span className="meta">
            {plural(view.milestones.length, 'hito', 'hitos')} · {plural(done, 'completado', 'completados')} ·{' '}
            {late === 0 ? 'ninguno con fecha pasada' : `${String(late)} con fecha pasada`}
          </span>
          {view.milestones.length === 0 ? null : (
            <AddRowButton label="Agregar hito" onClick={() => editor.openRow('new')} />
          )}
        </div>
        {view.milestones.length === 0 ? (
          <EmptyList
            text="Sin hitos todavía. Un hito es una entrega con fecha y criterio de aceptación; los no completados con fecha pasada ponen la señal de hitos en Atención."
            label="Agregar hito"
            onAdd={() => editor.openRow('new')}
          />
        ) : (
          <>
            <div className="tablewrap">
              <table className="data stackable">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Hito</th>
                    <th>Responsable</th>
                    <SortTh
                      label="Fecha"
                      order={order}
                      onToggle={() => setOrder(order === 'asc' ? 'desc' : 'asc')}
                      right
                    />
                    <th>Estado</th>
                    <th>
                      <span className="vh">Acciones</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ m, i }) => (
                    <tr key={i}>
                      <td style={{ width: 64 }}>
                        <span className="mono">{m.milestoneId}</span>
                      </td>
                      <td className="cut">
                        <RowLink onClick={() => editor.openRow(i)}>{m.name}</RowLink>
                        {m.acceptanceCriteria === null ? null : <small>{m.acceptanceCriteria}</small>}
                      </td>
                      <td className="l2" data-label="Responsable">
                        {m.owner}
                      </td>
                      <td className="r l2" data-label="Fecha">
                        {m.date}
                        {isLate(m, today) ? (
                          <small style={{ color: 'var(--warn)' }}>Fecha pasada</small>
                        ) : null}
                      </td>
                      <td>
                        <StatusCell status={m.status} />
                      </td>
                      <td className="r">
                        <button
                          className="btn small ghost"
                          type="button"
                          aria-label={`Quitar el hito ${m.milestoneId ?? m.name}`}
                          onClick={() => {
                            setRemovedName(null);
                            setRemoveFailure(null);
                            setRemoving(i);
                          }}
                        >
                          Quitar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <AddBar
              message="Cada hito se guarda desde su editor."
              label="Agregar hito"
              onAdd={() => editor.openRow('new')}
            />
          </>
        )}
      </section>
      {editor.open ? (
        <EditorDialog
          editor={editor}
          title={editor.isNew ? 'Agregar hito' : `Editar ${f.milestoneId || 'hito'}`}
          sub={editor.isNew ? null : f.name}
          saveLabel={`Guardar ${f.milestoneId || 'hito'}`}
        >
          <div className="form">
            <TextField id="m-id" label="ID" {...set('milestoneId')} />
            <TextField id="m-name" label="Hito" {...set('name')} />
            <TextField id="m-owner" kind="name" label="Responsable" {...set('owner')} />
            <TextField id="m-date" label="Fecha" type="date" {...set('date')} />
            <SelectField
              id="m-status"
              label="Estado"
              options={MILESTONE_STATUSES}
              empty="Sin estado"
              {...set('status')}
            />
            <TextAreaField id="m-crit" label="Criterio de aceptación" wide {...set('acceptanceCriteria')} />
            {signal !== undefined && signal.computed ? (
              <Live>
                Señal de hitos del proyecto: <HealthPill status={signal.status} /> {signal.reason}.
              </Live>
            ) : null}
          </div>
        </EditorDialog>
      ) : null}
      {removing === null ? null : (
        <Dialog
          title="Quitar hito"
          onClose={() => setRemoving(null)}
          describedBy="t-quitar-hito"
          foot={
            <>
              <button className="btn" type="button" autoFocus onClick={() => setRemoving(null)}>
                No, conservarlo
              </button>
              <button className="btn" type="button" disabled={removeBusy} onClick={() => void remove()}>
                Sí, quitar el hito
              </button>
            </>
          }
        >
          <p id="t-quitar-hito">
            ¿Quitar el hito «{view.milestones[removing]?.name ?? ''}»? Esta acción no se puede deshacer.
          </p>
          {removeFailure === null ? null : (
            <p className="err" role="alert">
              {removeFailure}
            </p>
          )}
        </Dialog>
      )}
    </>
  );
}
