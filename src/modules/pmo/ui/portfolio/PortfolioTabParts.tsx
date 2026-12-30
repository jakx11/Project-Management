import { Pill } from '../../../../renderer/ui/Pill';
import { StateMark } from '../../../../renderer/ui/StateMark';
import { StateIcon } from '../../../../renderer/ui/icons';
import type { HealthStatus, Level } from '../../domain/types';
import type { Kpis, ProjectRow } from '../../portfolio/aggregate-types';
import { dec, musd, plural } from './portfolio-tab-format';

// Piezas pequeñas de la pestaña Portafolio que comparten sus secciones: marca de proyecto, nivel y los seis indicadores.

export const HEALTH_TONE = { Saludable: 'good', Atención: 'warn', Crítico: 'crit' } as const;
export const HEALTH_GLYPH = { Saludable: 'ok', Atención: 'warn', Crítico: 'crit' } as const;

/** La marca del proyecto (clave con glifo de su salud): abre la pestaña Proyecto. El estado va en el nombre accesible. */
export function ProjectChip({
  projectKey,
  name,
  health,
  onOpen,
}: {
  projectKey: string;
  name: string;
  health: HealthStatus;
  onOpen: (key: string) => void;
}) {
  return (
    <button
      type="button"
      className={`pj ptab-pj ${HEALTH_TONE[health]}`}
      aria-label={`${projectKey}, ${name}, ${health}`}
      title={`${name} · ${health}`}
      onClick={() => {
        onOpen(projectKey);
      }}
    >
      <StateIcon glyph={HEALTH_GLYPH[health]} size={10} />
      {projectKey}
    </button>
  );
}

export const LevelTag = ({ level, plant = false }: { level: Level | null; plant?: boolean }) =>
  plant ? (
    <span className="tag">Planta nueva</span>
  ) : level === null ? (
    <Pill tone="neutral">Sin clasificar</Pill>
  ) : (
    <span className="tag">{level}</span>
  );

export const RowHealth = ({ row }: { row: ProjectRow }) =>
  row.closed ? <Pill tone="neutral">Cerrado</Pill> : <StateMark state={row.health} />;

const LEVELS_DESC: Level[] = ['Estratégico', 'Estándar', 'Simple'];

/** Los seis indicadores del portafolio, de los visibles con corte y filtros. */
export function KpiStrip({ kpis }: { kpis: Kpis }) {
  const levels = LEVELS_DESC.filter((l) => kpis.projects.byLevel[l] > 0).map(
    (l) => `${String(kpis.projects.byLevel[l])} ${l}`,
  );
  const { plants = 0 } = kpis.projects;
  if (plants > 0) levels.push(`${String(plants)} ${plants === 1 ? 'planta nueva' : 'plantas nuevas'}`);
  const { health, budget, highRisks, overdueMilestones, benefits } = kpis;
  return (
    <ul className="kpis ptab-k6" aria-label="Indicadores del portafolio">
      <li className="kpi">
        <p className="kl">Proyectos</p>
        <div className="kv num">{kpis.projects.total}</div>
        <p className="ks">
          {levels.join(' · ')}
          {kpis.projects.unclassified > 0 ? (
            <>
              {levels.length > 0 ? ' · ' : ''}
              <b>{kpis.projects.unclassified} sin clasificar</b>
            </>
          ) : null}
        </p>
      </li>
      <li className="kpi">
        <p className="kl">Salud</p>
        <div className="kv num">
          <span style={{ color: 'var(--crit)' }}>{health.Crítico}</span>
          <span className="sl">/</span>
          <span style={{ color: 'var(--warn)' }}>{health.Atención}</span>
          <span className="sl">/</span>
          <span style={{ color: 'var(--good)' }}>{health.Saludable}</span>
        </div>
        <div className="ptab-stack3" aria-hidden="true">
          <i className="c" style={{ flex: health.Crítico }} />
          <i className="a" style={{ flex: health.Atención }} />
          <i className="s" style={{ flex: health.Saludable }} />
        </div>
        <p className="ks">Crítico · Atención · Saludable</p>
      </li>
      <li className="kpi">
        <p className="kl">Presupuesto ejecutado</p>
        <div className="kv num">
          {budget.executedPct === null ? '—' : dec(budget.executedPct, 0)}
          <small>% del aprobado</small>
        </div>
        <div className="meter" aria-hidden="true">
          <i style={{ width: `${String(Math.min(100, budget.executedPct ?? 0))}%` }} />
        </div>
        <p className="ks">
          USD {musd(budget.executedUsd)} de {musd(budget.approvedUsd)}
        </p>
      </li>
      <li className="kpi">
        <p className="kl">Riesgos Altos vigentes</p>
        <div className="kv num crit">
          {highRisks.count > 0 ? <span aria-hidden="true">✕</span> : null}
          {highRisks.count}
        </div>
        <p className="ks crit">en {plural(highRisks.projects, 'proyecto', 'proyectos')}</p>
      </li>
      <li className="kpi">
        <p className="kl">Hitos vencidos</p>
        <div className="kv num warn">
          {overdueMilestones.count > 0 ? <span aria-hidden="true">!</span> : null}
          {overdueMilestones.count}
        </div>
        <p className="ks">pendientes con fecha anterior al corte</p>
      </li>
      <li className="kpi">
        <p className="kl">Beneficios</p>
        <div className="kv num">
          {benefits.averageProgressPct === null ? '—' : dec(benefits.averageProgressPct, 0)}
          <small>% de avance</small>
        </div>
        <div className="meter g" aria-hidden="true">
          <i style={{ width: `${String(benefits.averageProgressPct ?? 0)}%` }} />
        </div>
        <p className="ks">
          promedio de {plural(benefits.projects, 'proyecto', 'proyectos')} con beneficios medidos
        </p>
      </li>
    </ul>
  );
}
