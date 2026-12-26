import { useState } from 'react';
import type { Client, ProjectView } from '../../../renderer/api';
import { Pill } from '../../../renderer/ui/Pill';
import { riskLevel, type RiskAssessment, type RiskLevel } from '../domain/risk';
import { ANCHOR_LABELS, ANCHORS, type AnchorName, type Rating } from '../domain/types';
import { RateField, SelectField, TextAreaField, TextField } from '../../../renderer/ui/fields';
import { AddBar, Dash, EmptyList, Live, plural, RowLink, SortTh } from './list-parts';
import { DraftNotice, EditorDialog, SavedNotice, useRowEditor } from './row-editor';
import { RAID_TITLE } from './section-kit';
import {
  ANCHOR_OPTIONS,
  blankRaid,
  EMPTY_RAID,
  formToRaid,
  RAID_LABELS,
  RAID_STATUSES,
  RAID_TYPES,
  raidToForm,
} from './row-forms';
import { AddRowButton, RowActions } from '../../../renderer/ui/row-kit';

// RAID (boceto captura.html #raid, #raid-editar, #raid-borrador; CA-09, CA-10, CA-16). Riesgo, Incidencia,
// Dependencia y Supuesto se puntúan igual: probabilidad × impacto, y un ancla afectada da Alto sin importar el
// puntaje. El nivel y a quién se escala salen del dominio, en la tabla y en vivo mientras se edita.

function RiskPill({ level }: { level: RiskLevel | null }) {
  if (level === 'Alto') return <Pill tone="crit">Alto</Pill>;
  if (level === 'Medio') return <Pill tone="warn">Medio</Pill>;
  if (level === 'Bajo')
    return (
      <Pill tone="neutral" glyph={false}>
        Bajo
      </Pill>
    );
  return <Pill tone="neutral">Sin nivel</Pill>;
}

const asRating = (s: string): Rating => {
  const n = Number(s);
  return Number.isInteger(n) && n >= 1 && n <= 5 ? (n as Rating) : null;
};

function why(a: RiskAssessment, anchor: AnchorName | null): string {
  if (anchor !== null) return `Alto por ancla ${ANCHOR_LABELS[anchor]}`;
  return a.escalation.join('; ');
}

export function RaidForm({
  client,
  view,
  onSaved,
}: {
  client: Client;
  view: ProjectView;
  onSaved: (view: ProjectView) => void;
}) {
  const editor = useRowEditor(
    client,
    view,
    {
      section: 'raid',
      rows: view.raid,
      empty: EMPTY_RAID,
      blank: () => blankRaid(view.raid),
      toForm: raidToForm,
      toRow: formToRaid,
      labels: RAID_LABELS,
      idOf: (f) => f.itemId || f.description,
      idField: 'itemId',
      rowId: (r) => r.itemId,
    },
    onSaved,
  );
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');
  const c = view.computed.classification;
  const projectLevel = c.kind === 'classified' ? c.level : null;

  const assessed = view.raid.map((r, i) => ({ r, i, a: riskLevel(r, projectLevel) }));
  const rank = (level: RiskLevel | null): number =>
    level === 'Alto' ? 2 : level === 'Medio' ? 1 : level === 'Bajo' ? 0 : -1;
  // Primero las abiertas; por rango del nivel (Alto > Medio > Bajo) y, a igual nivel, por puntaje.
  const rows = [...assessed].sort(
    (x, y) =>
      Number(x.r.status === 'Cerrado') - Number(y.r.status === 'Cerrado') ||
      (rank(y.a.level) - rank(x.a.level) || (y.a.score ?? -1) - (x.a.score ?? -1)) *
        (order === 'desc' ? 1 : -1),
  );
  const open = view.raid.filter((r) => r.status !== 'Cerrado').length;
  const signal = view.computed.health.signals.find((s) => s.name === 'Riesgos');

  const f = editor.fields;
  const set = (key: keyof typeof f & string) => ({
    value: f[key] ?? '',
    onChange: (value: string) => editor.setField(key, value),
    onBlur: editor.blur,
    error: editor.errors[key],
  });
  const rate = (key: 'probability' | 'impact', id: string, label: string) => ({
    id,
    label,
    value: asRating(f[key]),
    onChange: (value: Rating) => editor.setField(key, value === null ? '' : String(value)),
    onBlur: editor.blur,
    error: editor.errors[key],
  });

  const anchor = ANCHORS.find((a) => a === f.affectedAnchor) ?? null;
  const live = riskLevel(
    { probability: asRating(f.probability), impact: asRating(f.impact), affectedAnchor: anchor },
    projectLevel,
  );

  return (
    <>
      <DraftNotice editor={editor} />
      <SavedNotice show={editor.saved} text="La fila se guardó y el proyecto se recalculó." />
      <section className="panel" aria-labelledby="h-raid-t">
        <div className="panel-h">
          <h2 id="h-raid-t">{RAID_TITLE}</h2>
          <span className="meta">
            {plural(view.raid.length, 'fila', 'filas')} · {plural(open, 'sin cerrar', 'sin cerrar')}
            {signal !== undefined && signal.computed ? ` · señal de riesgos ${signal.status}` : ''}
          </span>
          {view.raid.length === 0 ? null : (
            <AddRowButton label="Agregar fila" onClick={() => editor.openRow('new')} />
          )}
        </div>
        {view.raid.length === 0 ? (
          <EmptyList
            text="Sin filas RAID todavía. Registre riesgos, incidencias, dependencias y supuestos: un riesgo Medio sin cerrar pone la salud en Atención y uno Alto, en Crítico."
            label="Agregar fila"
            onAdd={() => editor.openRow('new')}
          />
        ) : (
          <>
            <div className="tablewrap">
              <table className="data stackable">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Tipo</th>
                    <th>Descripción</th>
                    <th className="r">P × I</th>
                    <SortTh
                      label="Nivel"
                      order={order}
                      onToggle={() => setOrder(order === 'asc' ? 'desc' : 'asc')}
                    />
                    <th>Estado</th>
                    <th>
                      <span className="vh">Acciones</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ r, i, a }) => {
                    const closed = r.status === 'Cerrado';
                    return (
                      <tr key={i}>
                        <td style={{ width: 64 }}>
                          <span className="mono">{r.itemId}</span>
                        </td>
                        <td className="l2" data-label="Tipo" style={{ width: 110 }}>
                          {r.type}
                        </td>
                        <td className="cut">
                          <RowLink onClick={() => editor.openRow(i)}>{r.description}</RowLink>
                          {r.owner === null ? null : <small>{r.owner}</small>}
                        </td>
                        <td className="r l2" data-label="P × I" style={{ width: 96 }}>
                          {a.score === null ? (
                            <Dash />
                          ) : (
                            <>
                              {r.probability} × {r.impact} ={' '}
                              <strong style={{ fontWeight: 500 }}>{a.score}</strong>
                            </>
                          )}
                        </td>
                        <td style={{ width: 190 }}>
                          {closed ? (
                            <span className="muted">{a.level ?? 'Sin nivel'}</span>
                          ) : (
                            <RiskPill level={a.level} />
                          )}
                          <small>
                            {closed ? 'Cerrado: no cuenta para la salud' : why(a, r.affectedAnchor)}
                          </small>
                        </td>
                        <td className="l2" data-label="Estado" style={{ width: 120 }}>
                          {r.status ?? 'Sin estado'}
                        </td>
                        <td className="r">
                          <RowActions what={`fila ${r.itemId}`} onEdit={() => editor.openRow(i)} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <AddBar
              message="Cada fila se guarda desde su editor. Riesgo, Incidencia, Dependencia y Supuesto se puntúan igual."
              label="Agregar fila"
              onAdd={() => editor.openRow('new')}
            />
          </>
        )}
      </section>
      {editor.open ? (
        <EditorDialog
          editor={editor}
          title={editor.isNew ? 'Agregar fila' : `Editar ${f.itemId || 'fila'}`}
          sub={editor.isNew ? null : f.description}
          saveLabel={`Guardar ${f.itemId || 'fila'}`}
        >
          <div className="form">
            <SelectField id="r-tipo" label="Tipo" options={RAID_TYPES} {...set('type')} />
            <SelectField
              id="r-estado"
              label="Estado"
              options={RAID_STATUSES}
              empty="Sin estado"
              {...set('status')}
            />
            <TextField id="r-id" label="ID" required {...set('itemId')} />
            <TextField id="r-desc" label="Descripción" required wide {...set('description')} />
            <RateField {...rate('probability', 'r-prob', 'Probabilidad')} />
            <RateField {...rate('impact', 'r-imp', 'Impacto')} />
            <SelectField
              id="r-ancla"
              label="Ancla afectada"
              options={ANCHOR_OPTIONS}
              hint="Con un ancla, el nivel es Alto sin importar el puntaje."
              {...set('affectedAnchor')}
            />
            <TextField id="r-resp" kind="name" label="Responsable" {...set('owner')} />
            <Live>
              {live.level === null ? (
                'Califique probabilidad e impacto, o marque un ancla afectada, para ver el nivel.'
              ) : (
                <>
                  {live.score === null ? null : (
                    <strong>
                      {f.probability} × {f.impact} = {live.score}
                    </strong>
                  )}{' '}
                  → <RiskPill level={live.level} />{' '}
                  {f.status === 'Cerrado' ? (
                    'Cerrado: no cuenta para la salud ni se escala.'
                  ) : (
                    <>
                      {live.escalation.join('. ')}.{' '}
                      {anchor === null
                        ? 'Si marca un ancla afectada, pasa a Alto.'
                        : `Lo eleva el ancla ${ANCHOR_LABELS[anchor]}.`}
                    </>
                  )}
                </>
              )}
            </Live>
            <TextAreaField id="r-mit" label="Mitigación" wide {...set('mitigation')} />
            <TextField id="r-trig" label="Evento disparador" {...set('triggerEvent')} />
            <TextField id="r-cont" label="Contingencia" {...set('contingency')} />
            <TextField id="r-rev" label="Fecha de revisión" type="date" {...set('reviewDate')} />
          </div>
        </EditorDialog>
      ) : null}
    </>
  );
}
