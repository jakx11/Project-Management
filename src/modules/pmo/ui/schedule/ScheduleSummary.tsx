import type { ReactNode } from 'react';
import { StateIcon } from '../../../../renderer/ui/icons';
import { PHASE_NAMES, roundPct } from '../../schedule/compute';
import { leavesOf } from '../../schedule/tree';
import { addDays, daysBetween } from '../../schedule/dates';
import { PHASE_NUMBERS, TASK_STATUSES } from '../../schedule/types';
import { longDate } from '../../../../renderer/ui/format';
import { signed } from './key-date-form';
import { Dash, TaskPill } from './parts';
import type { ViewProps } from './ScheduleTab';

// Resumen (boceto 15–17; formato-excel-cronograma §2.4): indicadores, avance por fase, tareas por estado e hitos
// próximos. Todo sale de `computeSchedule`; los % se redondean solo al mostrar (CR-12).

export const SUMMARY_TEXTS = {
  global: 'Avance global',
  end: 'Fin del proyecto',
  deviation: 'Desviación (días)',
  nextKey: 'Próxima fecha clave',
  upcoming: 'Hitos pendientes próximos (14 días)',
  noTasks: 'Sin tareas.',
  noPhaseTasks: 'Sin tareas en esta fase.',
  noEnd: 'Ninguna tarea tiene fin planificado.',
  noBase: 'Sin línea base.',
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

export function ScheduleSummary({ schedule, computed, cutoff, goToTask, showView }: ViewProps) {
  const n = leavesOf(schedule.tasks).length;
  const empty = n === 0;
  const baseline = schedule.baseline;
  const dev = computed.deviationDays;

  const deviation =
    dev === null ? (
      <Kpi
        label={SUMMARY_TEXTS.deviation}
        value={<Dash label="Sin desviación" />}
        sub={computed.deviationReason === 'sinFin' ? SUMMARY_TEXTS.noEnd : SUMMARY_TEXTS.noBase}
        text
      />
    ) : (
      <Kpi
        label={SUMMARY_TEXTS.deviation}
        value={
          <>
            {dev > 0 ? (
              <span aria-hidden="true">
                <StateIcon glyph="up" size={14} />
              </span>
            ) : null}
            {signed(dev)}{' '}
            <span className="u">{dev > 0 ? 'días de atraso' : dev < 0 ? 'días de adelanto' : 'días'}</span>
          </>
        }
        sub={`${computed.projectEnd ?? ''} − fin de la línea base${baseline?.version ? ` ${baseline.version}` : ''} (${computed.baselineEnd ?? ''})`}
        text
      />
    );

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
      <ul className={`kpis cr-kpis${empty ? ' section-gap' : ''}`} aria-label="Indicadores del cronograma">
        <Kpi
          label={SUMMARY_TEXTS.global}
          value={
            computed.globalPct === null ? (
              <Dash label="Sin tareas" />
            ) : (
              <>
                {roundPct(computed.globalPct)} <span className="u">%</span>
              </>
            )
          }
          sub={
            computed.globalPct === null
              ? SUMMARY_TEXTS.noTasks
              : `ponderado por duración · ${String(n)} tareas`
          }
          text={computed.globalPct === null}
        />
        <Kpi
          label={SUMMARY_TEXTS.end}
          value={computed.projectEnd === null ? <Dash label="Sin fin" /> : longDate(computed.projectEnd)}
          sub={
            computed.projectEnd === null
              ? SUMMARY_TEXTS.noEnd
              : `${computed.projectEnd} · el mayor fin planificado`
          }
          text
        />
        {deviation}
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
          <div className="cr-two">
            <section className="panel" aria-labelledby="h-fases">
              <div className="panel-h">
                <h2 id="h-fases">Avance por fase</h2>
                <span className="meta">ponderado por duración</span>
              </div>
              <ul className="cr-phase" aria-label="Avance por fase">
                {PHASE_NUMBERS.map((phase) => {
                  const pct = computed.phasePct[phase];
                  return pct === null ? (
                    <li key={phase}>
                      <span>{`${String(phase)} · ${PHASE_NAMES[phase]}`}</span>
                      <span className="none">{SUMMARY_TEXTS.noPhaseTasks}</span>
                    </li>
                  ) : (
                    <li key={phase}>
                      <span>{`${String(phase)} · ${PHASE_NAMES[phase]}`}</span>
                      <span className={`meter${pct >= 99.5 ? ' g' : ''}`} aria-hidden="true">
                        <i style={{ width: `${String(pct)}%` }} />
                      </span>
                      <span className="pc">{`${String(roundPct(pct))} %`}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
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
