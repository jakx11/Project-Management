import { useId } from 'react';
import { StateIcon } from '../../../../renderer/ui/icons';
import { milestoneAlerts } from '../../portfolio/aggregate';
import type { MilestoneAlert } from '../../portfolio/aggregate-types';
import { Benefits } from './MilestonesTabBenefits';
import { Calendar } from './MilestonesTabCalendar';
import { shortDate, relativeDays } from './portfolio-tab-format';
import { Panel, ProjectButton, StatusPill, healthOf, rowsOf, type Rows } from './MilestonesTabParts';
import type { TabProps } from './tab-types';
import './MilestonesTab.css';

/**
 * Pestaña Hitos y beneficios (T122, boceto aprobado 2026-12-06; AC6, AC10, EDGE-1). Orden: calendario del portafolio,
 * alertas de hitos (vencidos y a 30 días), beneficios por tipo y por proyecto. Todo sale de los agregados de
 * `aggregate.ts` con el corte y los filtros activos; aquí solo se presenta. El `h1` es de la cabecera.
 */
export function MilestonesTab(props: TabProps) {
  const { summary, projects, cutoff, filters, includeClosed, openProject } = props;
  const uid = useId();
  const opts = { cutoff, filters, includeClosed };
  const rows = rowsOf(summary.rows);
  const alerts = milestoneAlerts(projects, opts);
  return (
    <>
      <Calendar uid={uid} projects={projects} opts={opts} rows={rows} openProject={openProject} />
      <div className="grid2 one">
        <AlertPanel
          id={`${uid}-late`}
          title="Hitos vencidos"
          alerts={alerts.overdue}
          late
          empty="No hay hitos vencidos."
          rows={rows}
          openProject={openProject}
        />
        <AlertPanel
          id={`${uid}-soon`}
          title="Próximos 30 días"
          alerts={alerts.upcoming}
          late={false}
          empty="No hay hitos en los próximos 30 días."
          rows={rows}
          openProject={openProject}
        />
      </div>
      <Benefits
        uid={uid}
        projects={projects}
        opts={opts}
        rows={rows}
        openProject={openProject}
        type={props.benefitType}
        onType={props.onBenefitType}
      />
    </>
  );
}

function AlertPanel({
  id,
  title,
  alerts,
  late,
  empty,
  rows,
  openProject,
}: {
  id: string;
  title: string;
  alerts: MilestoneAlert[];
  late: boolean;
  empty: string;
  rows: Rows;
  openProject: (key: string) => void;
}) {
  return (
    <Panel id={id} title={title} meta={String(alerts.length)}>
      {alerts.length === 0 ? (
        <p className="mini-empty">{empty}</p>
      ) : (
        <div className="tablewrap free">
          <table className="data" aria-labelledby={id}>
            <thead>
              <tr>
                <th scope="col">Hito</th>
                <th scope="col">Proyecto</th>
                <th scope="col">Responsable</th>
                <th scope="col">Fecha</th>
                <th scope="col">Estado</th>
              </tr>
            </thead>
            <tbody>
              {alerts.map((a) => (
                <tr key={`${a.projectKey}-${a.milestoneId ?? ''}-${a.name}-${a.date}`}>
                  <td>{a.name}</td>
                  <td>
                    <ProjectButton
                      project={{ key: a.projectKey, name: a.projectName }}
                      health={healthOf(rows, a.projectKey)}
                      onOpen={openProject}
                    />
                  </td>
                  <td>
                    {a.owner ?? (
                      <span className="warnline">
                        <StateIcon glyph="warn" size={10} />
                        Sin responsable
                      </span>
                    )}
                  </td>
                  <td className="nowrap">
                    {shortDate(a.date)}
                    <span className={`sub1${late ? ' late' : ''}`}>
                      {late ? 'vencido ' : ''}
                      {relativeDays(a.daysFromCutoff)}
                    </span>
                  </td>
                  <td>
                    <StatusPill status={a.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
