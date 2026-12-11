import type { Client, ProjectView } from '../../../renderer/api';
import { hrefOf } from '../../../renderer/route';
import { Pill } from '../../../renderer/ui/Pill';
import { MilestoneRows } from './MilestoneRows';
import { OldDraftNotice, useOldDraft } from './old-draft';
import { MILESTONES_FROM_SCHEDULE, NO_SCHEDULE_YET, ORIGIN_TEXT } from './origin';
import { plural } from './list-parts';
import { ReferenceBlock } from './ReferenceBlock';

// Hitos de la pantalla del proyecto (boceto pmo-cronograma, pantallas 53, 56 y 58; CR-13, CR-17, CR-19, D-6): solo
// lectura. Son los vigentes: los del cronograma si lo hay y, si no, los capturados a mano (referencia).

export function ProjectMilestones({
  client,
  view,
  onSaved,
}: {
  client: Client;
  view: ProjectView;
  onSaved: (view: ProjectView) => void;
}) {
  const old = useOldDraft(client, view.id, 'milestones');
  const { vigentes } = view.computed;
  const fromSchedule = vigentes.milestonesSource === 'cronograma';
  const toSchedule = hrefOf.project(view.id, 'cronograma');
  const done = vigentes.milestones.filter((m) => m.status === 'Completado').length;
  const attention = vigentes.milestones.filter((m) => m.status === 'Atención').length;

  const goToSchedule = (
    <div className="act">
      <a className="btn" href={toSchedule}>
        Ir al cronograma
      </a>
    </div>
  );

  return (
    <>
      {old.draft === null ? null : (
        <OldDraftNotice
          client={client}
          view={view}
          section="milestones"
          draft={old.draft}
          onDone={old.clear}
          onSaved={onSaved}
        />
      )}
      {fromSchedule ? (
        <section className="panel" aria-labelledby="h-hit">
          <div className="panel-h">
            <h2 id="h-hit">Hitos</h2>
            <span className="meta">
              <span className="cr-origin">{ORIGIN_TEXT.cronograma}</span> ·{' '}
              {plural(vigentes.milestones.length, 'hito', 'hitos')} ·{' '}
              {plural(done, 'completado', 'completados')} ·{' '}
              {attention === 0 ? 'ninguno en Atención' : `${String(attention)} en Atención`}
            </span>
          </div>
          <div className="notice" style={{ marginBottom: 16 }}>
            <Pill tone="neutral">Aviso</Pill>
            <p>{MILESTONES_FROM_SCHEDULE} Para cambiarlos, edita las tareas hito del cronograma.</p>
            {goToSchedule}
          </div>
          {vigentes.milestones.length === 0 ? (
            <p className="muted">El cronograma no tiene tareas hito todavía.</p>
          ) : (
            <MilestoneRows rows={vigentes.milestones} label="Hitos vigentes (del cronograma)" />
          )}
        </section>
      ) : (
        <div className="notice" style={{ marginBottom: 16 }}>
          <Pill tone="neutral">Aviso</Pill>
          <p>
            {view.milestones.length === 0
              ? 'Sin hitos todavía. Los hitos se calculan de las tareas hito del cronograma; agrega la primera tarea para empezar.'
              : NO_SCHEDULE_YET}
          </p>
          {goToSchedule}
        </div>
      )}
      {fromSchedule || view.milestones.length > 0 || view.general.scheduleProgressPct !== null ? (
        <ReferenceBlock
          milestones={view.milestones}
          progressPct={view.general.scheduleProgressPct}
          counts={!fromSchedule}
        />
      ) : null}
    </>
  );
}
