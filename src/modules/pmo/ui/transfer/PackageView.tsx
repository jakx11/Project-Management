import { useMemo, useState } from 'react';
import { Dialog } from '../../../../renderer/ui/Dialog';
import { Pill } from '../../../../renderer/ui/Pill';
import {
  addGroup,
  addPoint,
  nextId,
  removeGroup,
  removePoint,
  renameGroup,
  renumberPoints,
} from '../../transfer/edit';
import { TEXTS } from '../../transfer/texts';
import { POINT_STATUSES, type Point, type PointStatus, type TransferData } from '../../transfer/types';
import { transferIssues } from '../../transfer/validate';
import { GroupsDialog, type GroupsResult } from './GroupsDialog';
import { PointDialog, STATUS_LABELS, type PointErrors, type PointField } from './PointDialog';
import type { TransferViewProps } from './view-props';
import './PackageView.css';
import { AddRowButton, RowActions } from '../../../../renderer/ui/row-kit';

// Paquete de verificación (T430; boceto 10–15, 42, 43; D4, D13): lista con filtros, estado desde la lista, editor de
// punto, grupos y quitar con confirmación. Toda la edición estructural pasa por `edit.ts`, que renumera los puntos.

interface Filters {
  q: string;
  group: string;
  status: '' | PointStatus;
  criticalOnly: boolean;
}
const NO_FILTERS: Filters = { q: '', group: '', status: '', criticalOnly: false };

type Layer =
  | null
  | { kind: 'edit'; pointId: string }
  | { kind: 'add' }
  | { kind: 'remove'; pointId: string }
  | { kind: 'groups' };

const FIELDS: readonly PointField[] = [
  'groupId',
  'text',
  'owner',
  'phaseId',
  'date',
  'evidence',
  'notes',
  'suggestedFolder',
];

/** Pone el punto editado en su sitio (o lo agrega con el siguiente ID libre). */
function place(t: TransferData, draft: Point, isNew: boolean): TransferData {
  if (!isNew) return { ...t, points: t.points.map((p) => (p.pointId === draft.pointId ? draft : p)) };
  const { t: next, pointId } = addPoint(t, draft.groupId);
  return {
    ...next,
    points: next.points.map((p) =>
      p.pointId === pointId ? { ...draft, pointId, isFinalActPoint: false } : p,
    ),
  };
}

function pointErrors(candidate: TransferData, pointId: string): PointErrors {
  const index = candidate.points.findIndex((p) => p.pointId === pointId);
  const out: PointErrors = {};
  for (const issue of transferIssues(candidate)) {
    const m = new RegExp(`^points\\[${String(index)}\\]\\.(\\w+)$`).exec(issue.path);
    const field = m?.[1] as PointField | undefined;
    if (field !== undefined && FIELDS.includes(field) && out[field] === undefined) out[field] = issue.message;
  }
  return out;
}

function applyGroups(t: TransferData, r: GroupsResult): TransferData {
  let out = t;
  for (const g of r.renamed) out = renameGroup(out, g.groupId, g.name);
  for (const id of r.removed) {
    const res = removeGroup(out, id);
    if (!('error' in res)) out = res;
  }
  for (const name of r.added) out = addGroup(out, name);
  return out;
}

export function PackageView({ transfer, summary, readOnly, edit }: TransferViewProps) {
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [layer, setLayer] = useState<Layer>(null);
  const close = () => setLayer(null);

  const groupName = useMemo(
    () => new Map(transfer.groups.map((g) => [g.groupId, g.name])),
    [transfer.groups],
  );
  const group = groupName.has(filters.group) ? filters.group : '';
  const q = filters.q.trim().toLowerCase();
  const visible = transfer.points.filter(
    (p) =>
      (group === '' || p.groupId === group) &&
      (filters.status === '' || p.status === filters.status) &&
      (!filters.criticalOnly || p.critical) &&
      (q === '' ||
        p.pointId.toLowerCase().includes(q) ||
        p.text.toLowerCase().includes(q) ||
        (p.owner ?? '').toLowerCase().includes(q)),
  );
  const filtered = filters.q !== '' || group !== '' || filters.status !== '' || filters.criticalOnly;
  const setStatus = (pointId: string, status: PointStatus) =>
    edit((t) => ({ ...t, points: t.points.map((p) => (p.pointId === pointId ? { ...p, status } : p)) }));

  const sections = transfer.groups
    .map((g) => ({ g, rows: visible.filter((p) => p.groupId === g.groupId) }))
    .filter((s) => s.rows.length > 0);
  const progress = new Map(summary.byGroup.map((b) => [b.id, b]));

  const target =
    layer !== null && layer.kind !== 'add' && layer.kind !== 'groups'
      ? transfer.points.find((p) => p.pointId === layer.pointId)
      : undefined;

  const newPoint = (): Point => ({
    pointId: nextId(transfer, 'point').id,
    groupId: group !== '' ? group : (transfer.groups[0]?.groupId ?? ''),
    text: '',
    critical: false,
    owner: null,
    phaseId: null,
    status: 'pendiente',
    date: null,
    evidence: null,
    notes: null,
    suggestedFolder: null,
    isFinalActPoint: false,
  });

  const apply = (draft: Point, isNew: boolean): PointErrors => {
    const errors = pointErrors(
      place(transfer, draft, isNew),
      isNew ? nextId(transfer, 'point').id : draft.pointId,
    );
    if (Object.keys(errors).length > 0) return errors;
    // Agregar o cambiar de grupo mueve el punto en la lista: se renumera.
    const moved =
      isNew || transfer.points.some((p) => p.pointId === draft.pointId && p.groupId !== draft.groupId);
    edit((t) => (moved ? renumberPoints(place(t, draft, isNew)) : place(t, draft, isNew)));
    close();
    return {};
  };

  const applyGroupsChecked = (r: GroupsResult): Record<string, string> => {
    const next = applyGroups(transfer, r);
    const errors: Record<string, string> = {};
    for (const issue of transferIssues(next)) {
      const m = /^groups\[(\d+)\]\.name$/.exec(issue.path);
      const g = m === null ? undefined : next.groups[Number(m[1])];
      if (g === undefined) continue;
      const isNewRow = !transfer.groups.some((x) => x.groupId === g.groupId);
      errors[isNewRow ? `new:${g.name}` : g.groupId] = issue.message;
    }
    if (Object.keys(errors).length > 0) return errors;
    edit((t) => renumberPoints(applyGroups(t, r)));
    close();
    return {};
  };

  return (
    <section className="panel tc-pkg" aria-labelledby="h-paq" data-readonly={readOnly}>
      <div className="panel-h">
        <h2 id="h-paq">{TEXTS.t073}</h2>
        <div className="tc-right">
          <span
            className="meta"
            role="status"
          >{`${String(visible.length)} de ${String(transfer.points.length)} puntos`}</span>
          <button
            className="btn small"
            type="button"
            disabled={readOnly}
            onClick={() => setLayer({ kind: 'groups' })}
          >
            {TEXTS.t075}
          </button>
          <AddRowButton
            label={TEXTS.t076}
            disabled={readOnly || transfer.groups.length === 0}
            onClick={() => setLayer({ kind: 'add' })}
          />
        </div>
      </div>

      <form className="tc-fbar" aria-label="Filtros de la verificación" onSubmit={(e) => e.preventDefault()}>
        <div className="field grow">
          <label htmlFor="p-q">Buscar</label>
          <input
            className="input"
            id="p-q"
            type="search"
            value={filters.q}
            placeholder="ID, punto o responsable"
            autoComplete="off"
            onChange={(e) => setFilters({ ...filters, q: e.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor="p-g">Grupo</label>
          <select
            className="input"
            id="p-g"
            value={group}
            onChange={(e) => setFilters({ ...filters, group: e.target.value })}
          >
            <option value="">Todos los grupos</option>
            {transfer.groups.map((g) => (
              <option key={g.groupId} value={g.groupId}>
                {g.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="p-st">Estado</label>
          <select
            className="input"
            id="p-st"
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value as Filters['status'] })}
          >
            <option value="">Todos</option>
            {POINT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
        <label className="tc-chk">
          <input
            type="checkbox"
            checked={filters.criticalOnly}
            onChange={(e) => setFilters({ ...filters, criticalOnly: e.target.checked })}
          />
          Solo críticos
        </label>
        <div className="tail">
          <button
            className="btn ghost small"
            type="button"
            disabled={!filtered}
            onClick={() => setFilters(NO_FILTERS)}
          >
            {TEXTS.t080}
          </button>
        </div>
      </form>

      <div className="tablewrap free">
        <table className="data stackable" aria-labelledby="h-paq">
          <thead>
            <tr>
              <th scope="col">ID</th>
              <th scope="col">Punto de verificación</th>
              <th scope="col">Crítico</th>
              <th scope="col">Estado</th>
              <th scope="col">Fecha</th>
              <th scope="col">Evidencia</th>
              <th scope="col">
                <span className="sr">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td colSpan={7}>
                  <div className="empty">
                    <p>{TEXTS.t079}</p>
                    <div className="actions">
                      <button className="btn" type="button" onClick={() => setFilters(NO_FILTERS)}>
                        {TEXTS.t080}
                      </button>
                    </div>
                  </div>
                </td>
              </tr>
            ) : (
              sections.map(({ g, rows }) => {
                const b = progress.get(g.groupId);
                return [
                  <tr className="tc-gh" key={g.groupId}>
                    <th scope="colgroup" colSpan={7}>
                      {g.name}
                      {b === undefined ? null : (
                        <span className="meta">{`${String(b.done)} de ${String(b.active)} cumplidos`}</span>
                      )}
                    </th>
                  </tr>,
                  ...rows.map((p) => (
                    <tr
                      key={p.pointId}
                      id={`pt-${p.pointId}`}
                      className={p.status === 'cumplido' ? 'tc-done' : p.status === 'na' ? 'tc-na' : ''}
                    >
                      <td style={{ width: 60 }}>
                        <span className="mono">{p.pointId}</span>
                      </td>
                      <td>
                        {p.text}
                        {p.owner === null ? null : <small>{p.owner}</small>}
                      </td>
                      <td data-label="Crítico">
                        {p.critical ? (
                          <Pill tone="acc" glyph={false}>
                            <span aria-hidden="true">★ </span>Crítico
                          </Pill>
                        ) : (
                          <span className="muted">No</span>
                        )}
                      </td>
                      <td data-label="Estado">
                        <span className="tc-stl">
                          {p.status === 'cumplido' ? <span aria-hidden="true">☑</span> : null}
                          {STATUS_LABELS[p.status]}
                        </span>
                        <select
                          className="input tc-st"
                          aria-label={`Estado de ${p.pointId}`}
                          value={p.status}
                          disabled={readOnly}
                          onChange={(e) => setStatus(p.pointId, e.target.value as PointStatus)}
                        >
                          {POINT_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {STATUS_LABELS[s]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="nw" data-label="Fecha">
                        {p.date ?? <span className="muted">Sin fecha</span>}
                      </td>
                      <td data-label="Evidencia">
                        {p.evidence ?? <span className="muted">Sin evidencia</span>}
                      </td>
                      <td>
                        <RowActions
                          what={`punto ${p.pointId}`}
                          disabled={readOnly}
                          onEdit={() => setLayer({ kind: 'edit', pointId: p.pointId })}
                          onRemove={() => setLayer({ kind: 'remove', pointId: p.pointId })}
                        />
                      </td>
                    </tr>
                  )),
                ];
              })
            )}
          </tbody>
        </table>
      </div>
      {visible.length === 0 ? null : (
        <div className="add-row-foot">
          <AddRowButton
            label={TEXTS.t076}
            disabled={readOnly || transfer.groups.length === 0}
            onClick={() => setLayer({ kind: 'add' })}
          />
        </div>
      )}

      {layer?.kind === 'add' ? (
        <PointDialog
          key="add"
          point={newPoint()}
          isNew
          groups={transfer.groups}
          phases={transfer.phases}
          onApply={(draft) => apply(draft, true)}
          onRemove={close}
          onClose={close}
        />
      ) : null}
      {layer?.kind === 'edit' && target !== undefined ? (
        <PointDialog
          key={`edit-${target.pointId}`}
          point={target}
          isNew={false}
          groups={transfer.groups}
          phases={transfer.phases}
          onApply={(draft) => apply(draft, false)}
          onRemove={() => setLayer({ kind: 'remove', pointId: target.pointId })}
          onClose={close}
        />
      ) : null}
      {layer?.kind === 'remove' && target !== undefined ? (
        <Dialog
          key="remove"
          title={`¿Quitar el punto ${target.pointId}?`}
          describedBy="pt-rm-d"
          onClose={() => setLayer({ kind: 'edit', pointId: target.pointId })}
          foot={
            <>
              <button
                className="btn"
                type="button"
                onClick={() => setLayer({ kind: 'edit', pointId: target.pointId })}
              >
                Cancelar
              </button>
              <button
                className="btn danger"
                type="button"
                onClick={() => {
                  edit((t) => removePoint(t, target.pointId));
                  close();
                }}
              >
                {`Quitar punto ${target.pointId}`}
              </button>
            </>
          }
        >
          <p className="sub" id="pt-rm-d">
            {`${target.text} Los puntos siguientes cambian de número: un Excel o un acta anteriores no coincidirán.`}
          </p>
        </Dialog>
      ) : null}
      {layer?.kind === 'groups' ? (
        <GroupsDialog
          groups={transfer.groups}
          pointCount={(id) => transfer.points.filter((p) => p.groupId === id).length}
          onApply={applyGroupsChecked}
          onClose={close}
        />
      ) : null}
    </section>
  );
}
