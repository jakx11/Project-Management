import { useState } from 'react';
import { benefitsByProject, benefitsByType } from '../../portfolio/aggregate';
import type { AggregateOptions, BenefitLine, ProjectBenefits } from '../../portfolio/aggregate-types';
import { NO_TYPE } from '../../portfolio/aggregate-types';
import type { PortfolioProject } from '../../portfolio/model';
import { Panel, ProjectButton, healthOf, type Rows } from './MilestonesTabParts';
import { dec, plural, shortDate } from './portfolio-tab-format';

// Beneficios por tipo (los siete de PULSE y «Sin tipo» si existe) y por proyecto, este último filtrable por tipo con
// chips (`aria-pressed`). El avance sale del dominio (`progressPct`); aquí solo se muestra.

const amount = (v: number): string => dec(v, v % 1 === 0 ? 0 : 1);

function Progress({ pct, none }: { pct: number | null; none: string }) {
  if (pct === null) return <span className="mt na">{none}</span>;
  return (
    <div className="mt">
      <div className="meter g" aria-hidden="true">
        <i style={{ width: `${String(pct)}%` }} />
      </div>
      <b>{dec(pct, 0)} %</b>
    </div>
  );
}

function TypeTable({ types, headingId }: { types: ReturnType<typeof benefitsByType>; headingId: string }) {
  return (
    <div className="tablewrap free">
      <table className="data" aria-labelledby={headingId}>
        <thead>
          <tr>
            <th scope="col">Tipo de beneficio</th>
            <th scope="col" className="r">
              Benef.
            </th>
            <th scope="col" className="r">
              Proy.
            </th>
            <th scope="col">Avance promedio</th>
          </tr>
        </thead>
        <tbody>
          {types.map((t) => (
            <tr key={t.type} className={t.count === 0 ? 'dim' : undefined}>
              <th scope="row">{t.type}</th>
              <td className="r">{t.count}</td>
              <td className="r">{t.projects}</td>
              <td>
                <Progress pct={t.averageProgressPct} none={t.count === 0 ? '—' : 'Sin medir'} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function BenefitRow({ line }: { line: BenefitLine }) {
  return (
    <>
      <td>
        {line.name}
        <span className="sub1">
          {line.type ?? NO_TYPE}
          {line.kpi === null ? '' : ` · ${line.kpi}`}
        </span>
      </td>
      <td className="r">{line.baseline === null ? '—' : amount(line.baseline)}</td>
      <td className="r">{line.target === null ? '—' : amount(line.target)}</td>
      <td className="r">
        {line.actual === null ? '—' : amount(line.actual)}
        <small className="mtab-when">
          {line.actual === null || line.measurementDate === null
            ? 'sin medir'
            : shortDate(line.measurementDate)}
        </small>
      </td>
      <td>
        <Progress pct={line.progressPct} none="Sin medir" />
      </td>
    </>
  );
}

function ProjectTable({
  groups,
  rows,
  headingId,
  openProject,
}: {
  groups: ProjectBenefits[];
  rows: Rows;
  headingId: string;
  openProject: (key: string) => void;
}) {
  return (
    <div className="tablewrap free">
      <table className="data mtab-ptable" aria-labelledby={headingId}>
        <thead>
          <tr>
            <th scope="col">Proyecto</th>
            <th scope="col">Beneficio</th>
            <th scope="col" className="r">
              Base
            </th>
            <th scope="col" className="r">
              Meta
            </th>
            <th scope="col" className="r">
              Real
            </th>
            <th scope="col">Avance</th>
          </tr>
        </thead>
        {groups.map((g) => (
          <tbody key={g.key}>
            {g.benefits.map((b, i) => (
              <tr key={`${b.name}-${String(i)}`}>
                {i === 0 ? (
                  <th scope="rowgroup" rowSpan={g.benefits.length} className="mtab-proj">
                    <ProjectButton project={g} health={healthOf(rows, g.key)} onOpen={openProject} />
                    <span className="sub1">{g.name}</span>
                    <span className="sub1">
                      Promedio:{' '}
                      <b>
                        {g.averageProgressPct === null ? 'sin medir' : `${dec(g.averageProgressPct, 0)} %`}
                      </b>
                    </span>
                  </th>
                ) : null}
                <BenefitRow line={b} />
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}

export function Benefits({
  uid,
  projects,
  opts,
  rows,
  openProject,
  type,
  onType,
}: {
  /** Lo controla la pantalla (el reporte lo necesita); sin él, la pestaña se basta. */
  type?: string | null | undefined;
  onType?: ((type: string | null) => void) | undefined;
  uid: string;
  projects: PortfolioProject[];
  opts: AggregateOptions;
  rows: Rows;
  openProject: (key: string) => void;
}) {
  const [local, setLocal] = useState<string | null>(null);
  const picked = type === undefined ? local : type;
  const setPicked = onType ?? setLocal;
  const types = benefitsByType(projects, opts);
  const total = types.reduce((n, t) => n + t.count, 0);
  // Un tipo que ya no existe con el corte o los filtros nuevos deja de filtrar.
  const selected = types.some((t) => t.type === picked && t.count > 0) ? picked : null;
  const groups = benefitsByProject(projects, { ...opts, benefitType: selected });
  const emptyText = 'Ningún proyecto visible tiene beneficios registrados.';
  return (
    <div className="grid2 one">
      <Panel id={`${uid}-bt`} title="Beneficios por tipo" meta={plural(total, 'beneficio', 'beneficios')}>
        {total === 0 ? (
          <p className="mini-empty">{emptyText}</p>
        ) : (
          <TypeTable types={types} headingId={`${uid}-bt`} />
        )}
      </Panel>
      <Panel
        id={`${uid}-bp`}
        title="Beneficios por proyecto"
        meta={plural(groups.length, 'proyecto', 'proyectos')}
      >
        {total === 0 ? (
          <p className="mini-empty">{emptyText}</p>
        ) : (
          <>
            <div className="chips mtab-chips" role="group" aria-label="Filtrar por tipo de beneficio">
              <button
                type="button"
                className="chip"
                aria-pressed={selected === null}
                onClick={() => {
                  setPicked(null);
                }}
              >
                Todos <span className="n">{total}</span>
              </button>
              {types.map((t) => (
                <button
                  key={t.type}
                  type="button"
                  className="chip"
                  aria-pressed={selected === t.type}
                  disabled={t.count === 0}
                  onClick={() => {
                    setPicked(t.type);
                  }}
                >
                  {t.type} <span className="n">{t.count}</span>
                </button>
              ))}
            </div>
            <ProjectTable groups={groups} rows={rows} headingId={`${uid}-bp`} openProject={openProject} />
          </>
        )}
      </Panel>
    </div>
  );
}
