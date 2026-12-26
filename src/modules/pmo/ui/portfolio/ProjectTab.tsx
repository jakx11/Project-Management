import { useMemo, type CSSProperties, type ReactNode } from 'react';
import { Pill, HealthPill, type Tone } from '../../../../renderer/ui/Pill';
import { StateIcon } from '../../../../renderer/ui/icons';
import { classify, type Classified } from '../../domain/classify';
import { ALL_APPROVED_MESSAGE, controlPoints, type ControlPoint } from '../../domain/control-points';
import { formatDecimal } from '../../domain/format';
import type { MilestoneStatus } from '../../domain/health';
import { ANCHOR_LABELS } from '../../domain/types';
import {
  benefitsByProject,
  milestoneAlerts,
  resolveVigentes,
  riskMatrix,
  summarize,
} from '../../portfolio/aggregate';
import {
  NO_FILTERS,
  NO_MANAGER,
  NO_TYPE,
  type AggregateOptions,
  type BenefitLine,
  type ProjectRow,
  type RiskItem,
} from '../../portfolio/aggregate-types';
import type { PortfolioProject } from '../../portfolio/model';
import { classificationInputOf, teamParamsOf } from '../../portfolio/team-params';
import { Dash } from '../list-parts';
import { ORIGIN_TEXT } from '../origin';
import { daysBetween, longDate } from '../../../../renderer/ui/format';
import { ProjectTransfer } from './ProjectTransfer';
import type { TabProps } from './tab-types';
import './ProjectTab.css';

// T117: pestaña Proyecto del Tablero (boceto aprobado 2026-12-06; AC2 y AC10). Solo lectura: el nivel, la salud, el
// riesgo, los Puntos de Control y el avance de beneficios los calcula el dominio (directo o por los agregados); aquí
// solo se dibujan. Todo estado va en texto y glifo.

const plural = (n: number, one: string, many: string): string => `${String(n)} ${n === 1 ? one : many}`;
const num = (n: number): string => formatDecimal(n, Number.isInteger(n) ? 0 : 1);

export function ProjectTab({ projects, cutoff, projectKey }: TabProps) {
  const project = projectKey === null ? undefined : projects.find((p) => p.key === projectKey);
  if (project === undefined) return <EmptyProject projectKey={projectKey} />;
  return <ProjectDetail project={project} cutoff={cutoff} />;
}

function EmptyProject({ projectKey }: { projectKey: string | null }) {
  return (
    <section className="panel" aria-labelledby="prj-h-vacio">
      <div className="panel-h">
        <h2 id="prj-h-vacio">Proyecto</h2>
      </div>
      <p className="mini-empty">
        {projectKey === null
          ? 'Elija un proyecto en el selector de la barra de filtros para ver su detalle.'
          : `El proyecto ${projectKey} no está en la última lectura. Elija otro en el selector de la barra de filtros.`}
      </p>
    </section>
  );
}

/** Todo lo que se muestra de un proyecto, calculado por el dominio y los agregados con el corte activo. */
function useProjectView(project: PortfolioProject, cutoff: string) {
  return useMemo(() => {
    // Solo este proyecto y sin filtros: el selector puede elegir uno cerrado u oculto por los filtros de la lista.
    const opts: AggregateOptions = { cutoff, filters: NO_FILTERS, includeClosed: true };
    const only = [project];
    const row = summarize(only, opts).rows[0];
    if (row === undefined) throw new Error('El resumen no listó el proyecto');
    const classification = classify(classificationInputOf(project), teamParamsOf(project));
    const points =
      classification.kind === 'classified'
        ? controlPoints(
            classification.level,
            project.classification.anchors,
            project.benefits.flatMap((b) => (b.type === null ? [] : [{ type: b.type }])),
          )
        : null;
    const overdue = new Map(
      milestoneAlerts(only, opts).overdue.map((a) => [`${a.milestoneId ?? ''}|${a.name}|${a.date}`, a]),
    );
    return {
      row,
      classified: classification.kind === 'classified' ? classification : null,
      points,
      overdue,
      raid: riskMatrix(only, { ...opts, status: 'todos' }).items,
      benefits: benefitsByProject(only, opts)[0] ?? null,
    };
  }, [project, cutoff]);
}

function ProjectDetail({ project, cutoff }: { project: PortfolioProject; cutoff: string }) {
  const view = useProjectView(project, cutoff);
  const { row } = view;
  return (
    <>
      <ProjectHead project={project} row={row} />
      {project.warnings.length > 0 ? (
        <div className="notice prj-warnings" role="status">
          <Pill tone="warn">Avisos de lectura</Pill>
          <ul>
            {project.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="grid2 prj-first">
        <HealthPanel row={row} />
        {row.isPlant ? (
          <PlantPanel project={project} row={row} cutoff={cutoff} />
        ) : (
          <LevelPanel row={row} classified={view.classified} />
        )}
      </div>
      {row.isPlant ? (
        <PlantGates row={row} cutoff={cutoff} />
      ) : (
        <RoutePanel project={project} row={row} points={view.points} cutoff={cutoff} />
      )}
      <div className="grid2 one">
        <MilestonesPanel project={project} overdue={view.overdue} cutoff={cutoff} />
        <RaidPanel items={view.raid} />
      </div>
      {row.isPlant ? null : (
        <div className="grid2 wr">
          <TestsPanel project={project} />
          <BenefitsPanel benefits={view.benefits} />
        </div>
      )}
      <ProjectTransfer project={project} row={row} />
    </>
  );
}

function ProjectHead({ project, row }: { project: PortfolioProject; row: ProjectRow }) {
  const g = project.general;
  return (
    <div className="prj-head">
      <h2>
        <span className="id">{project.key}</span> {g.name}
      </h2>
      {row.closed ? <Pill tone="neutral">Cerrado</Pill> : <HealthPill status={row.health} />}
      <span className="tag">{row.isPlant ? 'Planta nueva' : (row.level ?? 'Sin clasificar')}</span>
      {g.status === null ? null : <span className="tag">{g.status}</span>}
      <div className="meta">
        <span>
          <b>{g.projectManager ?? NO_MANAGER}</b>
          {g.projectManager === null ? '' : ' · gerente'}
        </span>
        <span>{g.phase ?? 'Sin fase'}</span>
        <span>{g.projectType ?? NO_TYPE}</span>
        <span>{`Archivo: ${project.source.file}`}</span>
        <span>
          {g.startDate !== null && g.plannedEndDate !== null
            ? `${longDate(g.startDate)} a ${longDate(g.plannedEndDate)}`
            : 'Sin fechas de inicio y fin'}
        </span>
      </div>
    </div>
  );
}

function HealthPanel({ row }: { row: ProjectRow }) {
  return (
    <section className="panel" aria-labelledby="prj-h-salud">
      <div className="panel-h">
        <h2 id="prj-h-salud">Salud: la peor de cuatro señales</h2>
      </div>
      <div className="healthbig">
        {row.closed ? <Pill tone="neutral">Cerrado</Pill> : <HealthPill status={row.health} />}
        <span className="muted">
          {row.healthCause === null
            ? 'Las cuatro señales están en orden'
            : `La define la señal de ${row.healthCause}`}
        </span>
      </div>
      <ul className="signals prj-signals">
        {row.signals.map((s) => (
          <li key={s.name} className={s.name === row.healthCause ? 'decider' : undefined}>
            <span className="name">{s.name}</span>
            <span>
              {s.status === null ? (
                <Pill tone="neutral">Sin calcular</Pill>
              ) : (
                <HealthPill status={s.status} />
              )}
              <span className="why">{s.reason}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Planta (CA-17): avance, paso actual y compuertas, sin edición. */
function PlantPanel({
  project,
  row,
  cutoff,
}: {
  project: PortfolioProject;
  row: ProjectRow;
  cutoff: string;
}) {
  const { plant } = row;
  const source = resolveVigentes([project], cutoff)[0]?.vigentesSource?.progress;
  return (
    <section className="panel" aria-labelledby="prj-h-lev">
      <div className="panel-h">
        <h2 id="prj-h-lev">Levantamiento de la planta</h2>
      </div>
      {plant === null ? (
        <div className="notice" role="status">
          <Pill tone="warn">Ilegible</Pill>
          <p>{project.plantIssue ?? 'El Levantamiento no se pudo leer.'}</p>
        </div>
      ) : (
        <dl className="kv">
          <dt>Avance</dt>
          <dd>
            {row.progressPct === null ? <Dash /> : `${formatDecimal(row.progressPct, 1)} %`}
            {source == null ? null : <small className="sub1">{ORIGIN_TEXT[source]}</small>}
          </dd>
          <dt>Paso actual</dt>
          <dd>
            {plant.nextStep === null
              ? 'Todas las compuertas listas'
              : `Paso ${String(plant.nextStep.n)} · ${plant.nextStep.name}`}
          </dd>
          <dt>Compuertas listas</dt>
          <dd>{plant.gatesReady} de 12</dd>
        </dl>
      )}
    </section>
  );
}

function PlantGates({ row, cutoff }: { row: ProjectRow; cutoff: string }) {
  const { plant } = row;
  if (plant === null) return null;
  return (
    <div className="grid2 one">
      <section className="panel sec" aria-labelledby="prj-h-compuertas">
        <div className="panel-h">
          <h2 id="prj-h-compuertas">Compuertas de los 12 pasos</h2>
        </div>
        <ol className="prj-gates">
          {plant.steps.map((s) => (
            <li key={s.n}>
              <span>
                {s.n}. {s.name}
              </span>
              <span className="muted">
                {s.done} de {s.active} puntos
              </span>
              {s.gateReady ? <Pill tone="good">Lista</Pill> : <Pill tone="neutral">Pendiente</Pill>}
            </li>
          ))}
        </ol>
      </section>
      <section className="panel" aria-labelledby="prj-h-fechas">
        <div className="panel-h">
          <h2 id="prj-h-fechas">Fechas clave</h2>
        </div>
        <dl className="kv">
          {plant.keyDates.map((k) => (
            <div key={k.key} style={{ display: 'contents' }}>
              <dt>{k.name}</dt>
              <dd>
                {k.date === null ? 'Sin fecha' : longDate(k.date)}
                {k.date !== null && k.date < cutoff && !k.stepsReady ? (
                  <span className="sub1 late">Vencida</span>
                ) : null}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}

/** Posición (0 a 100) del puntaje en la escala de calificaciones de 1 a 5. */
const scalePosition = (score: number): number => Math.min(100, Math.max(0, ((score - 1) / 4) * 100));

function LevelPanel({ row, classified }: { row: ProjectRow; classified: Classified | null }) {
  return (
    <section className="panel" aria-labelledby="prj-h-nivel">
      <div className="panel-h">
        <h2 id="prj-h-nivel">Nivel de gobierno y cómo se obtuvo</h2>
      </div>
      {classified === null ? (
        <div className="notice" role="status">
          <Pill tone="neutral">Sin clasificar</Pill>
          <p>
            {row.unclassifiedReason ?? 'Sin clasificar'}. No tiene nivel ni matriz de Puntos de Control hasta
            completarlas en «Mis proyectos».
          </p>
        </div>
      ) : (
        <LevelDetail c={classified} />
      )}
    </section>
  );
}

function LevelDetail({ c }: { c: Classified }) {
  const score = formatDecimal(c.weightedScore, 2);
  const byAnchor = c.decidedBy !== 'score';
  return (
    <>
      <div className="prj-level">
        <span className="tag big">{c.level}</span>
        <span className="muted">{c.reason}</span>
      </div>
      <div
        className="prj-scale"
        style={{ '--pos': `${String(scalePosition(c.weightedScore))}%` } as CSSProperties}
        role="img"
        aria-label={`Puntaje ponderado ${score} sobre una escala de 1 a 5`}
      >
        <span className="fill" />
        <span className="dot" />
        <span className="sv">{score}</span>
        <span className="tk lo">1</span>
        <span className="tk hi">5</span>
      </div>
      <dl className="lv-grid">
        <div>
          <dt>Por puntaje</dt>
          <dd>{c.levelByScore}</dd>
        </div>
        <div>
          <dt>Por anclas</dt>
          <dd>
            {c.levelByAnchors}
            {byAnchor ? ` · ${ANCHOR_LABELS[c.decidedBy as keyof typeof ANCHOR_LABELS]}` : ''}
          </dd>
        </div>
        <div>
          <dt>Lo decide</dt>
          <dd>
            {byAnchor
              ? `El ancla ${ANCHOR_LABELS[c.decidedBy as keyof typeof ANCHOR_LABELS]}`
              : 'El puntaje ponderado'}
          </dd>
        </div>
      </dl>
    </>
  );
}

type PcState = 'A' | 'C' | 'P' | 'X' | 'V';

function pcState(point: ControlPoint, project: PortfolioProject): { state: PcState; label: string } {
  if (!point.applies) return { state: 'X', label: 'No aplica' };
  const record = project.controlPoints.find((c) => c.n === point.n);
  if (record?.cyberOtConformity === 'Veto') return { state: 'V', label: 'Bloqueado por veto Ciber/OT' };
  switch (record?.decision) {
    case 'Aprobar':
      return { state: 'A', label: 'Aprobado' };
    case 'Aprobar con condiciones':
      return { state: 'C', label: 'Aprobado con condiciones' };
    case 'En espera':
    case 'No aprobar':
      return { state: 'P', label: record.decision };
    default:
      return { state: 'P', label: 'Pendiente' };
  }
}

function PcMark({ state }: { state: PcState }) {
  if (state === 'A' || state === 'C') return <StateIcon glyph="ok" size={12} />;
  if (state === 'V') return <StateIcon glyph="crit" size={12} />;
  if (state === 'X')
    return (
      <svg className="ico" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
        <path d="M3 6h6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    );
  return null;
}

function RoutePanel({
  project,
  row,
  points,
  cutoff,
}: {
  project: PortfolioProject;
  row: ProjectRow;
  points: ControlPoint[] | null;
  cutoff: string;
}) {
  const next = row.nextControlPoint;
  return (
    <section className="panel sec" aria-labelledby="prj-h-ruta">
      <div className="panel-h">
        <h2 id="prj-h-ruta">Ruta de Puntos de Control, de PC1 a PC7</h2>
        <span className="meta">
          {points === null
            ? ''
            : `${String(next.approvedCount)} de ${String(next.applicableCount)} que aplican, aprobados`}
        </span>
      </div>
      {points === null ? (
        <div className="empty">
          <p>Sin clasificar: no hay matriz de Puntos de Control.</p>
        </div>
      ) : (
        <>
          <ol className="route">
            {points.map((point) => {
              const { state, label } = pcState(point, project);
              const isNext = next.kind === 'next' && next.n === point.n;
              const late = isNext && next.plannedDate !== null && next.plannedDate < cutoff;
              return (
                <li key={point.n} className={`s-${state}${isNext ? ' next' : ''}`}>
                  <span className="st">
                    <PcMark state={state} />
                  </span>
                  <h3>
                    <span className="k">{`PC${String(point.n)}`}</span>
                    {point.name.replace(/^PC\d\s*/, '')}
                  </h3>
                  <p className="stx">{label}</p>
                  {isNext && next.plannedDate !== null ? (
                    <p>
                      {`Fecha planificada: ${longDate(next.plannedDate)}`}
                      {late ? (
                        <span className="late">{` · vencida hace ${String(daysBetween(next.plannedDate, cutoff))} d`}</span>
                      ) : null}
                    </p>
                  ) : null}
                  {isNext ? <span className="nx">Siguiente</span> : null}
                </li>
              );
            })}
          </ol>
          {next.kind === 'allApproved' ? <p className="mini-empty">{ALL_APPROVED_MESSAGE}</p> : null}
          <p className="note">Los Puntos de Control no entran en la salud: ni el veto Ciber/OT la cambia.</p>
        </>
      )}
    </section>
  );
}

const MILESTONE_TONE: Record<MilestoneStatus, Tone> = {
  Saludable: 'good',
  Completado: 'good',
  Atención: 'warn',
  'En riesgo': 'warn',
  Crítico: 'crit',
};

function MilestonesPanel({
  project,
  overdue,
  cutoff,
}: {
  project: PortfolioProject;
  overdue: Map<string, unknown>;
  cutoff: string;
}) {
  const ms = project.milestones;
  return (
    <section className="panel" aria-labelledby="prj-h-hitos">
      <div className="panel-h">
        <h2 id="prj-h-hitos">Hitos</h2>
        <span className="meta">{ms.length}</span>
      </div>
      {ms.length === 0 ? (
        <div className="empty">
          <p>Este proyecto no tiene hitos.</p>
        </div>
      ) : (
        <div className="tablewrap free">
          <table className="data">
            <thead>
              <tr>
                <th scope="col">ID</th>
                <th scope="col">Hito</th>
                <th scope="col">Responsable</th>
                <th scope="col">Fecha</th>
                <th scope="col">Estado</th>
              </tr>
            </thead>
            <tbody>
              {ms.map((m, i) => {
                const late = m.date !== null && overdue.has(`${m.milestoneId ?? ''}|${m.name}|${m.date}`);
                return (
                  <tr key={`${m.milestoneId ?? ''}-${String(i)}`}>
                    <td className="mono id">{m.milestoneId ?? '—'}</td>
                    <td>
                      {m.name}
                      {m.owner === null ? (
                        <span className="warnline">
                          <StateIcon glyph="warn" size={10} />
                          Sin responsable
                        </span>
                      ) : null}
                    </td>
                    <td>{m.owner ?? <Dash />}</td>
                    <td className="nowrap">
                      {m.date === null ? (
                        <Dash />
                      ) : (
                        <>
                          {longDate(m.date)}
                          {late ? (
                            <span className="sub1 late">{`vencido hace ${String(daysBetween(m.date, cutoff))} d`}</span>
                          ) : null}
                        </>
                      )}
                    </td>
                    <td>
                      {m.status === null ? (
                        <Pill tone="neutral">Sin estado</Pill>
                      ) : (
                        <Pill tone={MILESTONE_TONE[m.status]}>{m.status}</Pill>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

const RISK_TONE = { Alto: 'crit', Medio: 'warn', Bajo: 'good' } as const;

function RaidPanel({ items }: { items: RiskItem[] }) {
  return (
    <section className="panel" aria-labelledby="prj-h-raid">
      <div className="panel-h">
        <h2 id="prj-h-raid">RAID</h2>
        <span className="meta">{plural(items.length, 'elemento', 'elementos')}</span>
      </div>
      {items.length === 0 ? (
        <div className="empty">
          <p>Sin elementos en el RAID.</p>
        </div>
      ) : (
        <div className="tablewrap free">
          <table className="data">
            <thead>
              <tr>
                <th scope="col">ID</th>
                <th scope="col">Elemento</th>
                <th scope="col" className="r">
                  P × I
                </th>
                <th scope="col">Nivel</th>
                <th scope="col">Estado</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r, i) => (
                <tr
                  key={`${r.itemId ?? ''}-${String(i)}`}
                  className={r.status === 'Cerrado' ? 'dim' : undefined}
                >
                  <td className="mono id">{r.itemId ?? '—'}</td>
                  <td>
                    {r.description ?? 'Sin descripción'}
                    <span className="sub1">{`${r.type} · ${r.owner ?? 'Sin responsable'}`}</span>
                    {r.affectedAnchor === null ? null : (
                      <span className="sub1">{`Ancla afectada: ${ANCHOR_LABELS[r.affectedAnchor]}`}</span>
                    )}
                  </td>
                  <td className="r">
                    {r.score ?? (r.affectedAnchor === null ? <Dash /> : <span>ancla</span>)}
                  </td>
                  <td>{r.level === null ? <Dash /> : <Pill tone={RISK_TONE[r.level]}>{r.level}</Pill>}</td>
                  <td>{r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

const SEVERITIES = ['Crítica', 'Alta', 'Media', 'Baja'] as const;
const RESULTS = ['Pasa', 'No pasa', 'Pendiente'] as const;

function TestsPanel({ project }: { project: PortfolioProject }) {
  const tests = project.tests;
  const rows: { label: string; match: (sev: string | null) => boolean }[] = [
    ...SEVERITIES.map((s) => ({ label: s, match: (sev: string | null) => sev === s })),
  ];
  const known = new Set<string>(SEVERITIES);
  if (tests.some((t) => t.severity === null || !known.has(t.severity))) {
    rows.push({ label: 'Sin severidad', match: (sev) => sev === null || !known.has(sev) });
  }
  return (
    <section className="panel" aria-labelledby="prj-h-pruebas">
      <div className="panel-h">
        <h2 id="prj-h-pruebas">Pruebas por severidad</h2>
        <span className="meta">{plural(tests.length, 'prueba', 'pruebas')}</span>
      </div>
      {tests.length === 0 ? (
        <p className="mini-empty">Este proyecto no tiene pruebas registradas.</p>
      ) : (
        <table className="prj-sev" aria-label="Pruebas por severidad y resultado">
          <thead>
            <tr>
              <th scope="col">Severidad</th>
              {RESULTS.map((r) => (
                <th key={r} scope="col" className="r">
                  {r}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const mine = tests.filter((t) => row.match(t.severity));
              return (
                <tr key={row.label}>
                  <th scope="row">{row.label}</th>
                  {RESULTS.map((result) => {
                    const count = mine.filter((t) => (t.result ?? 'Pendiente') === result).length;
                    const bad = result === 'No pasa' && count > 0;
                    return (
                      <td key={result} className={`r ${count === 0 ? 'zero' : bad ? 'bad' : ''}`}>
                        {count}
                        {bad ? (
                          <>
                            {' '}
                            <span aria-hidden="true">✕</span>
                          </>
                        ) : null}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}

function BenefitsPanel({
  benefits,
}: {
  benefits: { averageProgressPct: number | null; benefits: BenefitLine[] } | null;
}) {
  const lines = benefits?.benefits ?? [];
  const average = benefits?.averageProgressPct ?? null;
  return (
    <section className="panel" aria-labelledby="prj-h-beneficios">
      <div className="panel-h">
        <h2 id="prj-h-beneficios">Beneficios</h2>
        <span className="meta">
          {average === null ? 'sin medir' : `avance promedio ${formatDecimal(average, 0)} %`}
        </span>
      </div>
      {lines.length === 0 ? (
        <p className="mini-empty">Este proyecto no tiene beneficios registrados.</p>
      ) : (
        <div className="tablewrap free">
          <table className="data">
            <thead>
              <tr>
                <th scope="col">Beneficio · KPI</th>
                <th scope="col" className="r">
                  Base → meta
                </th>
                <th scope="col">Avance</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((b, i) => (
                <BenefitRow key={`${b.name}-${String(i)}`} line={b} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function BenefitRow({ line }: { line: BenefitLine }): ReactNode {
  const sub = [line.type ?? NO_TYPE, line.kpi].filter((x): x is string => x !== null).join(' · ');
  const range =
    line.baseline === null || line.target === null ? '—' : `${num(line.baseline)} → ${num(line.target)}`;
  return (
    <tr>
      <td>
        {line.name}
        <span className="sub1">{sub}</span>
      </td>
      <td className="r">
        {range}
        <small>{`real: ${line.actual === null ? 'sin medir' : num(line.actual)}`}</small>
      </td>
      <td>
        {line.progressPct === null ? (
          <span className="mt na">Sin medir</span>
        ) : (
          <div className="mt">
            <div className="meter g" aria-hidden="true">
              <i style={{ width: `${String(line.progressPct)}%` }} />
            </div>
            <b>{`${formatDecimal(line.progressPct, 0)} %`}</b>
          </div>
        )}
      </td>
    </tr>
  );
}
