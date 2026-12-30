import { ExportButton, ExportNotice, type ExportOutcome } from './ExportButton';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { Client, ProjectView } from '../../../renderer/api';
import { hrefOf } from '../../../renderer/route';
import { ControlHeader } from '../../../renderer/ui/ControlHeader';
import { PageHeader } from '../../../renderer/ui/PageHeader';
import { Pill } from '../../../renderer/ui/Pill';
import { StateMark } from '../../../renderer/ui/StateMark';
import { StateIcon } from '../../../renderer/ui/icons';
import { UI_TEXTS } from '../import/reasons';
import { TEXTS } from '../transfer/texts';
import { splitTitle } from '../../../renderer/ui/title';
import { GeneralTab } from './GeneralTab';
import { InstrumentStrip } from './InstrumentStrip';
import { stripModel } from './strip-model';
import { nextStep } from './next-step';
import { PlantKpis } from './PlantKpis';
import type { PlantScreens } from './plant-slots';
import { daysBetween, longDate, todayIso, when } from '../../../renderer/ui/format';
import { SectionView } from './sections';
import { GeneralPanel, HealthPanel, Summary } from './Summary';

// Pantalla del proyecto (boceto pmo-proyecto.html). Pregunta: «¿Qué le falta para pasar su próximo Punto de
// Control?». La responde la frase bajo el título y el botón principal.

const TABS: [string, string][] = [
  ['resumen', 'Resumen'],
  ['clasificacion', 'Clasificación'],
  ['pc', 'Puntos de Control'],
  ['cronograma', 'Cronograma'],
  ['hitos', 'Hitos'],
  ['raid', 'RAID'],
  ['pruebas', 'Pruebas'],
  ['beneficios', 'Beneficios'],
  ['transferencia', 'Transferencia y cierre'],
];

// Una planta (CA-03): sin Clasificación, Puntos de Control, Hitos, Pruebas ni Beneficios.
const PLANT_TABS: [string, string][] = [
  ['resumen', 'Resumen'],
  ['levantamiento', 'Levantamiento'],
  ['cronograma', 'Cronograma'],
  ['raid', 'RAID'],
  ['transferencia', 'Transferencia y cierre'],
  ['datos', 'Editar datos'],
];

type Load =
  { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; view: ProjectView };

function dueIn(days: number): ReactNode {
  if (days === 0) return 'hoy';
  const n = <span className="num">{Math.abs(days)}</span>;
  return days > 0 ? <>en {n} días</> : <>vencido hace {n} días</>;
}

function finding(view: ProjectView, today: string): ReactNode {
  const plant = view.computed.plant;
  if (plant !== null) {
    const step = plant.nextStep;
    if (step === null) return 'Las 12 compuertas están listas.';
    return (
      <>
        <strong>
          Paso {step.n} · {step.name}
        </strong>
        . Aprueba {step.approver}. Faltan {step.gatePending} de {step.gateTotal} puntos de la compuerta.
      </>
    );
  }
  const { classification, nextControlPoint } = view.computed;
  if (classification.kind === 'unclassified') {
    return `${classification.reason}. Sin nivel no hay matriz de Puntos de Control.`;
  }
  if (nextControlPoint === null) return null;
  if (nextControlPoint.kind === 'allApproved')
    return 'Todos los Puntos de Control aplicables están aprobados.';
  const point = view.computed.controlPoints?.find((p) => p.n === nextControlPoint.n);
  const date = nextControlPoint.plannedDate;
  return (
    <>
      Próximo paso: <strong>{nextControlPoint.name}</strong>
      {date === null ? ', sin fecha planificada' : `, el ${longDate(date)}`}
      {date === null ? null : <> ({dueIn(daysBetween(today, date))})</>}
      {point === undefined ? '' : `, ante ${point.approvers}`}.{' '}
      {nextControlPoint.blockedByVeto ? 'Bloqueado por veto Ciber/OT.' : ''}
    </>
  );
}

/** ¿La frase bajo el título dice algo que falta? Entonces va en la franja roja suave (CR-17). */
function isPending(view: ProjectView): boolean {
  const plant = view.computed.plant;
  if (plant !== null) return plant.nextStep !== null && plant.nextStep.gatePending > 0;
  const { classification, nextControlPoint } = view.computed;
  if (classification.kind === 'unclassified') return true;
  return nextControlPoint?.kind === 'next' && nextControlPoint.blockedByVeto;
}

export function ProjectScreen({
  client,
  id,
  tab,
  sub,
  today = todayIso(),
  plantScreens,
}: {
  client: Client;
  id: string;
  tab: string;
  sub?: string | undefined;
  today?: string;
  /** Pantallas de Plantas Nuevas: las compone `src/renderer` (constitución 10). */
  plantScreens?: PlantScreens;
}) {
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [exported, setExported] = useState<ExportOutcome | null>(null);

  const fetchView = useCallback(async (): Promise<Load> => {
    try {
      const result = await client.projects.get(id);
      return result.ok
        ? { status: 'ready', view: result.value }
        : { status: 'error', message: result.message };
    } catch {
      return { status: 'error', message: 'No se pudo abrir el proyecto. Vuelva a intentarlo.' };
    }
  }, [client, id]);

  useEffect(() => {
    let live = true;
    void fetchView().then((result) => {
      if (live) setLoad(result);
    });
    return () => {
      live = false;
    };
  }, [fetchView]);

  if (load.status === 'loading') {
    return (
      <div aria-busy="true">
        <PageHeader eyebrow="Proyecto" id={id} accent="Abriendo el proyecto…" />
        <p className="finding">
          <span className="sk" style={{ width: 420 }} />
        </p>
      </div>
    );
  }
  if (load.status === 'error') {
    return (
      <>
        <PageHeader eyebrow="Proyecto" id={id} lead="No se pudo " accent="abrir el proyecto" />
        <div className="notice section-gap" role="alert">
          <Pill tone="crit">No se pudo leer</Pill>
          <p>{load.message}</p>
          <div className="act">
            <button
              className="btn"
              type="button"
              onClick={() => {
                setLoad({ status: 'loading' });
                void fetchView().then(setLoad);
              }}
            >
              Reintentar
            </button>
            <a className="btn" href={hrefOf.projects}>
              Volver a Mis proyectos
            </a>
          </div>
        </div>
      </>
    );
  }

  const view = load.view;
  const primary = nextStep(view);
  const published = view.publicationStatus === 'Publicado';

  const classification = view.computed.classification;
  const title = splitTitle(view.general.name);
  // Solo si la transferencia empezó (se guardó): sin ella no hay veredicto ni aviso.
  const transfer = view.computed.transfer;
  const isPlant = view.computed.plant !== null;
  const tabs = isPlant ? PLANT_TABS : TABS;
  // Una pestaña que este proyecto no tiene muestra el Resumen.
  const active = !isPlant || PLANT_TABS.some(([key]) => key === tab) ? tab : 'resumen';
  const onSaved = (v: ProjectView) => setLoad({ status: 'ready', view: v });

  return (
    <>
      {active === 'resumen' ? (
        <ControlHeader
          title={title.lead === undefined ? title.accent : `${title.lead}${title.accent}`}
          id={view.id}
          meta={
            <>
              <StateMark state={view.computed.health.status} />
              {view.general.projectManager === null || view.general.projectManager === '' ? null : (
                <span>
                  Gerente: <b>{view.general.projectManager}</b>
                </span>
              )}
              {view.general.sponsor === null || view.general.sponsor === '' ? null : (
                <span>
                  Patrocinador: <b>{view.general.sponsor}</b>
                </span>
              )}
              {transfer === null ? null : (
                <>
                  <span className="tc-hd">
                    {TEXTS.t001}{' '}
                    <Pill tone={transfer.verdictTransfer.ok ? 'good' : 'warn'}>
                      {transfer.verdictTransfer.ok ? TEXTS.t041 : TEXTS.t002}
                    </Pill>
                  </span>
                  <span>
                    {TEXTS.t003} <b>{transfer.critical.pending}</b>
                  </span>
                </>
              )}
              <span>
                Fecha de corte: <b>{longDate(today)}</b>
              </span>
            </>
          }
        />
      ) : (
        <PageHeader
          eyebrow={`Proyecto · ${isPlant ? 'Planta nueva' : classification.kind === 'classified' ? `Nivel ${classification.level}` : 'Sin clasificar'}`}
          id={view.id}
          {...title}
          meta={
            <>
              <StateMark state={view.computed.health.status} />
              {view.general.projectManager === null || view.general.projectManager === '' ? null : (
                <span>
                  Gerente: <b>{view.general.projectManager}</b>
                </span>
              )}
              {view.general.sponsor === null || view.general.sponsor === '' ? null : (
                <span>
                  Patrocinador: <b>{view.general.sponsor}</b>
                </span>
              )}
              {transfer === null ? null : (
                <>
                  <span className="tc-hd">
                    {TEXTS.t001}{' '}
                    <Pill tone={transfer.verdictTransfer.ok ? 'good' : 'warn'}>
                      {transfer.verdictTransfer.ok ? TEXTS.t041 : TEXTS.t002}
                    </Pill>
                  </span>
                  <span>
                    {TEXTS.t003} <b>{transfer.critical.pending}</b>
                  </span>
                </>
              )}
              <span>
                Fecha de corte: <b>{longDate(today)}</b>
              </span>
            </>
          }
        />
      )}
      <div className="titlerow">
        {isPending(view) ? (
          <p className="finding pending">
            <StateIcon glyph="crit" />
            <span>{finding(view, today)}</span>
          </p>
        ) : (
          <p className="finding">{finding(view, today)}</p>
        )}
        <div className="actions">
          <span className="stamp">
            {published ? (
              <>
                <Pill tone="good">Publicado</Pill>
                {view.lastPublishedAt === null ? null : ` ${when(view.lastPublishedAt)}`}
              </>
            ) : (
              <>
                <Pill tone="warn">Pendiente de publicar</Pill> se publica al volver
              </>
            )}
          </span>
          <ExportButton client={client} id={view.id} plant={isPlant} onOutcome={setExported} />
          {/* D2: junto a «Exportar a Excel», también en un proyecto cerrado (completar no lo reabre, EDGE-3).
              Una planta no se importa de Excel (S9). */}
          {isPlant ? null : (
            <a className="btn" href={hrefOf.import(view.id)}>
              {UI_TEXTS.importFromExcel}
            </a>
          )}
          {primary === null ? null : (
            <a className="btn primary" href={hrefOf.project(view.id, primary.tab, primary.sub)}>
              {primary.label}
            </a>
          )}
        </div>
      </div>
      <ExportNotice outcome={exported} />
      {view.computed.finalReadyNotClosed ? (
        <div className="notice" style={{ marginTop: 16 }} role="status">
          <Pill tone="good">{TEXTS.t041}</Pill>
          <p>{TEXTS.t177}</p>
          <div className="act">
            <a className="btn" href={hrefOf.project(view.id, 'transferencia')}>
              {TEXTS.t178}
            </a>
          </div>
        </div>
      ) : null}
      {view.notices.map((notice) => (
        <div className="notice" key={notice} style={{ marginTop: 16 }} role="status">
          <Pill tone="neutral">Aviso</Pill>
          <p>{notice}</p>
        </div>
      ))}
      {isPlant ? (
        <PlantKpis view={view} today={today} />
      ) : (
        <InstrumentStrip label="Indicadores del proyecto" model={stripModel('project', { view, today })} />
      )}
      <nav className="tabs" aria-label="Secciones del proyecto">
        {tabs.map(([key, label]) => (
          <a key={key} href={hrefOf.project(view.id, key)} aria-current={key === active ? 'page' : undefined}>
            {label}
          </a>
        ))}
      </nav>
      {active === 'resumen' ? (
        isPlant ? (
          <>
            {plantScreens?.summary({ view, today })}
            <div className="row3">
              <HealthPanel view={view} />
              <GeneralPanel view={view} />
            </div>
          </>
        ) : (
          <Summary view={view} />
        )
      ) : active === 'datos' ? (
        <GeneralTab client={client} view={view} onSaved={onSaved} />
      ) : active === 'levantamiento' && isPlant ? (
        plantScreens?.levantamiento({ client, view, sub: sub ?? '', today, onSaved })
      ) : (
        <SectionView
          client={client}
          view={view}
          tab={active}
          today={today}
          onSaved={onSaved}
          transferSeed={plantScreens?.transferSeed}
          scheduleTemplate={plantScreens?.scheduleTemplate}
        />
      )}
    </>
  );
}
