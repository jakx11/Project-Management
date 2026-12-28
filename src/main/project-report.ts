import type { HealthStatus } from '../modules/pmo/domain/types';
import type { ProjectReportData } from '../modules/pmo/report/project-data';
import { day, kpi, PARTS_STYLE, partsCsp, reportPage, table } from './report-parts';
import { escapeHtml as e } from './report-shell';

// El reporte de Proyecto (spec reportes-gerencia, CR-12, CR-18): un archivo sin red, armado entero aquí; el guion fijo
// solo pone el tema. El mismo HTML sale en PDF (D-2). Sin atributos `style`: la política no los admite.

const STYLE = `${PARTS_STYLE}.route,.steps{display:grid;gap:4px;text-align:center;font-size:11px;list-style:none;margin:0;padding:0}
.route{grid-template-columns:repeat(7,1fr)}.steps{grid-template-columns:repeat(6,1fr)}
.route li::before,.steps li::before{content:"";display:block;height:12px;border-radius:4px;background:var(--track);margin-bottom:4px}
li.done::before{background:var(--good)}li.next::before{background:var(--s1)}li.veto::before{background:var(--crit)}li.na{opacity:.5}
.matrix{display:grid;grid-template-columns:repeat(5,1fr);gap:2px}.matrix div{height:28px;display:grid;place-items:center;border-radius:4px;background:var(--track)}
.matrix .alto{background:color-mix(in srgb,var(--crit) 40%,var(--track))}.matrix .medio{background:color-mix(in srgb,var(--warn) 40%,var(--track))}
@media screen and (max-width:600px){.steps{grid-template-columns:repeat(3,minmax(0,1fr))}.route{grid-template-columns:repeat(4,minmax(0,1fr))}.route li,.steps li{overflow-wrap:anywhere}}
`;

export const PROJECT_REPORT_CSP = partsCsp(STYLE);

const usd = (v: number | null): string => (v === null ? '—' : `USD ${v.toLocaleString('en-US')}`);
const percent = (v: number | null): string => (v === null ? 'Sin dato' : `${String(Math.round(v))} %`);
const TONE: Record<HealthStatus, string> = { Saludable: 'ok', Atención: 'mid', Crítico: 'bad' };
const GLYPH: Record<HealthStatus, string> = { Saludable: '✓', Atención: '▲', Crítico: '✕' };
const health = (h: HealthStatus | null): string =>
  h === null ? '<span class="muted">Sin calcular</span>' : `<span class="${TONE[h]}">${GLYPH[h]} ${h}</span>`;

function route(d: ProjectReportData): string {
  if (d.plant !== null) {
    const steps = d.plant.steps
      .map(
        (s) =>
          `<li class="${s.gateReady ? 'done' : ''}">${String(s.n)}. ${e(s.name)}<br><span class="muted">${String(s.done)} de ${String(s.active)}${s.gateReady ? ' · lista' : ''}</span></li>`,
      )
      .join('');
    return `<section class="card c6"><h2>Los 12 pasos de la planta</h2><ol class="steps">${steps}</ol></section>`;
  }
  const next = d.nextPc === null ? '' : ` · próximo: PC${String(d.nextPc.n)}, ${day(d.nextPc.date)}`;
  const marks = d.points
    ?.map((p) => {
      const isNext = p.n === d.nextPc?.n && p.state === 'P';
      const cls =
        p.state === 'A' || p.state === 'C'
          ? 'done'
          : p.state === 'V'
            ? 'veto'
            : p.state === 'X'
              ? 'na'
              : isNext
                ? 'next'
                : '';
      return `<li class="${cls}">PC${String(p.n)}<br><span class="muted">${e(p.label)}${isNext ? ' · próximo' : ''}</span></li>`;
    })
    .join('');
  return `<section class="card c6"><h2>Puntos de Control${next}</h2>${marks === undefined ? '<p class="muted">Sin clasificar: no tiene Puntos de Control.</p>' : `<ol class="route">${marks}</ol>`}</section>`;
}

function matrix(d: ProjectReportData): string {
  const cells = [5, 4, 3, 2, 1]
    .flatMap((p) =>
      [1, 2, 3, 4, 5].map((i) => {
        const c = d.matrix.find((x) => x.p === p && x.i === i);
        return c === undefined
          ? '<div></div>'
          : `<div class="${c.z.toLowerCase()}" title="Probabilidad ${String(p)}, impacto ${String(i)}">${String(c.n)}</div>`;
      }),
    )
    .join('');
  return `<section class="card c6"><h2>Riesgos: probabilidad × impacto</h2><div class="matrix">${cells}</div><p class="muted">Probabilidad de abajo arriba (1 a 5) e impacto de izquierda a derecha (1 a 5).</p></section>`;
}

export function buildProjectReport(d: ProjectReportData): string {
  const meta = [d.closed ? 'Cerrado' : d.phase, d.manager, d.plant === null ? d.level : 'Planta nueva']
    .filter((x): x is string => x !== null)
    .map(e)
    .join(' · ');
  const risks =
    d.risks.length === 0
      ? '<p class="muted">Sin riesgos altos vigentes.</p>'
      : table(
          ['Riesgo', 'Puntaje', 'Responsable', 'Revisión'],
          d.risks.map((r) => [
            e(`${r.id === null ? '' : `${r.id} · `}${r.description ?? 'Sin descripción'}`),
            r.score === null ? '—' : String(r.score),
            e(r.owner ?? '—'),
            r.reviewOverdue ? `<span class="bad">${day(r.reviewDate)} (vencida)</span>` : day(r.reviewDate),
          ]),
        );
  const signals = table(
    ['Señal', 'Estado', 'Motivo'],
    d.signals.map((s) => [e(s.name), health(s.status), e(s.reason)]),
  );
  const milestones =
    d.milestones.length === 0
      ? '<p class="muted">Sin hitos capturados.</p>'
      : table(
          ['Hito', 'Fecha', 'Estado'],
          d.milestones.map((m) => [
            e(m.name),
            day(m.date),
            m.overdue ? '<span class="bad">✕ Vencido</span>' : e(m.status),
          ]),
        );
  return reportPage({
    style: STYLE,
    title: `Reporte de proyecto · ${d.key}`,
    heading: `${d.key} · ${d.name}`,
    meta: `Proyecto · Corte ${day(d.cutoff)} · generado ${e(d.generatedLabel)}${meta === '' ? '' : ` · ${meta}`}`,
    body: `${kpi('Salud', d.closed ? 'Cerrado' : `${GLYPH[d.health]} ${d.health}`, d.cause === null ? 'las cuatro señales en orden' : `la define la señal de ${e(d.cause)}`, d.closed ? '' : TONE[d.health])}
${kpi('Avance', percent(d.progressPct), 'del cronograma')}
${kpi('Presupuesto ejecutado', percent(d.executedPct), `${usd(d.executedUsd)} de ${usd(d.approvedUsd)}`)}
${kpi('Riesgos altos', String(d.highRisks), 'vigentes', d.highRisks > 0 ? 'bad' : '')}
${route(d)}
${matrix(d)}
<section class="card c12"><h2>Riesgos altos (${String(d.risks.length)})</h2>${risks}</section>
<details class="card c12"><summary>Señales de salud e hitos</summary>${signals}${milestones}</details>`,
  });
}
