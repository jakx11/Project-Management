import type { RiskItem, RiskStatusFilter } from '../modules/pmo/portfolio/aggregate-types';
import type { RisksReportData } from '../modules/pmo/report/risks-data';
import { day, kpi, PARTS_STYLE, partsCsp, reportPage, table } from './report-parts';
import { escapeHtml as e } from './report-shell';

// El reporte de Riesgos (spec reportes-gerencia, CR-13, CR-18): un archivo sin red; el mismo HTML sale en PDF.

const STYLE = `${PARTS_STYLE}@media print,screen and (min-width:601px){.k{grid-column:span 4}}
.g{display:grid;grid-template-columns:minmax(120px,320px) 1fr 40px;gap:10px;align-items:center;padding:3px 0;font-size:13px}
.g span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.g svg{display:block;width:100%;height:12px}.r-track{fill:var(--track)}.r-bar{fill:var(--crit)}
.g{break-inside:avoid}
@media screen and (max-width:600px){.g{grid-template-columns:120px 1fr 30px}table{min-width:600px}}
`;

export const RISKS_REPORT_CSP = partsCsp(STYLE);

const TOTAL_LABEL: Record<RiskStatusFilter, string> = {
  vigentes: 'Abiertos',
  cerrados: 'Cerrados',
  todos: 'Elementos',
};

const text = (r: RiskItem): string =>
  e(`${r.itemId === null ? '' : `${r.itemId} · `}${r.description ?? 'Sin descripción'}`);
const project = (r: RiskItem): string => e(`${r.projectKey} · ${r.projectName}`);

function bars(d: RisksReportData): string {
  const max = d.byProject[0]?.high ?? 0;
  if (max === 0) return '<p class="muted">Sin riesgos altos.</p>';
  return d.byProject
    .map(
      (p) =>
        `<div class="g"><span>${e(`${p.key} · ${p.name}`)}</span><svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><rect class="r-track" width="100" height="10"/><rect class="r-bar" width="${String(Math.round((p.high / max) * 100))}" height="10"/></svg><span>${String(p.high)}</span></div>`,
    )
    .join('');
}

export function buildRisksReport(d: RisksReportData): string {
  const kpis = [
    kpi(TOTAL_LABEL[d.status], String(d.total), 'riesgos y elementos del RAID'),
    kpi('Altos', String(d.high), 'por puntaje o ancla', d.high > 0 ? 'bad' : ''),
    kpi('Sin mitigación', String(d.unmitigated), 'no cerrados', d.unmitigated > 0 ? 'mid' : ''),
  ].join('\n');
  const action =
    d.action.length === 0
      ? '<p class="muted">Ninguno pide acción.</p>'
      : table(
          ['Riesgo', 'Proyecto', 'Responsable', 'Por qué'],
          d.action.map((r) => [
            text(r),
            project(r),
            e(r.owner ?? '—'),
            `<span class="bad">${e(r.why)}</span>`,
          ]),
        );
  const all = table(
    ['Riesgo', 'Proyecto', 'Tipo', 'Nivel', 'Puntaje', 'Estado', 'Responsable', 'Revisión', 'Mitigación'],
    d.items.map((r) => [
      text(r),
      project(r),
      e(r.type),
      r.level ?? '—',
      r.score === null ? '—' : String(r.score),
      e(r.status),
      e(r.owner ?? '—'),
      day(r.reviewDate),
      e(r.mitigation ?? '—'),
    ]),
  );
  const body =
    d.total === 0
      ? '<section class="card c12"><p class="muted">No hay elementos con estos filtros.</p></section>'
      : `${kpis}
<section class="card c12"><h2>Altos por proyecto</h2>${bars(d)}</section>
<section class="card c12 flow"><h2>Piden acción (${String(d.action.length)})</h2>${action}</section>
<details class="card c12"><summary>Todos los elementos (${String(d.total)})</summary>${all}</details>`;
  return reportPage({
    style: STYLE,
    title: 'Reporte de riesgos',
    heading: 'Riesgos del portafolio',
    meta: `Corte ${day(d.cutoff)} · generado ${e(d.generatedLabel)} · ${e(d.filtersText)}`,
    body,
  });
}
