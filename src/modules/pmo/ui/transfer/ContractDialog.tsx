import { useState } from 'react';
import { Dialog } from '../../../../renderer/ui/Dialog';
import { TEXTS } from '../../transfer/texts';
import type { Issue } from '../../transfer/validate';
import {
  CONTRACT_TYPES,
  MONITORED_VALUES,
  SERVICE_CLASSES,
  type Contract,
  type ContractType,
  type Monitored,
  type ServiceClass,
} from '../../transfer/types';
import { SelectField, TextAreaField, TextField } from '../../../../renderer/ui/fields';

// T431 · Editor de un contrato (boceto 20 y 21). Trabaja sobre una copia: «Aplicar» entrega el contrato a la vista,
// que valida el documento candidato; si hay errores no se aplica nada y se muestran junto al campo (CT-29).

const SERVICE: ContractType = 'Servicio con monitoreo';
const orEmpty = (v: string | null) => v ?? '';
const orNull = (v: string) => (v.trim() === '' ? null : v.trim());

export function ContractDialog({
  contract,
  isNew,
  readOnly,
  onApply,
  onRemove,
  onClose,
}: {
  contract: Contract;
  isNew: boolean;
  readOnly: boolean;
  /** Devuelve los problemas del contrato; vacío = aplicado (la vista cierra el diálogo). */
  onApply: (contract: Contract) => Issue[];
  onRemove: () => void;
  onClose: () => void;
}) {
  const [d, setD] = useState({
    type: contract.type,
    vendor: orEmpty(contract.vendor),
    item: contract.item,
    start: orEmpty(contract.start),
    end: orEmpty(contract.end),
    sla: orEmpty(contract.sla),
    contact247: orEmpty(contract.contact247),
    serviceClass: orEmpty(contract.serviceClass),
    capacity: orEmpty(contract.capacity),
    deliveryDate: orEmpty(contract.deliveryDate),
    monitored: orEmpty(contract.monitored),
    monitoringDate: orEmpty(contract.monitoringDate),
    notes: orEmpty(contract.notes),
  });
  const [copied, setCopied] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState<string[]>([]);
  const set = <K extends keyof typeof d>(key: K, value: (typeof d)[K]) =>
    setD((p) => ({ ...p, [key]: value }));
  const nothing = () => undefined;
  const isService = d.type === SERVICE;
  const err = (key: string) => errors[key];

  const changeType = (type: ContractType) =>
    setD((p) => ({ ...p, type, monitored: type === SERVICE && p.monitored === '' ? 'No' : p.monitored }));

  // «Sí» con la fecha de alta vacía copia la de entrega y lo dice (CT-14).
  const changeMonitored = (value: string) =>
    setD((p) => {
      if (value === 'Sí' && p.monitoringDate === '' && p.deliveryDate !== '') {
        setCopied(p.deliveryDate);
        return { ...p, monitored: value, monitoringDate: p.deliveryDate };
      }
      return { ...p, monitored: value };
    });

  const apply = () => {
    const issues = onApply({
      ...contract,
      type: d.type,
      vendor: orNull(d.vendor),
      item: d.item.trim(),
      start: orNull(d.start),
      end: orNull(d.end),
      sla: orNull(d.sla),
      contact247: orNull(d.contact247),
      serviceClass: orNull(d.serviceClass) as ServiceClass | null,
      capacity: orNull(d.capacity),
      deliveryDate: orNull(d.deliveryDate),
      monitored: orNull(d.monitored) as Monitored | null,
      monitoringDate: orNull(d.monitoringDate),
      notes: orNull(d.notes),
    });
    const byField: Record<string, string> = {};
    const other: string[] = [];
    for (const issue of issues) {
      const field = /^contracts\[\d+\]\.(\w+)$/.exec(issue.path)?.[1];
      if (field === undefined) other.push(issue.message);
      else byField[field] ??= issue.message;
    }
    setErrors(byField);
    setGeneral(other);
  };

  return (
    <Dialog
      title={isNew ? TEXTS.t107 : `Editar contrato ${contract.contractId}`}
      className="tc-dlg"
      onClose={onClose}
      foot={
        <>
          {readOnly || isNew ? null : (
            <span className="left">
              <button className="btn danger" type="button" onClick={onRemove}>
                {`Quitar contrato ${contract.contractId}`}
              </button>
            </span>
          )}
          <button className="btn" type="button" onClick={onClose}>
            Cerrar
          </button>
          {readOnly ? null : (
            <button className="btn primary" type="button" onClick={apply}>
              {`Aplicar al contrato ${contract.contractId}`}
            </button>
          )}
        </>
      }
    >
      {general.length === 0 ? null : (
        <div className="notice" role="alert">
          {general.map((m) => (
            <p key={m}>{m}</p>
          ))}
        </div>
      )}
      <fieldset disabled={readOnly} style={{ display: 'contents', border: 0, margin: 0, padding: 0 }}>
        <div className="form">
          <SelectField
            id="ct-t"
            label="Tipo"
            value={d.type}
            options={CONTRACT_TYPES}
            onChange={(v) => changeType(v as ContractType)}
            onBlur={nothing}
          />
          <TextField
            id="ct-p"
            label="Proveedor"
            value={d.vendor}
            error={err('vendor')}
            onChange={(v) => set('vendor', v)}
            onBlur={nothing}
          />
          <TextField
            id="ct-e"
            label="Equipo o servicio"
            wide
            value={d.item}
            error={err('item')}
            onChange={(v) => set('item', v)}
            onBlur={nothing}
          />
          <TextField
            id="ct-i"
            label="Inicio"
            type="date"
            value={d.start}
            error={err('start')}
            onChange={(v) => set('start', v)}
            onBlur={nothing}
          />
          <TextField
            id="ct-f"
            label="Fin"
            type="date"
            value={d.end}
            error={err('end')}
            onChange={(v) => set('end', v)}
            onBlur={nothing}
          />
          <TextField
            id="ct-s"
            label="SLA"
            value={d.sla}
            error={err('sla')}
            onChange={(v) => set('sla', v)}
            onBlur={nothing}
          />
          <TextField
            id="ct-c"
            label="Contacto de escalamiento 24/7"
            value={d.contact247}
            error={err('contact247')}
            onChange={(v) => set('contact247', v)}
            onBlur={nothing}
          />
          {isService ? (
            <>
              <p className="grp">{TEXTS.t110}</p>
              <SelectField
                id="ct-cl"
                label="Clase de servicio"
                value={d.serviceClass}
                empty="Sin clase"
                options={SERVICE_CLASSES}
                onChange={(v) => set('serviceClass', v)}
                onBlur={nothing}
              />
              <TextField
                id="ct-cap"
                label="Capacidad (Mbps, usuarios u otra)"
                value={d.capacity}
                error={err('capacity')}
                onChange={(v) => set('capacity', v)}
                onBlur={nothing}
              />
              <TextField
                id="ct-en"
                label="Fecha de entrega del servicio"
                type="date"
                value={d.deliveryDate}
                error={err('deliveryDate')}
                onChange={(v) => set('deliveryDate', v)}
                onBlur={nothing}
              />
              <SelectField
                id="ct-m"
                label="¿En monitoreo?"
                value={d.monitored}
                options={MONITORED_VALUES}
                onChange={changeMonitored}
                onBlur={nothing}
              />
              <TextField
                id="ct-a"
                label="Fecha de alta en monitoreo"
                type="date"
                value={d.monitoringDate}
                error={err('monitoringDate')}
                {...(copied === null ? {} : { hint: TEXTS.t111.replace('2027-02-10', copied) })}
                onChange={(v) => {
                  setCopied(null);
                  set('monitoringDate', v);
                }}
                onBlur={nothing}
              />
            </>
          ) : null}
          <TextAreaField
            id="ct-n"
            label="Notas"
            value={d.notes}
            error={err('notes')}
            onChange={(v) => set('notes', v)}
            onBlur={nothing}
          />
        </div>
      </fieldset>
    </Dialog>
  );
}
