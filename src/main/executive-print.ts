import { PHASES, type HealthStatus } from '../modules/pmo/domain/types';
import type { ExecutiveData, ExecutiveProject } from '../modules/pmo/report/executive-data';
import { day, kpi, PARTS_STYLE, partsCsp, reportPage, table } from './report-parts';
import { escapeHtml as e } from './report-shell';

// El PDF del Portafolio (spec reportes-gerencia, CR-16). El HTML ejecutivo se dibuja con su guion y la ventana del
// PDF no ejecuta ninguno (D-2, D-3): aquí sale el mismo contenido, fijo, de los mismos datos y con las mismas
// cuentas que ese guion. `executive-print.test.ts` compara las cifras de los dos.

const STYLE = `${PARTS_STYLE}.g{display:grid;grid-template-columns:minmax(120px,240px) 1fr 52px;gap:10px;align-items:center;padding:3px 0;font-size:13px;break-inside:avoid}
.g>span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.g>span:last-child{text-align:right;font-size:12px}
.g svg{display:block;width:100%;height:9px}.g svg+svg{margin-top:2px}.track{fill:var(--track)}.b1{fill:var(--s1)}.b2{fill:var(--s2)}
.legend{display:flex;gap:14px;font-size:12px;color:var(--muted);margin-bottom:6px}.legend svg{width:10px;height:10px;margin-right:5px}
.marks{display:flex;flex-wrap:wrap;gap:6px;margin:0;padding:0;list-style:none;font-size:12px}.marks li{border:1px solid var(--line);border-radius:6px;padding:3px 8px}
.matrix{border-collapse:collapse;width:auto}.matrix td{width:34px;height:26px;text-align:center;border:2px solid var(--card);background:var(--track);font-weight:700;padding:0}
.matrix td.z-Alto{background:color-mix(in srgb,var(--crit) 40%,var(--track))}.matrix td.z-Medio{background:color-mix(in srgb,var(--warn) 40%,var(--track))}.matrix td.z-Bajo{background:color-mix(in srgb,var(--good) 30%,var(--track))}
`;

export const EXECUTIVE_PRINT_CSP = partsCsp(STYLE);

const HEALTH: Record<HealthStatus, { tone: string; glyph: string }> = {
  Saludable: { tone: 'ok', glyph: '✓' },
  Atención: { tone: 'mid', glyph: '▲' },
  Crítico: { tone: 'bad', glyph: '✕' },
};
const num = new Intl.NumberFormat('es', { maximumFractionDigits: 0 });
const pct = (v: number | null): string => (v === null ? 'Sin dato' : `${num.format(v)} %`);
const sum = (list: ExecutiveProject[], f: (p: ExecutiveProject) => number): number =>
  list.reduce((a, p) => a + f(p), 0);
const health = (h: HealthStatus): string => `<span class="${HEALTH[h].tone}">${HEALTH[h].glyph} ${h}</span>`;
const label = (p: ExecutiveProject): string => e(`${p.key} · ${p.name}`);

const bar = (cls: string, value: number, max: number): string =>
  `<svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><rect class="track" width="100" height="10"/><rect class="${cls}" width="${String(max > 0 ? Math.round(Math.max(0, Math.min(100, (value / max) * 100))) : 0)}" height="10"/></svg>`;
const swatch = (cls: string): string =>
  `<svg viewBox="0 0 10 10" aria-hidden="true"><rect class="${cls}" width="10" height="10"/></svg>`;
const row = (name: string, bars: string, value: string): string =>
  `<div class="g"><span>${name}</span><div>${bars}</div><span>${value}</span></div>`;
const card = (size: string, title: string, body: string): string =>
  `<section class="card ${size}"><h2>${title}</h2>${body}</section>`;
const none = '<p class="muted">Sin datos para mostrar.</p>';

function summary(list: ExecutiveProject[]): string {
  const known = list.flatMap((p) => (p.progressPct === null ? [] : [p.progressPct]));
  const average = known.length ? Math.round(known.reduce((a, v) => a + v, 0) / known.length) : null;
  const approved = sum(list, (p) => p.approvedUsd ?? 0);
  const executed = sum(list, (p) => p.executedUsd ?? 0);
  return [
    kpi(
      'Proyectos',
      String(list.length),
      `${String(list.filter((p) => p.health !== 'Saludable').length)} requieren atención`,
    ),
    kpi('Avance promedio', average === null ? 'Sin dato' : `${String(average)} %`, ''),
    kpi(
      'Presupuesto ejecutado',
      approved > 0 ? `${String(Math.round((executed / approved) * 100))} %` : 'Sin dato',
      `de USD ${num.format(approved)}`,
    ),
    kpi('Riesgos altos', String(sum(list, (p) => p.highRisks)), 'vigentes'),
  ].join('\n');
}

/** El detalle de un solo proyecto, como la tarjeta que el HTML abre cuando hay uno. */
function single(p: ExecutiveProject): string {
  const chips = (items: string[]) => `<ul class="marks">${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;
  let path = '<p class="muted">Sin Puntos de Control: el proyecto no está clasificado</p>';
  if (p.plant !== null)
    path = `<p class="muted">Compuertas de los pasos de la planta</p>${chips(
      p.plant.steps.map(
        (s) => `P${String(s.n)} ${e(s.name)}: ${s.gateReady ? '✓' : `${String(s.done)}/${String(s.active)}`}`,
      ),
    )}`;
  else if (p.route !== null) {
    const days = p.nextPc?.days ?? null;
    const next = days === null ? 'próximo' : days < 0 ? 'vencido' : `en ${String(days)} d`;
    const notes = { A: '✓ aprobado', P: next, N: 'n/a', '': 'sin llegar' };
    path = `<p class="muted">Ruta de Puntos de Control</p>${chips(
      p.route.map((mark, i) => `PC${String(i + 1)}: ${notes[mark]}`),
    )}`;
  }
  const rows = [5, 4, 3, 2, 1]
    .map(
      (impact) =>
        `<tr>${[1, 2, 3, 4, 5]
          .map((probability) => {
            const cell = p.matrix.find((c) => c.p === probability && c.i === impact);
            return cell === undefined ? '<td></td>' : `<td class="z-${cell.z}">${String(cell.n)}</td>`;
          })
          .join('')}</tr>`,
    )
    .join('');
  return card(
    'c12',
    `${label(p)} · ${health(p.health)}`,
    `<p>Avance: <b>${pct(p.progressPct)}</b> · Presupuesto ejecutado: <b>${pct(p.executedPct)}</b></p>${path}
<p class="muted">Riesgos vigentes: probabilidad (→) × impacto (↑)</p><table class="matrix"><tbody>${rows}</tbody></table>`,
  );
}

function body(list: ExecutiveProject[]): string {
  const [only] = list;
  const states = table(
    ['Salud', 'Proyectos'],
    (['Saludable', 'Atención', 'Crítico'] as const).map((h) => [
      health(h),
      String(list.filter((p) => p.health === h).length),
    ]),
  );
  const progress = list
    .map((p) =>
      row(
        e(p.name),
        bar('b1', p.progressPct ?? 0, 100) + bar('b2', p.executedPct ?? 0, 100),
        `${p.progressPct === null ? '—' : pct(p.progressPct)}<br>${p.executedPct === null ? '—' : pct(p.executedPct)}`,
      ),
    )
    .join('');
  const phases = [...PHASES, 'Sin fase' as const]
    .map((name) => ({ name, n: list.filter((p) => (p.phase ?? 'Sin fase') === name).length }))
    .filter((f) => f.name !== 'Sin fase' || f.n > 0)
    .map((f) => row(e(f.name), bar('b1', f.n, list.length), String(f.n)))
    .join('');
  const max = Math.max(1, ...list.map((p) => p.highRisks));
  const risks = list
    .filter((p) => p.highRisks > 0)
    .sort((a, b) => b.highRisks - a.highRisks)
    .map((p) => row(e(p.name), bar('b1', p.highRisks, max), String(p.highRisks)))
    .join('');
  const dated = list
    .flatMap((p) =>
      p.nextPc === null || p.nextPc.days === null ? [] : [{ p, pc: p.nextPc, days: p.nextPc.days }],
    )
    .sort((a, b) => a.days - b.days);
  const undated = list.filter((p) => p.nextPc !== null && p.nextPc.days === null).length;
  const points = `${
    dated.length === 0
      ? '<p class="muted">Ningún proyecto tiene fecha de próximo Punto de Control.</p>'
      : table(
          ['Punto de Control', 'Proyecto', 'Fecha', 'Plazo'],
          dated.map(({ p, pc, days }) => [
            `PC${String(pc.n)}`,
            label(p),
            day(pc.date),
            days < 0 ? `<span class="bad">vencido hace ${String(-days)} d</span>` : `en ${String(days)} días`,
          ]),
        )
  }${undated === 0 ? '' : `<p class="muted">${String(undated)} sin fecha planeada.</p>`}`;
  const detail = table(
    ['Proyecto', 'Salud', 'Fase', 'Avance', 'Presupuesto', 'Riesgos altos', 'Próximo PC'],
    list.map((p) => [
      label(p),
      health(p.health),
      e(p.phase ?? 'Sin fase'),
      pct(p.progressPct),
      pct(p.executedPct),
      String(p.highRisks),
      p.nextPc === null
        ? '—'
        : `PC${String(p.nextPc.n)} · ${p.nextPc.date === null ? 'sin fecha' : day(p.nextPc.date)}`,
    ]),
  );
  return [
    list.length === 1 && only !== undefined ? single(only) : '',
    summary(list),
    card('c4', 'Salud', states),
    card(
      'c8 flow',
      'Avance frente a presupuesto',
      `<div class="legend"><span>${swatch('b1')}Avance (barra de arriba)</span><span>${swatch('b2')}Presupuesto ejecutado (barra de abajo)</span></div>${progress || none}`,
    ),
    card('c6', 'Proyectos por fase', phases),
    card('c6 flow', 'Riesgos altos por proyecto', risks || none),
    card('c12 flow', 'Próximos Puntos de Control', points),
    card('c12 flow', 'Detalle', detail),
  ].join('\n');
}

export function buildExecutivePrint(d: ExecutiveData): string {
  const filters = d.filtersText === undefined ? '' : ` · Filtros: ${e(d.filtersText)}`;
  return reportPage({
    style: STYLE,
    title: 'Reporte ejecutivo · Portafolio',
    heading: 'Portafolio TI Energía',
    meta: `Corte ${day(d.cutoff)} · generado ${e(d.generatedLabel.replace(/^(\d{4}-\d{2}-\d{2})/, (iso) => day(iso)))}${filters}`,
    // Sin proyectos, las mismas cifras en cero que el HTML, con el aviso delante.
    body: `${d.projects.length === 0 ? card('c12', 'Sin proyectos', '<p class="muted">No hay proyectos con estos filtros.</p>') : ''}\n${body(d.projects)}`,
  });
}
