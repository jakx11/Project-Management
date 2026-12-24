import type { ReactNode } from 'react';
import type { ProjectView } from '../../../renderer/api';
import { hrefOf } from '../../../renderer/route';
import { formatDecimalEs } from './text';
import { Pill } from '../../../renderer/ui/Pill';
import { longDate } from '../../../renderer/ui/format';
import { CATALOG } from '../domain/catalog';
import { gateItemIds, gatePendingCount } from '../domain/rules';
import { plantSummary } from '../domain/summary';
import { DATE_KEYS } from '../domain/types';
import { plantDocOf } from './plant-doc';
import './plant.css';

// Resumen de la planta (CA-09): las cifras de la hoja «Resumen», los 12 pasos con su compuerta y las 8 fechas clave.

export function GatePill({ pending, total }: { pending: number; total: number }) {
  return pending === 0 ? (
    <Pill tone="good">Lista</Pill>
  ) : (
    <Pill tone="neutral">
      Pendiente ({pending} de {total})
    </Pill>
  );
}

export function PlantResumen({ view }: { view: ProjectView; today: string }) {
  const doc = plantDocOf(view);
  const s = plantSummary(doc, view.general.location);
  const figures: [string, ReactNode][] = [
    [
      'Avance del Checklist',
      `${formatDecimalEs(s.checklist.pct)} % (${String(s.checklist.done)} hechos, ${String(s.checklist.pending)} por hacer)`,
    ],
    ['Compuertas listas', `${String(s.gatesReady)} de 12`],
    ['Preguntas respondidas', `${String(s.answered)} de ${String(s.answerable)}`],
    ['Fechas clave recibidas', `${String(s.datesReceived)} de ${String(s.dates)}`],
    [
      'Requerimientos confirmados',
      `${String(s.requirements.yes)} de ${String(s.requirements.applicable)} (${formatDecimalEs(s.requirements.confirmedPct)} %)`,
    ],
    ['De prioridad Alta por confirmar', String(s.requirements.pendingHigh)],
    ['Trazabilidad', `${formatDecimalEs(s.requirements.traceabilityPct)} %`],
    ['Equipos definidos', `${String(s.equipment.defined)} de ${String(s.equipment.total)}`],
    ['Personas en el listado', String(s.people)],
    ['Tickets abiertos', String(s.openTickets)],
    ['Tickets incompletos', String(s.incompleteTickets)],
    ['Firmas de aprobación', `${String(s.approvals.signed)} de ${String(s.approvals.total)}`],
  ];
  return (
    <>
      <section className="panel" aria-labelledby="h-plant-res">
        <div className="panel-h">
          <h2 id="h-plant-res">Resumen del Levantamiento</h2>
          <a className="link" href={hrefOf.project(view.id, 'levantamiento')}>
            Ir al Levantamiento
          </a>
        </div>
        <dl className="plant-figs">
          {figures.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd className="num">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="panel section-gap" aria-labelledby="h-plant-steps">
        <div className="panel-h">
          <h2 id="h-plant-steps">Los 12 pasos y sus compuertas</h2>
        </div>
        <div className="tablewrap">
          <table className="data">
            <thead>
              <tr>
                <th scope="col">Paso</th>
                <th scope="col">Aprueba</th>
                <th scope="col" className="r">
                  Puntos hechos
                </th>
                <th scope="col">Compuerta</th>
              </tr>
            </thead>
            <tbody>
              {CATALOG.steps.map((step) => {
                const items = step.items.map((i) => doc.checklist[i.id]?.mark ?? '☐');
                return (
                  <tr key={step.n}>
                    <td>
                      <a
                        className="rowlink"
                        href={hrefOf.project(view.id, 'levantamiento', `checklist/${String(step.n)}`)}
                      >
                        {step.n}. {step.nombre}
                      </a>
                    </td>
                    <td>{step.aprueba}</td>
                    <td className="r">
                      {items.filter((m) => m === '☑').length} de {items.filter((m) => m !== 'N/A').length}
                    </td>
                    <td>
                      <GatePill pending={gatePendingCount(doc, step.n)} total={gateItemIds(step.n).length} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      <section className="panel section-gap" aria-labelledby="h-plant-dates">
        <div className="panel-h">
          <h2 id="h-plant-dates">Fechas clave</h2>
          <a className="link" href={hrefOf.project(view.id, 'levantamiento', 'fechas')}>
            Editar fechas
          </a>
        </div>
        <dl className="plant-figs">
          {DATE_KEYS.map((key) => {
            const date = doc.dates[key].date;
            return (
              <div key={key}>
                <dt>{CATALOG.fechas.find((f) => f.k === key)?.f}</dt>
                <dd className="num">{date === null ? 'Sin fecha' : longDate(date)}</dd>
              </div>
            );
          })}
        </dl>
      </section>
    </>
  );
}
