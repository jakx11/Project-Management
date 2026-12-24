import { useState } from 'react';
import { Pill, type Tone } from '../../../../renderer/ui/Pill';
import type { Glyph } from '../../../../renderer/ui/icons';
import { closePunchItem, nextId } from '../../transfer/edit';
import { TEXTS } from '../../transfer/texts';
import type { PunchItem, PunchSeverity, PunchStatus } from '../../transfer/types';
import { PunchDialog } from './PunchDialog';
import type { TransferViewProps } from './view-props';
import { AddRowButton, RowActions } from '../../../../renderer/ui/row-kit';

// T431 · Pendientes (punch list, boceto 16–18): severidad y estado en texto con glifo; agregar, editar y quitar en
// un diálogo. Los IDs `P-nn` salen de `nextId` (nunca se reutilizan) y cerrar sin fecha toma la de hoy (CT-13).

const SEVERITY: Record<PunchSeverity, [Tone, Glyph]> = {
  Alta: ['crit', 'up'],
  Media: ['warn', 'dia'],
  Baja: ['neutral', 'fill'],
};
const STATUS: Record<PunchStatus, [Tone, Glyph]> = {
  Abierto: ['warn', 'wait'],
  'En proceso': ['acc', 'prog'],
  Cerrado: ['good', 'ok'],
};

const BLANK: Omit<PunchItem, 'itemId'> = {
  description: '',
  severity: 'Media',
  phaseId: null,
  owner: null,
  commitDate: null,
  impact: null,
  status: 'Abierto',
  closeDate: null,
  notes: null,
};

const dash = (label: string) => <span className="muted">{label}</span>;

export function PunchView({ transfer, summary, today, readOnly, edit }: TransferViewProps) {
  const [open, setOpen] = useState<string | 'new' | null>(null);
  const { open: counts, closedPunch } = summary;
  const items = transfer.punchList;
  const current = open === null || open === 'new' ? undefined : items.find((i) => i.itemId === open);
  const nextNumber = String(transfer.counters.punch).padStart(2, '0');

  const apply = (item: PunchItem) => {
    const isNew = open === 'new';
    edit((t) => {
      let id = item.itemId;
      let doc: typeof t;
      if (isNew) {
        const next = nextId(t, 'punch');
        id = next.id;
        doc = { ...next.t, punchList: [...next.t.punchList, { ...item, itemId: id }] };
      } else {
        doc = { ...t, punchList: t.punchList.map((i) => (i.itemId === id ? item : i)) };
      }
      return item.status === 'Cerrado' ? closePunchItem(doc, id, today) : doc;
    });
    setOpen(null);
  };

  const remove = (itemId: string) => {
    edit((t) => ({ ...t, punchList: t.punchList.filter((i) => i.itemId !== itemId) }));
    setOpen(null);
  };

  const phaseName = (id: string | null) => transfer.phases.find((f) => f.phaseId === id)?.name ?? null;

  return (
    <section className="panel" aria-labelledby="h-pen" data-readonly={readOnly}>
      <div className="panel-h">
        <h2 id="h-pen">{TEXTS.t092}</h2>
        <div className="tc-right">
          <span className="meta">{`${String(counts.total)} abiertos · ${String(closedPunch)} cerrados`}</span>
          {readOnly || items.length === 0 ? null : (
            <AddRowButton label={TEXTS.t094} onClick={() => setOpen('new')} />
          )}
        </div>
      </div>
      <p className="tc-sub">
        <span>Severidad Alta = bloquea la firma del acta. </span>
        <span>{`Abiertos: ${String(counts.high)} Alta · ${String(counts.medium)} Media · ${String(counts.low)} Baja.`}</span>
      </p>
      {items.length === 0 ? (
        <div className="empty">
          <p>{TEXTS.t104}</p>
          {readOnly ? null : (
            <div className="actions">
              <AddRowButton label={TEXTS.t094} onClick={() => setOpen('new')} />
            </div>
          )}
        </div>
      ) : (
        <div className="tablewrap free">
          <table className="data stackable" aria-labelledby="h-pen">
            <thead>
              <tr>
                <th scope="col">ID</th>
                <th scope="col">Pendiente</th>
                <th scope="col">Severidad</th>
                <th scope="col">Fase o módulo</th>
                <th scope="col">Responsable</th>
                <th scope="col" className="r">
                  Fecha compromiso
                </th>
                <th scope="col">Estado</th>
                <th scope="col" className="r">
                  Cierre
                </th>
                <th scope="col">
                  <span className="vh">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.itemId} className={i.status === 'Cerrado' ? 'tc-done' : undefined}>
                  <td style={{ width: 60 }}>
                    <span className="mono">{i.itemId}</span>
                  </td>
                  <td className="cut">
                    <button className="rowlink" type="button" onClick={() => setOpen(i.itemId)}>
                      {i.description}
                    </button>
                    {i.impact === null ? null : <small>{i.impact}</small>}
                  </td>
                  <td>
                    <Pill tone={SEVERITY[i.severity][0]} icon={SEVERITY[i.severity][1]}>
                      {i.severity}
                    </Pill>
                  </td>
                  <td className="l2" data-label="Fase">
                    {phaseName(i.phaseId) ?? dash('Sin fase')}
                  </td>
                  <td className="l2" data-label="Responsable">
                    {i.owner ?? dash('Sin responsable')}
                  </td>
                  <td className="r l2 nw" data-label="Compromiso">
                    {i.commitDate ?? dash('Sin fecha')}
                  </td>
                  <td>
                    <Pill tone={STATUS[i.status][0]} icon={STATUS[i.status][1]}>
                      {i.status}
                    </Pill>
                  </td>
                  <td className="r l2 nw" data-label="Cierre">
                    {i.closeDate ?? dash('Sin fecha')}
                  </td>
                  <td className="r">
                    <RowActions
                      what={`pendiente ${i.itemId}`}
                      onEdit={() => setOpen(i.itemId)}
                      onRemove={() => remove(i.itemId)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {readOnly || items.length === 0 ? null : (
        <div className="add-row-foot">
          <AddRowButton label={TEXTS.t094} onClick={() => setOpen('new')} />
        </div>
      )}
      {open === 'new' ? (
        <PunchDialog
          item={{ ...BLANK, itemId: `P-${nextNumber}` }}
          isNew
          phases={transfer.phases}
          today={today}
          readOnly={readOnly}
          onApply={apply}
          onRemove={() => undefined}
          onClose={() => setOpen(null)}
        />
      ) : current === undefined ? null : (
        <PunchDialog
          key={current.itemId}
          item={current}
          isNew={false}
          phases={transfer.phases}
          today={today}
          readOnly={readOnly}
          onApply={apply}
          onRemove={() => remove(current.itemId)}
          onClose={() => setOpen(null)}
        />
      )}
    </section>
  );
}
