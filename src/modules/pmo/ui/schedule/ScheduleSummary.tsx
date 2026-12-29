import type { ReactNode } from 'react';
import { leavesOf } from '../../schedule/tree';
import { addDays, daysBetween } from '../../schedule/dates';
import { TASK_STATUSES } from '../../schedule/types';
import { longDate } from '../../../../renderer/ui/format';
import { Dash, TaskPill } from './parts';
import { ScheduleStatus } from './ScheduleStatus';
import type { ViewProps } from './ScheduleTab';

// Resumen: lo que abre el reporte del cronograma (reportes-pantallas) y debajo próximas fechas, tareas por estado e
// hitos próximos. Todo sale de `computeSchedule`; los % se redondean solo al mostrar (CR-12).

export const SUMMARY_TEXTS = {
  nextKey: 'Próxima fecha clave',
  upcoming: 'Hitos pendientes próximos (14 días)',
  noNextKey: 'Ninguna fecha clave en o después de la fecha de corte.',
} as const;

function Kpi({
  label,
  value,
  sub,
  text = false,
}: {
  label: string;
  value: ReactNode;
  sub: ReactNode;
  text?: boolean;
}) {
  return (
    <li className="kpi">
      <p className="kl">{label}</p>
      <div className={`kv${text ? ' txt' : ''}`}>{value}</div>
      <p className="ks">{sub}</p>
    </li>
  );
}

export function ScheduleSummary(props: ViewProps) {
  const { schedule, computed, cutoff, goToTask, showView } = props;
  const n = leavesOf(schedule.tasks).length;
  const empty = n === 0;

  const next = computed.nextKeyDate;
  const upcoming = computed.upcomingMilestones;

  return (
    <>
      {empty ? (
        <div className="empty" role="status">
          <p>
            Sin tareas todavía. Capture la primera tarea o importe el libro de cronograma (.xlsx) del
            proyecto.
          </p>
          <div className="actions">
            <button className="btn" type="button" onClick={() => showView('tabla')}>
              Ir a la Tabla
            </button>
          </div>
        </div>
      ) : null}
      {empty ? null : <ScheduleStatus {...props} />}
      <ul className="kpis cr-kpis cr-four section-gap" aria-label="Próximas fechas">
        <Kpi
          label={SUMMARY_TEXTS.nextKey}
          value={next === null ? <Dash label="Sin fecha" /> : longDate(next.plannedDate)}
          sub={
            next === null
              ? SUMMARY_TEXTS.noNextKey
              : `${next.name} · en ${String(daysBetween(cutoff, next.plannedDate))} días`
          }
          text
        />
        <Kpi
          label={SUMMARY_TEXTS.upcoming}
          value={String(upcoming.length)}
          sub={
            upcoming.length === 0
              ? 'ninguno'
              : upcoming.map((m) => `tarea ${m.id} · ${m.activity}, ${m.plannedEnd}`).join('; ')
          }
        />
      </ul>
      {empty ? null : (
        <>
          <div className="section-gap">
            <section className="panel" aria-labelledby="h-est">
              <div className="panel-h">
                <h2 id="h-est">Tareas por estado</h2>
                <span className="meta">con la fecha de corte {cutoff}</span>
              </div>
              <ul className="cr-counts" aria-label="Tareas por estado">
                {TASK_STATUSES.map((status) => (
                  <li key={status}>
                    <TaskPill status={status} />
                    <span className="n">{computed.counts[status]}</span>
                  </li>
                ))}
                <li className="total">
                  <span>Tareas</span>
                  <span className="n">{n}</span>
                </li>
              </ul>
            </section>
          </div>
          <section className="panel section-gap" aria-labelledby="h-prox">
            <div className="panel-h">
              <h2 id="h-prox">{SUMMARY_TEXTS.upcoming}</h2>
              <span className="meta">{`del ${cutoff} al ${addDays(cutoff, 14)}`}</span>
            </div>
            {upcoming.length === 0 ? (
              <p className="muted">Ningún hito pendiente en los próximos 14 días.</p>
            ) : (
              <div className="tablewrap">
                <table className="data stackable">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Hito</th>
                      <th>Responsable</th>
                      <th className="r">Fin planificado</th>
                      <th>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {upcoming.map((m) => (
                      <tr key={m.id}>
                        <td style={{ width: 52 }}>
                          <span className="mono">{m.id}</span>
                        </td>
                        <td className="cut">
                          <button className="rowlink" type="button" onClick={() => goToTask(m.id)}>
                            {m.activity}
                          </button>
                        </td>
                        <td className="l2" data-label="Responsable">
                          {m.owner ?? <Dash label="Sin responsable" />}
                        </td>
                        <td className="r l2 nw" data-label="Fin planificado">
                          {m.plannedEnd}
                        </td>
                        <td>
                          <TaskPill status={m.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </>
  );
}
