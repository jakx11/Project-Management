import type { Client, ProjectView } from '../../../renderer/api';
import { HealthPill, Pill } from '../../../renderer/ui/Pill';
import { health } from '../domain/health';
import type { TestRecord } from '../model';
import { SelectField, TextAreaField, TextField } from '../../../renderer/ui/fields';
import { AddBar, Dash, EmptyList, Live, plural, RowLink } from './list-parts';
import { DraftNotice, EditorDialog, SavedNotice, useRowEditor } from './row-editor';
import {
  blankTest,
  EMPTY_TEST,
  formToTest,
  SEVERITIES,
  TEST_LABELS,
  TEST_RESULTS,
  testToForm,
} from './row-forms';
import { AddRowButton, RowActions } from '../../../renderer/ui/row-kit';

// Pruebas (boceto captura.html #pruebas; CA-13, CA-16). Una prueba «No pasa» de severidad Crítica o Alta pone la
// calidad en Crítico; el editor muestra en vivo cómo queda la señal de calidad del proyecto.

function ResultPill({ result }: { result: TestRecord['result'] }) {
  if (result === 'Pasa') return <Pill tone="good">Pasa</Pill>;
  if (result === 'No pasa') return <Pill tone="crit">No pasa</Pill>;
  return <Pill tone="neutral">{result ?? 'Sin resultado'}</Pill>;
}

export function TestsForm({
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
      section: 'tests',
      rows: view.tests,
      empty: EMPTY_TEST,
      blank: () => blankTest(view.tests),
      toForm: testToForm,
      toRow: formToTest,
      labels: TEST_LABELS,
      idOf: (f) => f.testId || f.name,
      idField: 'testId',
      rowId: (r) => r.testId,
    },
    onSaved,
  );
  const f = editor.fields;
  const set = (key: keyof typeof f & string) => ({
    value: f[key] ?? '',
    onChange: (value: string) => editor.setField(key, value),
    onBlur: editor.blur,
    error: editor.errors[key],
  });
  const quality = view.computed.health.signals.find((s) => s.name === 'Calidad');

  // La señal de calidad del proyecto con la prueba tal como está en el editor.
  // La vista previa no espera a que haya nombre.
  const draftRow = formToTest({ ...f, name: f.name.trim() || '(sin nombre)' });
  const preview = [...view.tests];
  if (draftRow.ok) preview[editor.at] = draftRow.row;
  const liveSignal = health(
    {
      phase: view.general.phase,
      risks: [],
      milestones: [],
      tests: preview.map((t) => ({ result: t.result ?? 'Pendiente', severity: t.severity })),
      approvedBudgetUsd: null,
      executedBudgetUsd: null,
      scheduleProgressPct: null,
    },
    today,
  ).signals.find((s) => s.name === 'Calidad');

  return (
    <>
      <DraftNotice editor={editor} />
      <SavedNotice show={editor.saved} text="La prueba se guardó y el proyecto se recalculó." />
      <section className="panel" aria-labelledby="h-pru">
        <div className="panel-h">
          <h2 id="h-pru">Pruebas</h2>
          <span className="meta">
            {plural(view.tests.length, 'prueba', 'pruebas')}
            {quality !== undefined && quality.computed ? ` · señal de calidad ${quality.status}` : ''}
          </span>
          {view.tests.length === 0 ? null : (
            <AddRowButton label="Agregar prueba" onClick={() => editor.openRow('new')} />
          )}
        </div>
        {view.tests.length === 0 ? (
          <EmptyList
            text="Sin pruebas todavía. En este proyecto se esperan desde Ejecución (PC4); una prueba «Pendiente» en Despliegue pone la calidad en Atención."
            label="Agregar prueba"
            onAdd={() => editor.openRow('new')}
          />
        ) : (
          <>
            <div className="tablewrap">
              <table className="data stackable">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Prueba</th>
                    <th>Resultado</th>
                    <th>Severidad</th>
                    <th className="r">Fecha programada</th>
                    <th className="r">Fecha de ejecución</th>
                    <th>Comentario</th>
                    <th>
                      <span className="vh">Acciones</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {view.tests.map((t, i) => (
                    <tr key={i}>
                      <td style={{ width: 64 }}>
                        <span className="mono">{t.testId}</span>
                      </td>
                      <td className="cut">
                        <RowLink onClick={() => editor.openRow(i)}>{t.name}</RowLink>
                      </td>
                      <td>
                        <ResultPill result={t.result} />
                      </td>
                      <td className="l2" data-label="Severidad">
                        {t.severity ?? <Dash />}
                      </td>
                      <td className="r l2 nw" data-label="Fecha programada">
                        {t.scheduledDate ?? <Dash />}
                      </td>
                      <td className="r l2 nw" data-label="Fecha de ejecución">
                        {t.executedDate ?? <Dash />}
                      </td>
                      <td className="cut l2" data-label="Comentario">
                        {t.comment}
                      </td>
                      <td className="r">
                        <RowActions what={`prueba ${t.testId}`} onEdit={() => editor.openRow(i)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <AddBar
              message="Cada prueba se guarda desde su editor."
              label="Agregar prueba"
              onAdd={() => editor.openRow('new')}
            />
          </>
        )}
      </section>
      {editor.open ? (
        <EditorDialog
          editor={editor}
          title={editor.isNew ? 'Agregar prueba' : `Editar ${f.testId || 'prueba'}`}
          sub={editor.isNew ? null : f.name}
          saveLabel={`Guardar ${f.testId || 'prueba'}`}
        >
          <div className="form">
            <TextField id="t-id" label="ID" required {...set('testId')} />
            <TextField id="t-name" label="Prueba" required {...set('name')} />
            <SelectField
              id="t-res"
              label="Resultado"
              options={TEST_RESULTS}
              empty="Sin resultado"
              {...set('result')}
            />
            <SelectField
              id="t-sev"
              label="Severidad si falla"
              options={SEVERITIES}
              empty="Sin severidad"
              {...set('severity')}
            />
            <TextField id="t-prog" label="Fecha programada" type="date" {...set('scheduledDate')} />
            <TextField id="t-ejec" label="Fecha de ejecución" type="date" {...set('executedDate')} />
            <TextAreaField id="t-com" label="Comentario" wide {...set('comment')} />
            {liveSignal !== undefined && liveSignal.computed ? (
              <Live>
                Calidad del proyecto con esta prueba: <HealthPill status={liveSignal.status} />{' '}
                {liveSignal.reason}.
              </Live>
            ) : null}
          </div>
        </EditorDialog>
      ) : null}
    </>
  );
}
