import type { HealthStatus } from '../modules/pmo/domain/types';
import type { ProjectReportData } from '../modules/pmo/report/project-data';
import { day, PARTS_STYLE, partsCsp, reportPage, table } from './report-parts';
import { escapeHtml as e } from './report-shell';

// El reporte de Proyecto (spec reportes-gerencia, CR-12, CR-18): un archivo sin red, armado entero aquí; el guion fijo
// solo pone el tema. El mismo HTML sale en PDF (D-2). Sin atributos `style`: la política no los admite.

// La ficha es la del portafolio filtrado a un proyecto (reportes-pantallas, CR-01 a CR-03).
const STYLE = `${PARTS_STYLE}.ficha{display:flex;flex-wrap:wrap;gap:18px;align-items:center}
.ring{text-align:center}.ring circle{fill:none;stroke-width:14}.ring .track{stroke:var(--track)}.ring .s1{stroke:var(--s1)}.ring .s2{stroke:var(--s2)}
.ring text{font-size:20px;font-weight:700;fill:var(--fg)}
.middle{flex:1 1 320px;min-width:0}.risks{width:190px}
.route,.steps{display:grid;gap:4px;text-align:center;font-size:11px;list-style:none;margin:4px 0 0;padding:0}
.route{grid-template-columns:repeat(7,1fr)}.steps{grid-template-columns:repeat(6,1fr)}
.route li::before,.steps li::before{content:"";display:block;height:12px;border-radius:4px;background:var(--track);margin-bottom:4px}
li.done::before{background:var(--good)}li.next::before{background:var(--s1)}li.na{opacity:.5}
.matrix{display:grid;grid-template-columns:repeat(5,1fr);gap:2px}.matrix div{height:30px;display:grid;place-items:center;border-radius:4px;background:var(--track);font-weight:700;font-size:12px}
.matrix .alto{background:color-mix(in srgb,var(--crit) 40%,var(--track))}.matrix .medio{background:color-mix(in srgb,var(--warn) 40%,var(--track))}.matrix .bajo{background:color-mix(in srgb,var(--good) 30%,var(--track))}
@media screen and (max-width:600px){.steps{grid-template-columns:repeat(3,minmax(0,1fr))}.route{grid-template-columns:repeat(4,minmax(0,1fr))}.route li,.steps li{overflow-wrap:anywhere}}
.more{display:none}
@media print{.more{display:block}}
`;

export const PROJECT_REPORT_CSP = partsCsp(STYLE);

// El mismo formato de miles que el guion del portafolio.
const NUM = new Intl.NumberFormat('es', { maximumFractionDigits: 0 });
const usd = (v: number | null): string => (v === null ? '—' : `USD ${NUM.format(v)}`);
/** `AAAA-MM-DD HH:MM` con la fecha como en el resto del reporte. */
const stamp = (label: string): string => label.replace(/^(\d{4}-\d{2}-\d{2})/, (iso) => day(iso));
const TONE: Record<HealthStatus, string> = { Saludable: 'ok', Atención: 'mid', Crítico: 'bad' };
const GLYPH: Record<HealthStatus, string> = { Saludable: '✓', Atención: '▲', Crítico: '✕' };
const health = (h: HealthStatus | null): string =>
  h === null ? '<span class="muted">Sin calcular</span>' : `<span class="${TONE[h]}">${GLYPH[h]} ${h}</span>`;

function ring(title: string, value: number | null, color: 's1' | 's2'): string {
  const circle = 2 * Math.PI * 48;
  const filled = (value === null ? 0 : Math.min(100, Math.max(0, value)) / 100) * circle;
  const text = value === null ? '—' : `${NUM.format(value)} %`;
  return `<div class="ring"><svg width="120" height="120" viewBox="0 0 120 120" role="img" aria-label="${title}: ${text}"><circle class="track" cx="60" cy="60" r="48"/><circle class="${color}" cx="60" cy="60" r="48" transform="rotate(-90 60 60)" stroke-dasharray="${filled.toFixed(1)} ${circle.toFixed(1)}"/><text x="60" y="68" text-anchor="middle">${text}</text></svg><div class="muted">${title}</div></div>`;
}

const mark = (cls: string, name: string, note: string, title: string): string =>
  `<li class="${cls}" title="${e(title)}">${name}<br><span class="muted">${note}</span></li>`;

function middle(d: ProjectReportData): string {
  if (d.plant !== null) {
    const steps = d.plant.steps
      .map((s) =>
        mark(
          s.gateReady ? 'done' : '',
          `P${String(s.n)}`,
          s.gateReady ? '✓' : `${String(s.done)}/${String(s.active)}`,
          s.name,
        ),
      )
      .join('');
    return `<div class="muted">Compuertas de los pasos de la planta</div><ol class="steps">${steps}</ol>`;
  }
  if (d.route === null)
    return '<div class="muted">Sin Puntos de Control: el proyecto no está clasificado</div>';
  const days = d.nextPc?.days ?? null;
  const next = days === null ? 'próximo' : days < 0 ? 'vencido' : `en ${String(days)} d`;
  const marks = d.route
    .map((r, i) => {
      const note = r === 'A' ? '✓' : r === 'N' ? 'n/a' : r === 'P' ? next : '';
      const cls = r === 'A' ? 'done' : r === 'P' ? 'next' : r === 'N' ? 'na' : '';
      return mark(cls, `PC${String(i + 1)}`, note, d.points?.[i]?.label ?? '');
    })
    .join('');
  return `<div class="muted">Ruta de Puntos de Control</div><ol class="route">${marks}</ol>`;
}

/** Probabilidad a lo ancho e impacto hacia arriba, como en el portafolio. */
function matrix(d: ProjectReportData): string {
  const cells = [5, 4, 3, 2, 1]
    .flatMap((i) =>
      [1, 2, 3, 4, 5].map((p) => {
        const c = d.matrix.find((x) => x.p === p && x.i === i);
        return c === undefined
          ? '<div></div>'
          : `<div class="${c.z.toLowerCase()}" title="Probabilidad ${String(p)}, impacto ${String(i)}">${String(c.n)}</div>`;
      }),
    )
    .join('');
  return `<div class="risks"><div class="muted">Riesgos vigentes: probabilidad (→) × impacto (↑)</div><div class="matrix">${cells}</div></div>`;
}

function card(d: ProjectReportData): string {
  const state = d.closed
    ? 'Cerrado'
    : `<span class="${TONE[d.health]}">${GLYPH[d.health]} ${d.health}</span>`;
  const cause = d.cause === null ? '' : `La salud la define la señal de ${e(d.cause)}. `;
  return `<section class="card c12 one"><h2>${e(d.key)} · ${e(d.name)} ${state}</h2><div class="ficha">${ring('Avance', d.progressPct, 's1')}${ring('Presupuesto ejecutado', d.executedPct, 's2')}<div class="middle">${middle(d)}</div>${matrix(d)}</div><p class="muted">${cause}Presupuesto: ${usd(d.executedUsd)} de ${usd(d.approvedUsd)} · Riesgos altos vigentes: ${String(d.highRisks)}</p></section>`;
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
    meta: `Proyecto · Corte ${day(d.cutoff)} · generado ${e(stamp(d.generatedLabel))}${meta === '' ? '' : ` · ${meta}`}`,
    body: `${card(d)}
<section class="card c12"><h2>Riesgos altos (${String(d.risks.length)})</h2>${risks}</section>
<details class="card c12"><summary>Señales de salud e hitos</summary>${signals}${milestones}</details>
<section class="card c12 more"><h2>Señales de salud e hitos</h2>${signals}${milestones}</section>`,
  });
}
