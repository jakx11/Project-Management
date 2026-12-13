import { ExportButton, ExportNotice, type ExportOutcome } from './ExportButton';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { Client, ProjectView } from '../../../renderer/api';
import { hrefOf } from '../../../renderer/route';
import { PageHeader } from '../../../renderer/ui/PageHeader';
import { HealthPill, Pill } from '../../../renderer/ui/Pill';
import { UI_TEXTS } from '../import/reasons';
import { TEXTS } from '../transfer/texts';
import { splitTitle } from '../../../renderer/ui/title';
import { GeneralTab } from './GeneralTab';
import { Kpis } from './Kpis';
import { daysBetween, longDate, todayIso, when } from './format';
import { SectionView } from './sections';
import { Summary } from './Summary';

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
  const next = view.computed.nextControlPoint;
  const primary =
    view.computed.classification.kind === 'unclassified'
      ? { label: 'Completar clasificación', tab: 'clasificacion' }
      : next !== null && next.kind === 'next'
        ? { label: `Registrar decisión de PC${String(next.n)}`, tab: 'pc' }
        : null;
  const published = view.publicationStatus === 'Publicado';

  const classification = view.computed.classification;
  const title = splitTitle(view.general.name);
  // Solo si la transferencia empezó (se guardó): sin ella no hay veredicto ni aviso.
  const transfer = view.computed.transfer;

  return (
    <>
      <PageHeader
        eyebrow={`Proyecto · ${classification.kind === 'classified' ? `Nivel ${classification.level}` : 'Sin clasificar'}`}
        id={view.id}
        {...title}
        meta={
          <>
            <HealthPill status={view.computed.health.status} />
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
      <div className="titlerow">
        <p className="finding">{finding(view, today)}</p>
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
          {/* D2: junto a «Exportar a Excel», también en un proyecto cerrado (completar no lo reabre, EDGE-3). */}
          <a className="btn" href={hrefOf.import(view.id)}>
            {UI_TEXTS.importFromExcel}
          </a>
          {primary === null ? null : (
            <a className="btn primary" href={hrefOf.project(view.id, primary.tab)}>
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
      <Kpis view={view} today={today} />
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
        <GeneralTab client={client} view={view} onSaved={(v) => setLoad({ status: 'ready', view: v })} />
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
