import { calendarEntries } from '../../portfolio/aggregate';
import type {
  AggregateOptions,
  CalendarEntry,
  CalendarMilestone,
  CalendarResult,
} from '../../portfolio/aggregate-types';
import type { PortfolioProject } from '../../portfolio/model';
import { Panel, ProjectButton, healthOf, statusLabel, type Rows } from './MilestonesTabParts';
import { cssPercent, longDate, monthTicks, percentAt, type Range } from './MilestonesTabModel';
import { dec, plural, shortDate } from './portfolio-tab-format';

// Calendario del portafolio: una barra por proyecto (inicio a fin) con el avance dentro, los hitos con fecha como marcas
// y la línea de corte. Lo dibujado va oculto a lectores de pantalla (`aria-hidden`); la alternativa es la tabla
// plegable de abajo, con las mismas cifras, y las marcas de proyecto (botones) quedan fuera de lo oculto.

const FLIP_FROM_PERCENT = 80;

const markState = (m: CalendarMilestone): 'done' | 'overdue' | 'pending' =>
  m.status === 'Completado' ? 'done' : m.overdue ? 'overdue' : 'pending';

const milestoneText = (m: CalendarMilestone): string =>
  `${m.name} · ${shortDate(m.date)} · ${statusLabel(m.status)}${m.overdue ? ' · vencido' : ''}`;

const progressText = (pct: number | null): string => (pct === null ? 'sin dato' : `${dec(pct, 0)} %`);

function Track({ entry, range }: { entry: CalendarEntry; range: Range }) {
  const left = percentAt(entry.startDate, range);
  const width = percentAt(entry.endDate, range) - left;
  const fill = Math.min(100, Math.max(0, entry.progressPct ?? 0));
  return (
    <div className="mtab-track" aria-hidden="true">
      <span
        className="mtab-bar"
        data-bar={entry.key}
        style={{ left: cssPercent(left), width: cssPercent(width) }}
        title={`${entry.key}: ${shortDate(entry.startDate)} a ${shortDate(entry.endDate)}, avance ${progressText(entry.progressPct)}`}
      >
        <i style={{ width: `${String(fill)}%` }} />
      </span>
      {entry.milestones.map((m, i) => (
        <span
          key={`${m.milestoneId ?? ''}-${String(i)}`}
          className="mtab-ms"
          data-milestone=""
          data-state={markState(m)}
          style={{ left: cssPercent(percentAt(m.date, range)) }}
          title={milestoneText(m)}
        />
      ))}
    </div>
  );
}

function Legend() {
  return (
    <ul className="mtab-legend" aria-label="Leyenda del calendario" data-no-html>
      <li>
        <span className="sw bar" aria-hidden="true" />
        Barra: duración del proyecto; la parte oscura es el avance
      </li>
      <li>
        <span className="sw cutl" aria-hidden="true" />
        Línea de corte
      </li>
      <li>
        <span className="sw" aria-hidden="true" />
        Hito pendiente
      </li>
      <li>
        <span className="sw done" aria-hidden="true" />
        Hito completado
      </li>
      <li>
        <span className="sw late" aria-hidden="true" />
        Hito vencido (pendiente con fecha anterior al corte)
      </li>
    </ul>
  );
}

function CalendarTable({ calendar }: { calendar: CalendarResult }) {
  return (
    <details className="mtab-alt">
      <summary data-no-html>Ver el calendario como tabla</summary>
      <div className="tablewrap free">
        <table className="data">
          <caption className="mtab-cap">
            Calendario del portafolio al corte {longDate(calendar.cutoff)}
          </caption>
          <thead>
            <tr>
              <th scope="col">Proyecto</th>
              <th scope="col" className="nowrap">
                Inicio
              </th>
              <th scope="col" className="nowrap">
                Fin
              </th>
              <th scope="col" className="r">
                Avance
              </th>
              <th scope="col">Hitos con fecha</th>
            </tr>
          </thead>
          <tbody>
            {calendar.entries.map((e) => (
              <tr key={e.key}>
                <th scope="row">
                  <span className="mono id">{e.key}</span>
                  <span className="sub1">{e.name}</span>
                </th>
                <td className="nowrap">{longDate(e.startDate)}</td>
                <td className="nowrap">{longDate(e.endDate)}</td>
                <td className="r nowrap">
                  {e.progressPct === null ? 'Sin dato' : progressText(e.progressPct)}
                </td>
                <td>
                  {e.milestones.length === 0 ? (
                    <span className="soon">Sin hitos con fecha</span>
                  ) : (
                    <ul className="mtab-mslist">
                      {e.milestones.map((m, i) => (
                        <li
                          key={`${m.milestoneId ?? ''}-${String(i)}`}
                          className={m.overdue ? 'late' : undefined}
                        >
                          {milestoneText(m)}
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export function Calendar({
  uid,
  projects,
  opts,
  rows,
  openProject,
}: {
  uid: string;
  projects: PortfolioProject[];
  opts: AggregateOptions;
  rows: Rows;
  openProject: (key: string) => void;
}) {
  const calendar = calendarEntries(projects, opts);
  const { range, entries, withoutDates } = calendar;
  const ticks = range === null ? [] : monthTicks(range);
  const cutLeft = range === null ? 0 : percentAt(calendar.cutoff, range);
  return (
    <Panel
      id={`${uid}-cal`}
      title="Calendario del portafolio"
      meta={plural(entries.length, 'proyecto con fechas', 'proyectos con fechas')}
    >
      {range === null ? (
        <p className="mini-empty">Ningún proyecto visible tiene fechas de inicio y fin.</p>
      ) : (
        <>
          <div className="mtab-cal" data-no-html>
            <div className="mtab-head" aria-hidden="true">
              <div />
              <div className="mtab-axis">
                {ticks.map((t) => (
                  <span key={t.iso}>
                    {t.year === null ? null : (
                      <span className="y" style={{ left: cssPercent(t.left) }}>
                        {t.year}
                      </span>
                    )}
                    <span className="m" style={{ left: cssPercent(t.left) }}>
                      {t.label}
                    </span>
                  </span>
                ))}
              </div>
            </div>
            <ul className="mtab-rows" aria-label="Proyectos del calendario">
              {entries.map((e) => (
                <li key={e.key} className="mtab-row">
                  <div className="lab">
                    <ProjectButton project={e} health={e.health} onOpen={openProject} />
                    <span className="nm" title={e.name}>
                      {e.name}
                    </span>
                  </div>
                  <Track entry={e} range={range} />
                </li>
              ))}
            </ul>
            <div className="mtab-lines" aria-hidden="true">
              {ticks.map((t) => (
                <span
                  key={t.iso}
                  className={`ml${t.label === 'ene' ? ' yr' : ''}`}
                  style={{ left: cssPercent(t.left) }}
                />
              ))}
              <span
                className={`cut${cutLeft > FLIP_FROM_PERCENT ? ' flip' : ''}`}
                data-cutline=""
                style={{ left: cssPercent(cutLeft) }}
              >
                <span>Corte {longDate(calendar.cutoff)}</span>
              </span>
            </div>
          </div>
          <Legend />
          <CalendarTable calendar={calendar} />
        </>
      )}
      {withoutDates.length === 0 ? null : (
        <div className="mtab-nodata">
          <h3>Sin fechas: no entran en el calendario ({withoutDates.length})</h3>
          <ul>
            {withoutDates.map((p) => (
              <li key={p.key}>
                <ProjectButton project={p} health={healthOf(rows, p.key)} onOpen={openProject} />
                <span>{p.name} — sin fecha de inicio o de fin</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  );
}
