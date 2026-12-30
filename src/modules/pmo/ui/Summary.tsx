import type { ReactNode } from 'react';
import type { ProjectView } from '../../../renderer/api';
import { hrefOf } from '../../../renderer/route';
import { Pill } from '../../../renderer/ui/Pill';
import { StateMark } from '../../../renderer/ui/StateMark';
import { anchorLevel } from '../domain/classify';
import type { ControlPoint } from '../domain/control-points';
import { ANCHOR_LABELS, ANCHORS, type HealthStatus, type Level } from '../domain/types';
import type { ControlPointRecord } from '../model';
import { fmt1, fmt2, fmtInt } from '../../../renderer/ui/format';
import { NO_PROGRESS, ORIGIN_TEXT } from './origin';
import { PulseTrack, usePrefersReducedMotion } from './PulseTrack';
import { pulseModel } from './pulse-model';

// Resumen del proyecto (boceto pmo-proyecto.html): matriz de Puntos de Control con la línea de vida PULSE, y los
// paneles Nivel de gobierno, Salud y Datos generales. Todo lo mostrado se deriva al leer (plan §2).

const Dash = ({ label }: { label: string }) => (
  <span className="dash" role="img" aria-label={label}>
    —
  </span>
);

const stripPrefix = (name: string) => name.replace(/^PC\d\s+/, '');

export function Summary({ view }: { view: ProjectView }) {
  return (
    <>
      <section className="panel" aria-labelledby="h-pc">
        <div className="panel-h">
          <h2 id="h-pc">Puntos de Control</h2>
          <span className="meta">{matrixMeta(view)}</span>
        </div>
        <Matrix view={view} />
      </section>
      <div className="row3">
        <LevelPanel view={view} />
        <HealthPanel view={view} />
        <GeneralPanel view={view} />
      </div>
    </>
  );
}

function matrixMeta(view: ProjectView): string {
  const c = view.computed.classification;
  if (c.kind !== 'classified') return '';
  const veto = view.computed.controlPoints?.some((p) => p.cyberOtVeto) ?? false;
  return `Nivel ${c.level}${veto ? ' · ancla activa: PC2 a PC5 con conformidad Ciber/OT' : ''}`;
}

const MATRIX_LABELS = [
  '',
  'Punto de Control',
  'Modo de aprobación',
  'Quién aprueba',
  'Conformidad Ciber/OT',
  'Fecha planificada',
  'Fecha real',
  'Decisión',
];

function Matrix({ view }: { view: ProjectView }) {
  const points = view.computed.controlPoints;
  const c = view.computed.classification;
  if (points === null) {
    return (
      <div className="empty-matrix">
        La matriz aparece cuando el proyecto tenga nivel de gobierno.{' '}
        {c.kind === 'unclassified' ? `Complete la clasificación. ${c.reason}.` : ''}
      </div>
    );
  }
  const next = view.computed.nextControlPoint;
  const nextN = next !== null && next.kind === 'next' ? next.n : null;
  const approved = points.filter((p) => isApproved(view.controlPoints.find((r) => r.n === p.n))).length;
  const phaseAt = points.findIndex((p) => p.phase === view.general.phase);
  const model = pulseModel({
    stations: 7,
    approved,
    currentIndex: phaseAt >= 0 ? phaseAt : Math.min(approved, points.length - 1),
    health: view.computed.health.status,
  });
  return (
    <div className="matrix">
      <PulseLine model={model} health={view.computed.health.status} />
      <div className="col labels" aria-hidden="true">
        {MATRIX_LABELS.map((label, i) => (
          <div key={label || 'station'} className={`cell${i === 0 ? ' station' : ''}`}>
            {label}
          </div>
        ))}
      </div>
      {points.map((point) => (
        <Column
          key={point.n}
          point={point}
          record={view.controlPoints.find((r) => r.n === point.n)}
          current={view.general.phase === point.phase}
          isNext={point.n === nextN}
        />
      ))}
    </div>
  );
}

const APPROVED = new Set(['Aprobar', 'Aprobar con condiciones']);
const isApproved = (record: ControlPointRecord | undefined): boolean =>
  record !== undefined && APPROVED.has(record.decision);

function PulseLine({ model, health }: { model: ReturnType<typeof pulseModel>; health: HealthStatus }) {
  const animate = !usePrefersReducedMotion();
  return <PulseTrack model={model} animate={animate} health={health} />;
}

function decisionCell(record: ControlPointRecord | undefined, isNext: boolean): ReactNode {
  switch (record?.decision) {
    case 'Aprobar':
      return <Pill tone="good">Aprobado</Pill>;
    case 'Aprobar con condiciones':
      return <Pill tone="good">Con condiciones</Pill>;
    case 'En espera':
      return <Pill tone="neutral">En espera</Pill>;
    case 'No aprobar':
      return <Pill tone="crit">No aprobado</Pill>;
    default:
      return isNext ? <Pill tone="neutral">Pendiente</Pill> : <Dash label="Sin decisión" />;
  }
}

function conformityCell(
  point: ControlPoint,
  record: ControlPointRecord | undefined,
  isNext: boolean,
): ReactNode {
  if (!point.cyberOtVeto) return <Dash label="No aplica" />;
  switch (record?.cyberOtConformity) {
    case 'Conforme':
      return <Pill tone="good">Conforme</Pill>;
    case 'Con observaciones':
      return <Pill tone="warn">Con observaciones</Pill>;
    case 'Veto':
      return <Pill tone="crit">Veto</Pill>;
    default:
      return (
        <span className="veto">
          {isNext ? 'Pendiente' : 'Requerida'}
          <small>con veto</small>
        </span>
      );
  }
}

function Column({
  point,
  record,
  current,
  isNext,
}: {
  point: ControlPoint;
  record: ControlPointRecord | undefined;
  current: boolean;
  isNext: boolean;
}) {
  const done = record !== undefined && APPROVED.has(record.decision);
  const na = !point.applies;
  return (
    <div
      className={`col${done ? ' done' : ''}${current ? ' current' : ''}${isNext ? ' next' : ''}`}
      role="group"
      aria-label={`${point.name}${na ? ' (no aplica)' : ''}`}
    >
      <div className="cell station" data-label="">
        <div className="dot" aria-hidden="true">
          {done ? (
            <svg width="9" height="9" viewBox="0 0 10 10">
              <path d="M2 5.2 4.2 7.4 8 3" fill="none" stroke="currentColor" strokeWidth="1.6" />
            </svg>
          ) : null}
        </div>
        <div className="phase">
          <b>{point.phase}</b>
          {current ? <span className="now">Fase actual</span> : null}
        </div>
      </div>
      <div className="cell" data-label="Punto de Control">
        <span className="pcname">
          <span className="mono">PC{point.n}</span>
          <small>{stripPrefix(point.name)}</small>
        </span>
      </div>
      {na ? (
        <div className="cell" data-label="No aplica" style={{ gridRow: 'span 6' }}>
          <small className="muted">{point.notApplicableReason ?? 'No aplica'}</small>
        </div>
      ) : (
        <>
          <div className="cell" data-label="Modo">
            {point.mode}
          </div>
          <div className="cell" data-label="Quién aprueba">
            {point.approvers}
          </div>
          <div className="cell" data-label="Ciber/OT">
            {conformityCell(point, record, isNext)}
          </div>
          <div className="cell num" data-label="Planificada">
            {record?.plannedDate ?? <Dash label="Sin fecha" />}
          </div>
          <div className="cell num" data-label="Real">
            {record?.actualDate ?? <Dash label="Sin fecha" />}
          </div>
          <div className="cell" data-label="Decisión">
            {decisionCell(record, isNext)}
          </div>
        </>
      )}
    </div>
  );
}

const IMPLICATIONS: Record<Level, string> = {
  Estratégico: 'Los 7 Puntos de Control son formales.',
  Estándar: 'PC2 a PC5 en reunión breve; el resto, visto bueno ágil.',
  Simple: 'Los 7 Puntos de Control con visto bueno ágil.',
};

function LevelPanel({ view }: { view: ProjectView }) {
  const c = view.computed.classification;
  const veto = view.computed.controlPoints?.some((p) => p.cyberOtVeto) ?? false;
  return (
    <section className="panel" aria-labelledby="h-nivel">
      <div className="panel-h">
        <h2 id="h-nivel">Nivel de gobierno</h2>
        <span className="meta">Parámetros del equipo</span>
      </div>
      {c.kind === 'unclassified' ? (
        <>
          <div className="lead">
            <span className="pill neutral" style={{ height: 28, fontSize: 14 }}>
              Sin clasificar
            </span>
          </div>
          <p className="lead-sub">{c.reason}.</p>
        </>
      ) : (
        <>
          <div className="lead">{c.level}</div>
          <p className="lead-sub" style={{ marginBottom: 0 }}>
            {c.decidedBy === 'score' ? (
              'Por puntaje ponderado.'
            ) : (
              <>
                Lo eleva el ancla <strong>{ANCHOR_LABELS[c.decidedBy]}</strong>. Por puntaje sería{' '}
                {c.levelByScore}.
              </>
            )}
          </p>
          <dl className="kv">
            <dt>Presupuesto aprobado</dt>
            <dd>
              <span className="num">{fmtInt(view.general.approvedBudgetUsd ?? 0)}</span>{' '}
              <small>USD → puntaje {c.budgetScore}</small>
            </dd>
            <dt>Duración planificada</dt>
            <dd>
              <span className="num">{fmt1(c.durationMonths)}</span>{' '}
              <small>meses → puntaje {c.durationScore}</small>
            </dd>
            <dt>Puntaje ponderado</dt>
            <dd>
              <span className="num">{fmt2(c.weightedScore)}</span> <small>→ {c.levelByScore}</small>
            </dd>
            {ANCHORS.map((a) => {
              const rating = view.classification.anchors[a];
              const raises = anchorLevel(a, rating);
              return (
                <div key={a} style={{ display: 'contents' }} className={c.decidedBy === a ? 'decider' : ''}>
                  <dt>{ANCHOR_LABELS[a]}</dt>
                  <dd>
                    {rating === null ? <Dash label="Sin calificar" /> : <span className="num">{rating}</span>}{' '}
                    <small>→ {raises ?? 'no eleva'}</small>
                  </dd>
                </div>
              );
            })}
          </dl>
          <p className="implica-h">Qué implica</p>
          <ul className="implica">
            <li>{IMPLICATIONS[c.level]}</li>
            {veto ? <li>PC2 a PC5 llevan conformidad Ciber/OT, que puede vetar.</li> : null}
            <li>
              Un riesgo Alto se escala al Patrocinador
              {c.level === 'Estratégico' ? ' y al Comité Directivo' : ''}.
            </li>
          </ul>
        </>
      )}
      <div className="foot">
        <a className="link" href={hrefOf.project(view.id, 'clasificacion')}>
          Ver clasificación
        </a>
      </div>
    </section>
  );
}

export function HealthPanel({ view }: { view: ProjectView }) {
  const h = view.computed.health;
  return (
    <section className="panel" aria-labelledby="h-salud">
      <div className="panel-h">
        <h2 id="h-salud">Salud</h2>
        <span className="meta">Resume 4 señales: riesgos, hitos, calidad y presupuesto</span>
      </div>
      <div className="lead">
        <StateMark state={h.status} />
      </div>
      <p className="lead-sub" style={{ marginBottom: 0 }}>
        {h.cause === undefined ? (
          'Las cuatro señales están bien.'
        ) : (
          <>
            La señal que hoy más atención pide es <strong>{h.cause.toLowerCase()}</strong>.
          </>
        )}
      </p>
      <ul className="signals">
        {h.signals.map((s) => (
          <li key={s.name}>
            <span className="name">{s.name}</span>
            <span>
              {s.computed ? <StateMark state={s.status} /> : <Pill tone="neutral">Sin calcular</Pill>}
              <span className="why">{s.reason}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="foot">
        <a className="link" href={hrefOf.project(view.id, 'raid')}>
          Ver RAID
        </a>
      </div>
    </section>
  );
}

export function GeneralPanel({ view }: { view: ProjectView }) {
  const g = view.general;
  const { vigentes } = view.computed;
  const c = view.computed.classification;
  const text = (v: string | null, label: string) => (v === null || v === '' ? <Dash label={label} /> : v);
  const rows: [string, ReactNode][] = [
    ['Fase actual', text(g.phase, 'Sin fase')],
    ['Dueño del negocio', text(g.businessOwner, 'Sin dato')],
    ['Patrocinador', text(g.sponsor, 'Sin dato')],
    ['Gerente de proyecto', text(g.projectManager, 'Sin dato')],
    ['Socio de negocio de TI', text(g.itBusinessPartner, 'Sin dato')],
    ['Ubicación', text(g.location, 'Sin dato')],
    ['Tipo de proyecto', text(g.projectType, 'Sin dato')],
    [
      'Fechas',
      g.startDate === null || g.plannedEndDate === null ? (
        <Dash label="Sin fechas" />
      ) : (
        <>
          <span className="num">{g.startDate}</span> <small>a</small>{' '}
          <span className="num">{g.plannedEndDate}</span>
        </>
      ),
    ],
    [
      'Duración planificada',
      c.kind === 'classified' ? (
        <>
          <span className="num">{fmt1(c.durationMonths)}</span> <small>meses</small>
        </>
      ) : (
        <Dash label="Sin calcular" />
      ),
    ],
    [
      'Presupuesto aprobado',
      g.approvedBudgetUsd === null ? (
        <Dash label="Sin dato" />
      ) : (
        <>
          <span className="num">{fmtInt(g.approvedBudgetUsd)}</span> <small>USD</small>
        </>
      ),
    ],
    [
      'Presupuesto ejecutado',
      g.executedBudgetUsd === null ? (
        <Dash label="Sin dato" />
      ) : (
        <>
          <span className="num">{fmtInt(g.executedBudgetUsd)}</span> <small>USD</small>
        </>
      ),
    ],
    [
      'Avance del cronograma',
      vigentes.progressPct === null ? (
        <>
          <Dash label="Sin dato" />
          <span className="cr-kvsrc">{NO_PROGRESS}</span>
        </>
      ) : (
        <>
          <span className="num">{fmt1(vigentes.progressPct)}</span> <small>%</small>
          <span className="cr-kvsrc">{ORIGIN_TEXT[vigentes.progressSource ?? 'referencia']}</span>
        </>
      ),
    ],
  ];
  if (vigentes.progressSource === 'cronograma' && g.scheduleProgressPct !== null)
    rows.push([
      'Avance de referencia',
      <>
        <span className="num">{fmt1(g.scheduleProgressPct)}</span> <small>%</small>
        <span className="cr-kvsrc">{ORIGIN_TEXT.referencia} · no cuenta</span>
      </>,
    ]);
  return (
    <section className="panel" aria-labelledby="h-datos">
      <div className="panel-h">
        <h2 id="h-datos">Datos generales</h2>
        <span className="meta">Estado: {g.status ?? 'sin estado'}</span>
      </div>
      <dl className="kv" style={{ marginTop: 0 }}>
        {rows.map(([k, v]) => (
          <div key={k} style={{ display: 'contents' }}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <div className="foot">
        <a className="link" href={hrefOf.project(view.id, 'datos')}>
          Editar datos
        </a>
      </div>
    </section>
  );
}
