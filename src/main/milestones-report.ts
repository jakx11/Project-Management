import type { MilestoneAlert, ProjectBenefits } from '../modules/pmo/portfolio/aggregate-types';
import type { MilestonesReportData } from '../modules/pmo/report/milestones-data';
import { day, kpi, PARTS_STYLE, partsCsp, reportPage, table } from './report-parts';
import { escapeHtml as e } from './report-shell';

// El reporte de Hitos y beneficios (spec reportes-gerencia, CR-14, CR-18): un archivo sin red; el mismo HTML sale en
// PDF. La línea de tiempo es SVG con posiciones en porcentaje (sin atributos `style`).

const STYLE = `${PARTS_STYLE}@media print,screen and (min-width:601px){.k{grid-column:span 4}}
.g{display:grid;grid-template-columns:minmax(120px,260px) 1fr 48px;gap:10px;align-items:center;padding:3px 0;font-size:13px;break-inside:avoid}
.g span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.g svg{display:block;width:100%;height:16px;overflow:visible}.axis{stroke:var(--line)}.names{margin:0 0 6px;font-size:11px;break-before:avoid}.today{stroke:var(--crit);stroke-dasharray:3 3}
circle.done{fill:var(--good)}circle.late{fill:var(--crit)}circle.due{fill:var(--s1)}
.r-track{fill:var(--track)}.r-bar{fill:var(--good)}.g svg.bar{height:10px}
h3{font-size:13px;margin:10px 0 4px;break-after:avoid}
@media screen and (max-width:600px){.g{grid-template-columns:110px 1fr 44px}.g span:first-child{white-space:normal}}
`;

export const MILESTONES_REPORT_CSP = partsCsp(STYLE);

const x = (pct: number): string => `${pct.toFixed(2)}%`;
const projectName = (p: { key: string; name: string }): string => e(`${p.key} · ${p.name}`);

function timeline(d: MilestonesReportData): string {
  if (d.range === null || d.timeline.length === 0) return '<p class="muted">Sin hitos con fecha.</p>';
  const today = `<line class="today" x1="${x(d.todayPct)}" x2="${x(d.todayPct)}" y1="0" y2="16"/>`;
  const rows = d.timeline
    .map((row) => {
      const marks = row.marks
        .map(
          (m) =>
            `<circle class="${m.state}" cx="${x(m.pct)}" cy="8" r="5"><title>${e(m.label)}</title></circle>`,
        )
        .join('');
      // En papel no hay globos al pasar el ratón: los nombres van escritos debajo.
      const names = row.marks.map((m) => e(m.label)).join(' · ');
      return `<div class="g"><span>${projectName(row)}</span><svg aria-hidden="true"><line class="axis" x1="0" x2="100%" y1="8" y2="8"/>${today}${marks}</svg><span></span></div><p class="names muted">${names}</p>`;
    })
    .join('');
  return `${rows}<p class="muted">Del ${day(d.range.from)} al ${day(d.range.to)}. Verde: cumplido; rojo: vencido; azul: pendiente; la línea punteada es el corte.</p>`;
}

const alerts = (list: MilestoneAlert[], none: string): string =>
  list.length === 0
    ? `<p class="muted">${none}</p>`
    : table(
        ['Hito', 'Proyecto', 'Responsable', 'Fecha', 'Estado'],
        list.map((m) => [
          e(m.name),
          projectName({ key: m.projectKey, name: m.projectName }),
          e(m.owner ?? 'Sin responsable'),
          day(m.date),
          e(m.status ?? 'Sin estado'),
        ]),
      );

/** Las cifras detrás de cada barra, plegadas. */
function figures(groups: ProjectBenefits[]): string {
  const n = (v: number | null): string => (v === null ? '—' : v.toLocaleString('en-US'));
  return table(
    ['Proyecto', 'Beneficio', 'Indicador', 'Base', 'Meta', 'Real', 'Medido'],
    groups.flatMap((g) =>
      g.benefits.map((b) => [
        projectName(g),
        e(b.name),
        e(b.kpi ?? '—'),
        n(b.baseline),
        n(b.target),
        n(b.actual),
        day(b.measurementDate),
      ]),
    ),
  );
}

/** Con números, la barra frente a la meta; sin ellos, el estado capturado en texto. */
function benefits(groups: ProjectBenefits[]): string {
  if (groups.length === 0) return '<p class="muted">Sin beneficios registrados.</p>';
  return groups
    .map((g) => {
      const lines = g.benefits
        .map((b) => {
          const label = `<span>${e(b.name)}</span>`;
          if (b.progressPct === null)
            return `<div class="g">${label}<span class="muted">${e(b.status ?? 'Sin medir')}</span><span></span></div>`;
          const pct = Math.round(b.progressPct);
          return `<div class="g">${label}<svg class="bar" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><rect class="r-track" width="100" height="10"/><rect class="r-bar" width="${String(pct)}" height="10"/></svg><span>${String(pct)} %</span></div>`;
        })
        .join('');
      return `<h3>${projectName(g)}</h3>${lines}`;
    })
    .join('');
}

export function buildMilestonesReport(d: MilestonesReportData): string {
  const meta = d.filtersText === '' ? '' : ` · ${e(d.filtersText)}`;
  const body = `${kpi('Hitos cumplidos', `${String(d.done)} de ${String(d.total)}`, 'de los proyectos visibles')}
${kpi('Vencidos', String(d.overdue.length), 'pendientes antes del corte', d.overdue.length > 0 ? 'bad' : '')}
${kpi('Próximos 30 días', String(d.upcoming.length), 'pendientes')}
<section class="card c12 flow"><h2>Línea de tiempo</h2>${timeline(d)}</section>
<section class="card c12 flow"><h2>Vencidos (${String(d.overdue.length)})</h2>${alerts(d.overdue, 'No hay hitos vencidos.')}</section>
<section class="card c12 flow"><h2>Próximos 30 días (${String(d.upcoming.length)})</h2>${alerts(d.upcoming, 'No hay hitos en los próximos 30 días.')}</section>
<section class="card c12 flow"><h2>Beneficio logrado frente a la meta</h2>${benefits(d.benefits)}</section>${
    d.benefits.length === 0
      ? ''
      : `
<details class="card c12"><summary>Cifras de los beneficios</summary>${figures(d.benefits)}</details>`
  }`;
  return reportPage({
    style: STYLE,
    title: 'Reporte de hitos y beneficios',
    heading: 'Hitos y beneficios',
    meta: `Corte ${day(d.cutoff)} · generado ${e(d.generatedLabel)}${meta}`,
    body,
  });
}
