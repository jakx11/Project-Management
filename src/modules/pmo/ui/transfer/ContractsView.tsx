import { useState } from 'react';
import { Pill } from '../../../../renderer/ui/Pill';
import { addContract, setMonitoring } from '../../transfer/edit';
import { classifyEnd } from '../../transfer/summary';
import { TEXTS } from '../../transfer/texts';
import { transferIssues, type Issue } from '../../transfer/validate';
import type { Contract, TransferData } from '../../transfer/types';
import { daysBetween } from '../../schedule/dates';
import { ContractDialog } from './ContractDialog';
import type { TransferViewProps } from './view-props';
import { AddRowButton, RowActions } from '../../../../renderer/ui/row-kit';

// T431 · Contratos y servicios (boceto 19–21, D12): pastillas con glifo y texto, resumen con «hoy», y alta, edición
// y baja en un diálogo. Antes de aplicar se valida el documento candidato: con errores no se guarda nada (CT-29).

const SERVICE = 'Servicio con monitoreo';
const dash = (label: string) => <span className="muted">{label}</span>;

function Pills({ c, today }: { c: Contract; today: string }) {
  const kind = classifyEnd(c.end, today);
  const pills = [];
  if (c.end !== null && kind === 'expired')
    pills.push(<Pill key="end" tone="crit">{`Vencido hace ${String(daysBetween(c.end, today))} d`}</Pill>);
  if (c.end !== null && kind === 'dueSoon')
    pills.push(<Pill key="end" tone="warn">{`Vence en ${String(daysBetween(today, c.end))} d`}</Pill>);
  if (c.type === SERVICE && c.deliveryDate !== null && c.monitored !== 'N/A')
    pills.push(
      c.monitored === 'Sí' ? (
        <Pill key="mon" tone="good">
          En monitoreo
        </Pill>
      ) : (
        <Pill key="mon" tone="crit">
          Entregado sin monitoreo
        </Pill>
      ),
    );
  return pills.length === 0 ? dash('Sin alertas') : <>{pills}</>;
}

export function ContractsView({ transfer, summary, today, readOnly, edit }: TransferViewProps) {
  const [open, setOpen] = useState<string | 'new' | null>(null);
  const { total, dueSoon, expired } = summary.contracts;
  const current =
    open === null || open === 'new' ? undefined : transfer.contracts.find((c) => c.contractId === open);
  const nextNumber = String(transfer.counters.contract).padStart(2, '0');

  /** El documento con el contrato aplicado, y la posición del contrato en la lista. */
  const candidate = (c: Contract): { doc: TransferData; index: number } => {
    let doc: TransferData;
    let id = c.contractId;
    if (open === 'new') {
      const added = addContract(transfer, c.type);
      const created = added.contracts[added.contracts.length - 1];
      id = created?.contractId ?? id;
      doc = { ...added, contracts: [...added.contracts.slice(0, -1), { ...c, contractId: id }] };
    } else {
      doc = { ...transfer, contracts: transfer.contracts.map((x) => (x.contractId === id ? c : x)) };
    }
    if (c.type === SERVICE && c.monitored === 'Sí') doc = setMonitoring(doc, id, 'Sí');
    return { doc, index: doc.contracts.findIndex((x) => x.contractId === id) };
  };

  const apply = (c: Contract): Issue[] => {
    const { doc, index } = candidate(c);
    const prefix = `contracts[${String(index)}]`;
    const issues = transferIssues(doc).filter((i) => i.path === prefix || i.path.startsWith(`${prefix}.`));
    if (issues.length > 0) return issues;
    edit(() => doc);
    setOpen(null);
    return [];
  };

  const remove = (contractId: string) => {
    edit((t) => ({ ...t, contracts: t.contracts.filter((c) => c.contractId !== contractId) }));
    setOpen(null);
  };

  return (
    <section className="panel" aria-labelledby="h-con" data-readonly={readOnly}>
      <div className="panel-h">
        <h2 id="h-con">{TEXTS.t105}</h2>
        <div className="tc-right">
          <span className="meta">{`${String(total)} registrados · ${String(dueSoon)} por vencer · ${String(expired)} vencidos`}</span>
          {readOnly ? null : <AddRowButton label={TEXTS.t107} onClick={() => setOpen('new')} />}
        </div>
      </div>
      <p className="tc-sub">{TEXTS.t108.replace('2027-03-01', today)}</p>
      <div className="tablewrap free">
        <table className="data stackable" aria-labelledby="h-con">
          <thead>
            <tr>
              <th scope="col">ID</th>
              <th scope="col">Equipo o servicio</th>
              <th scope="col" className="r">
                Inicio → Fin
              </th>
              <th scope="col">SLA y contacto 24/7</th>
              <th scope="col">Estado</th>
              <th scope="col">
                <span className="vh">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {transfer.contracts.map((c) => (
              <tr key={c.contractId}>
                <td style={{ width: 60 }}>
                  <span className="mono">{c.contractId}</span>
                </td>
                <td className="cut">
                  <button className="rowlink" type="button" onClick={() => setOpen(c.contractId)}>
                    {c.item}
                  </button>
                  <small>
                    {c.type}
                    {c.vendor === null ? '' : ` · ${c.vendor}`}
                    {c.type === SERVICE && c.serviceClass !== null ? ` · ${c.serviceClass}` : ''}
                  </small>
                </td>
                <td className="r l2 nw" data-label="Vigencia">
                  <span className="tc-dates">
                    {c.start ?? dash('Sin inicio')} → {c.end ?? dash('Sin fin')}
                  </span>
                </td>
                <td className="l2" data-label="SLA">
                  {c.sla ?? dash('Sin SLA')}
                  {c.contact247 === null ? null : <small>{c.contact247}</small>}
                </td>
                <td>
                  <div className="tc-pills">
                    <Pills c={c} today={today} />
                  </div>
                  {c.type === SERVICE ? (
                    <small>
                      {c.deliveryDate === null ? 'Sin fecha de entrega' : `Entregado ${c.deliveryDate}`}
                      {` · ¿En monitoreo? ${c.monitored ?? 'No'}`}
                      {c.monitoringDate === null ? '' : ` · alta ${c.monitoringDate}`}
                    </small>
                  ) : null}
                </td>
                <td className="r">
                  <RowActions
                    what={`contrato ${c.contractId}`}
                    onEdit={() => setOpen(c.contractId)}
                    onRemove={() => remove(c.contractId)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {readOnly || transfer.contracts.length === 0 ? null : (
        <div className="add-row-foot">
          <AddRowButton label={TEXTS.t107} onClick={() => setOpen('new')} />
        </div>
      )}
      {open === 'new' ? (
        <ContractDialog
          contract={{
            ...(addContract(transfer, 'Otro').contracts[transfer.contracts.length] as Contract),
            contractId: `C-${nextNumber}`,
          }}
          isNew
          readOnly={readOnly}
          onApply={apply}
          onRemove={() => undefined}
          onClose={() => setOpen(null)}
        />
      ) : current === undefined ? null : (
        <ContractDialog
          key={current.contractId}
          contract={current}
          isNew={false}
          readOnly={readOnly}
          onApply={apply}
          onRemove={() => remove(current.contractId)}
          onClose={() => setOpen(null)}
        />
      )}
    </section>
  );
}
