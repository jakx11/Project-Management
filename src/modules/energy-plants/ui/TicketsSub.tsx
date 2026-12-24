import { Pill } from '../../../renderer/ui/Pill';
import { longDate } from '../../../renderer/ui/format';
import { CATALOG } from '../domain/catalog';
import { ticketState } from '../domain/rules';
import { LIMITS } from '../domain/schema';
import type { Ticket } from '../domain/types';
import type { SubProps } from './Levantamiento';
import { RowList } from './row-list';

// «Tickets técnicos» (CA-12): la estructura oficial, con «¿Completo?» y lo que falta.

const blank = (): Ticket => ({
  esferaId: null,
  date: null,
  requester: null,
  reason: null,
  ipFrom: null,
  ipTo: null,
  network: null,
  ports: null,
  info: null,
  status: null,
  attendedOn: null,
  assignee: null,
  vendor: null,
});

const { tic } = CATALOG;

function Completeness({ ticket }: { ticket: Ticket }) {
  const state = ticketState(ticket);
  if (state === null) return <span className="muted">Sin datos</span>;
  return state.complete ? (
    <Pill tone="good" glyph={false}>
      ✔ Completo
    </Pill>
  ) : (
    <Pill tone="warn">Falta: {state.missing.join(', ')}</Pill>
  );
}

export function TicketsSub({ editor }: SubProps) {
  return (
    <RowList
      editor={editor}
      list="tickets"
      label="Tickets técnicos"
      noun="ticket"
      nouns="tickets"
      max={LIMITS.tickets}
      nameOf={(r) => r.esferaId}
      blank={blank}
      columns={[
        { head: 'ID en Esfera', cell: (r) => <span className="mono">{r.esferaId}</span> },
        { head: 'Fecha', cell: (r) => (r.date === null ? 'Sin fecha' : longDate(r.date)) },
        { head: 'Razón', cell: (r) => <div className="plant-req">{r.reason}</div> },
        { head: 'Estado', cell: (r) => r.status ?? 'Sin definir' },
        {
          head: '¿Completo?',
          tip: 'Pide ID, razón, IP origen y destino, red, puertos y, si es externo, el proveedor.',
          cell: (r) => <Completeness ticket={r} />,
        },
      ]}
      details={(r, f) => (
        <>
          {f.text('esferaId', 'ID en Esfera', 'Número del ticket en Esfera.')}
          {f.text('date', 'Fecha', 'Cuándo se pidió.', { kind: 'date' })}
          {f.text('requester', 'Solicitante', 'Quién lo pide. Solo nombres.', { kind: 'name' })}
          {f.text('reason', 'Razón', 'Para qué se pide.', { kind: 'area', wide: true })}
          {f.text('ipFrom', 'IP origen', 'Dirección o rango de origen.')}
          {f.text('ipTo', 'IP destino', 'Dirección o rango de destino.')}
          {f.select('network', 'Red', 'Red afectada.', tic.redes)}
          {f.text('ports', 'Puertos', 'Puertos y protocolos, por ejemplo 443/TCP.')}
          {f.text('info', 'Información adicional', 'Lo que ayude a atenderlo.', { kind: 'area', wide: true })}
          {f.select('status', 'Estado', 'Cómo va el ticket.', tic.estado)}
          {f.text('attendedOn', 'Fecha de atención', 'Cuándo se atendió.', { kind: 'date' })}
          <label className="field">
            <span className="label">Encargado</span>
            <select
              className="input"
              aria-label="Encargado"
              value={r.assignee ?? ''}
              onChange={(e) => {
                const assignee = e.target.value === '' ? null : e.target.value;
                // El proveedor solo existe si es externo: no se guarda un dato que no se ve.
                f.set(assignee === 'Externo' ? { assignee } : { assignee, vendor: null });
              }}
              onBlur={editor.flush}
            >
              <option value="">Sin definir</option>
              {tic.enc.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </label>
          {r.assignee === 'Externo' ? f.text('vendor', 'Proveedor', 'Empresa externa que lo atiende.') : null}
        </>
      )}
    />
  );
}
