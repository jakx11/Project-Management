import { ExportButton, ExportNotice, type ExportOutcome } from './ExportButton';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { Client, ProjectView } from '../../../renderer/api';
import { hrefOf } from '../../../renderer/route';
import { Pill } from '../../../renderer/ui/Pill';
import { GeneralForm } from './GeneralForm';
import { daysBetween, longDate, todayIso, when } from './format';
import { SectionView } from './sections';
import { Summary } from './Summary';

// Pantalla del proyecto (boceto pmo-proyecto.html). Pregunta: «¿Qué le falta para pasar su próximo Punto de
// Control?». La responde la frase bajo el título y el botón principal.

const TABS: [string, string][] = [
  ['resumen', 'Resumen'],
  ['clasificacion', 'Clasificación'],
  ['pc', 'Puntos de Control'],
  ['hitos', 'Hitos'],
  ['raid', 'RAID'],
  ['pruebas', 'Pruebas'],
  ['beneficios', 'Beneficios'],
];

type Load =
  { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; view: ProjectView };

function dueIn(days: number): ReactNode {
  if (days === 0) return 'hoy';
  const n = <span className="num">{Math.abs(days)}</span>;
  return days > 0 ? <>en {n} días</> : <>vencido hace {n} días</>;
}

function finding(view: ProjectView, today: string): ReactNode {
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
      Próximo: <strong>{nextControlPoint.name}</strong>
      {date === null ? ', sin fecha planificada' : `, el ${longDate(date)}`}
      {date === null ? null : <> ({dueIn(daysBetween(today, date))})</>}
      {point === undefined ? '' : `, ante ${point.approvers}`}.{' '}
      {nextControlPoint.blockedByVeto ? 'Bloqueado por veto Ciber/OT.' : ''}
    </>
  );
}

export function ProjectScreen({
  client,
  id,
  tab,
  today = todayIso(),
}: {
  client: Client;
  id: string;
  tab: string;
  today?: string;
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
      return { status: 'error', message: 'No se pudo abrir el proyecto. Vuelve a intentarlo.' };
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
        <div className="crumb">
          <a href={hrefOf.projects}>Mis proyectos</a>
          <span aria-hidden="true">/</span>
          <span className="mono">{id}</span>
        </div>
        <h1>
          <span className="id mono">{id}</span>
          <span className="sk" style={{ width: 280 }} />
        </h1>
        <p className="finding">
          <span className="sk" style={{ width: 420 }} />
        </p>
      </div>
    );
  }
  if (load.status === 'error') {
    return (
      <>
        <div className="crumb">
          <a href={hrefOf.projects}>Mis proyectos</a>
          <span aria-hidden="true">/</span>
          <span className="mono">{id}</span>
        </div>
        <h1>
          <span className="id mono">{id}</span>No se pudo abrir el proyecto
        </h1>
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
  const next = view.computed.nextControlPoint;
  const primary =
    view.computed.classification.kind === 'unclassified'
      ? { label: 'Completar clasificación', tab: 'clasificacion' }
      : next !== null && next.kind === 'next'
        ? { label: `Registrar decisión de PC${String(next.n)}`, tab: 'pc' }
        : null;
  const published = view.publicationStatus === 'Publicado';

  return (
    <>
      <div className="crumb">
        <a href={hrefOf.projects}>Mis proyectos</a>
        <span aria-hidden="true">/</span>
        <span className="mono">{view.id}</span>
      </div>
      <div className="titlerow">
        <div>
          <h1>
            <span className="id mono">{view.id}</span>
            {view.general.name}
          </h1>
          <p className="finding">{finding(view, today)}</p>
        </div>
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
          <ExportButton client={client} id={view.id} onOutcome={setExported} />
          {primary === null ? null : (
            <a className="btn primary" href={hrefOf.project(view.id, primary.tab)}>
              {primary.label}
            </a>
          )}
        </div>
      </div>
      <ExportNotice outcome={exported} />
      {view.notices.map((notice) => (
        <div className="notice" key={notice} style={{ marginTop: 16 }} role="status">
          <Pill tone="neutral">Aviso</Pill>
          <p>{notice}</p>
        </div>
      ))}
      <nav className="tabs" aria-label="Secciones del proyecto">
        {TABS.map(([key, label]) => (
          <a key={key} href={hrefOf.project(view.id, key)} aria-current={key === tab ? 'page' : undefined}>
            {label}
          </a>
        ))}
      </nav>
      {tab === 'resumen' ? (
        <Summary view={view} />
      ) : tab === 'datos' ? (
        <GeneralForm client={client} view={view} onSaved={(v) => setLoad({ status: 'ready', view: v })} />
      ) : (
        <SectionView
          client={client}
          view={view}
          tab={tab}
          today={today}
          onSaved={(v) => setLoad({ status: 'ready', view: v })}
        />
      )}
    </>
  );
}
