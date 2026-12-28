import type {
  Attention,
  Breakdown,
  Curve,
  Group,
  Landmark,
  Point,
  Range,
  ScheduleReportData,
  TaskRow,
} from '../modules/pmo/report/schedule-data';
import { LIGHT_LABEL } from '../modules/pmo/report/schedule-data';
import { roundPct } from '../modules/pmo/schedule/compute';
import { addDays, daysBetween } from '../modules/pmo/schedule/dates';
import type { IsoDay } from '../modules/pmo/schedule/types';
import { BASE_STYLE, escapeHtml, LOGO_IMG, reportCsp, THEME_SCRIPT } from './report-shell';

// El reporte ejecutivo del cronograma (spec reportes-gerencia, CR-02 a CR-11 y CR-18): un solo archivo sin red. Los
// gráficos son SVG armado aquí (D-3): se ven sin guion; el guion fijo solo pone el tema y los filtros. Sirve igual
// para el PDF (D-2) con sus estilos de impresión. Sin atributos `style`: la política no los admite.

const STYLE = `${BASE_STYLE}h3{margin:14px 0 6px;font-size:13px}
svg{display:block;width:100%}
.status{grid-column:1/-1;display:flex;gap:14px;align-items:center;flex-wrap:wrap;border-left:8px solid var(--line)}
.status b{font-size:18px;font-weight:600}.status.verde{border-left-color:var(--good)}.status.ambar{border-left-color:var(--warn)}.status.rojo{border-left-color:var(--crit)}
.pill{font-weight:700;border-radius:999px;padding:3px 12px;border:2px solid currentColor}
.verde .pill{color:var(--good)}.ambar .pill{color:var(--warn)}.rojo .pill{color:var(--crit)}.gris .pill{color:var(--muted)}
.bad{color:var(--crit);font-weight:600}.mid{color:var(--warn);font-weight:600}
.comment p{white-space:pre-wrap;overflow-wrap:anywhere;margin:0}
.legend{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:12px;margin:0 0 6px;color:var(--muted)}
.legend i{display:inline-block;width:18px;height:8px;margin-right:6px;vertical-align:middle}
.legend i.l-base{background:var(--muted)}.legend i.l-plan{background:none;border-top:3px dashed var(--s1);height:0}
.legend i.l-real{background:var(--s2)}.legend i.l-est{background:none;border-top:3px dotted var(--s2);height:0}
.legend i.l-now{background:var(--s1)}.legend i.l-late{background:var(--crit)}
.grid{stroke:var(--line);stroke-width:1}.axis{fill:var(--muted);font-size:13px}
.base,.plan,.est,.real{fill:none}.base{stroke:var(--muted);stroke-width:2.5}.plan{stroke:var(--s1);stroke-width:2.5;stroke-dasharray:9 6}
.est{stroke:var(--s2);stroke-width:3.5;stroke-dasharray:2 6;stroke-linecap:round}.real{stroke:var(--s2);stroke-width:4}
.dot{fill:var(--s2);stroke:var(--card);stroke-width:2}.hit{fill:transparent}.cut{stroke:var(--crit);stroke-width:2;stroke-dasharray:4 4}
.g{display:grid;grid-template-columns:minmax(120px,260px) 1fr 70px;gap:10px;align-items:center;padding:3px 0;font-size:12px}
.g .label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.g .num{white-space:nowrap}
.gantt summary{border:0;background:none;padding:0;list-style:none;border-radius:6px}
.gantt summary::-webkit-details-marker{display:none}
.gantt summary .label::before{content:"▸ ";color:var(--muted)}.gantt details[open] summary .label::before{content:"▾ "}
.sub .label{padding-left:16px;color:var(--muted)}
.r-base{fill:var(--muted);opacity:.55}.r-now{fill:var(--s1)}.r-late{fill:var(--crit)}.r-cut{fill:var(--crit);opacity:.6}
.r-track{fill:var(--track)}.r-fill{fill:var(--s1)}.r-mark{fill:var(--fg)}
.scroll{overflow-x:auto}
.filters{grid-column:1/-1;display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.filters select{margin-left:4px;max-width:240px}
.more{display:none}
.empty{color:var(--muted)}
[hidden]{display:none!important}
@media screen and (max-width:600px){.curve svg{min-width:620px}}
@media (max-width:600px){body{padding:10px}.g{grid-template-columns:110px 1fr 46px;gap:6px}.k b{font-size:26px}.k{grid-column:1/-1}}
@media print{
@page{size:A4 landscape;margin:10mm}
:root,:root[data-theme=dark]{color-scheme:light;--page:#fff;--card:#fff;--fg:#0b0b0b;--muted:#52514e;--line:#e4e1da;--s1:#2a78d6;--s2:#1baa7a;--track:#ecebe6;--good:#0b7a0b;--warn:#a86f00;--crit:#d03b3b}
*{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{padding:0;font-size:12px}
main{display:grid;gap:8px;max-width:none}
.card{break-inside:avoid;padding:10px}
.card.flow{break-inside:auto}
tr,.g{break-inside:avoid}thead{display:table-header-group}h2,h3{break-after:avoid}
select,button,.filters,.screen,.gantt details>div{display:none!important}
.gantt summary .label::before{content:""}
tr.extra{display:none}
.more{display:block}
.curve svg{max-height:72mm}
}
`;

const SCRIPT = `
(function () {
  var $ = function (id) { return document.getElementById(id); };
${THEME_SCRIPT}
  var filters = ['f-group', 'f-owner', 'f-status'].map($).filter(Boolean);
  if (!filters.length) return;
  var keys = ['g', 'o', 's'];
  var apply = function () {
    var active = filters.some(function (f) { return f.value !== ''; });
    var match = function (row) {
      return filters.every(function (f, i) { return f.value === '' || f.value === '=' + row.getAttribute('data-' + keys[i]); });
    };
    Array.prototype.forEach.call(document.querySelectorAll('[data-s]'), function (row) { row.hidden = !match(row); });
    Array.prototype.forEach.call(document.querySelectorAll('.gantt details'), function (d) {
      d.hidden = active && !d.querySelector('[data-s]:not([hidden])');
    });
    var all = document.querySelectorAll('#tasks tbody tr');
    var shown = document.querySelectorAll('#tasks tbody tr:not([hidden])');
    $('count').textContent = shown.length + ' de ' + all.length + ' tareas';
  };
  filters.forEach(function (f) { f.addEventListener('change', apply); });
  $('clear').addEventListener('click', function () {
    filters.forEach(function (f) { f.value = ''; });
    apply();
  });
  apply();
})();
`;

export const SCHEDULE_REPORT_CSP = reportCsp(STYLE, SCRIPT);

export interface ScheduleReportInput {
  projectId: string;
  name: string;
  data: ScheduleReportData;
  /** Comentario para el comité; vacío no deja hueco. No se guarda (CR-10). */
  comment: string;
  generatedLabel: string;
}

/** Filas de una lista que caben en el PDF; el resto queda en el HTML. */
const PRINT_ROWS = 12;

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const day = (iso: IsoDay | null): string => (iso === null ? '—' : iso.split('-').reverse().join('/'));
const month = (iso: IsoDay): string => `${MONTHS[Number(iso.slice(5, 7)) - 1] ?? ''} ${iso.slice(0, 4)}`;
const pct = (v: number | null): string => (v === null ? '—' : `${String(roundPct(v))} %`);
const days = (n: number): string => `${String(Math.abs(n))} ${Math.abs(n) === 1 ? 'día' : 'días'}`;
const n1 = (x: number): string => String(Math.round(x * 10) / 10);
const e = escapeHtml;

const kpi = (label: string, value: string, note: string, tone = ''): string =>
  `<section class="card k"><span class="muted">${label}</span><b${tone === '' ? '' : ` class="${tone}"`}>${value}</b><span class="muted">${note}</span></section>`;

function figures(d: ScheduleReportData): string {
  const dev = d.deviationDays;
  const shift =
    dev === null ? '' : dev > 0 ? ` · +${days(dev)}` : dev < 0 ? ` · −${days(dev)}` : ' · sin desvío';
  return [
    kpi(
      'Avance real',
      pct(d.actualPct),
      d.plannedPct === null ? 'sin línea base' : `planificado ${pct(d.plannedPct)}`,
    ),
    kpi(
      'Fin previsto',
      day(d.forecastEnd),
      d.baselineEnd === null ? 'sin línea base' : `línea base ${day(d.baselineEnd)}${shift}`,
      dev !== null && dev > 0 ? 'mid' : '',
    ),
    kpi('Tareas atrasadas', String(d.late), `en riesgo ${String(d.atRisk)}`, d.late > 0 ? 'bad' : ''),
    kpi(
      'Hitos cumplidos',
      `${String(d.milestones.done)} de ${String(d.milestones.total)}`,
      `${String(d.milestones.overdue)} ${d.milestones.overdue === 1 ? 'vencido' : 'vencidos'}`,
      d.milestones.overdue > 0 ? 'bad' : '',
    ),
  ].join('\n');
}

function curveSvg(curve: Curve, cutoff: IsoDay): string {
  const W = 1000;
  const H = 320;
  const L = 48;
  const R = 16;
  const T = 14;
  const B = 30;
  const span = Math.max(1, daysBetween(curve.from, curve.to));
  const x = (d: IsoDay): number => L + (daysBetween(curve.from, d) / span) * (W - L - R);
  const y = (v: number): number => T + (1 - v / 100) * (H - T - B);
  const path = (cls: string, points: readonly Point[]): string =>
    points.length < 2
      ? ''
      : `<path class="${cls}" d="${points.map((p, i) => `${i === 0 ? 'M' : 'L'}${n1(x(p.day))} ${n1(y(p.pct))}`).join(' ')}"/>`;
  const hits = (label: string, points: readonly Point[], cls: string): string =>
    points
      .map(
        (p) =>
          `<circle class="${cls}" cx="${n1(x(p.day))}" cy="${n1(y(p.pct))}" r="${cls === 'hit' ? '6' : '4'}"><title>${label} · ${day(p.day)}: ${pct(p.pct)}</title></circle>`,
      )
      .join('');
  const grid = [0, 25, 50, 75, 100]
    .map(
      (v) =>
        `<line class="grid" x1="${String(L)}" y1="${n1(y(v))}" x2="${String(W - R)}" y2="${n1(y(v))}"/><text class="axis" x="${String(L - 8)}" y="${n1(y(v) + 4)}" text-anchor="end">${String(v)}%</text>`,
    )
    .join('');
  const ticks = [0, 0.25, 0.5, 0.75, 1]
    .map((f, i) => {
      const d = addDays(curve.from, Math.round(span * f));
      const anchor = i === 0 ? 'start' : i === 4 ? 'end' : 'middle';
      return `<text class="axis" x="${n1(x(d))}" y="${String(H - 8)}" text-anchor="${anchor}">${month(d)}</text>`;
    })
    .join('');
  const cx = n1(x(cutoff));
  const near = x(cutoff) > W - 90;
  return `<svg viewBox="0 0 ${String(W)} ${String(H)}" role="img" aria-label="Curva S: línea base, plan vigente y avance real hasta la fecha de corte">${grid}${ticks}<line class="cut" x1="${cx}" y1="${String(T)}" x2="${cx}" y2="${String(H - B)}"/><text class="axis" x="${n1(x(cutoff) + (near ? -6 : 6))}" y="${String(T + 10)}" text-anchor="${near ? 'end' : 'start'}">corte</text>${path('base', curve.baseline)}${path('plan', curve.planned)}${path('est', curve.estimated)}${path('real', curve.recorded)}${hits('Línea base', curve.baseline, 'hit')}${hits('Plan vigente', curve.planned, 'hit')}${hits('Estimado', curve.estimated, 'hit')}${hits('Real', curve.recorded, 'dot')}</svg>`;
}

function curveCard(d: ScheduleReportData): string {
  const curve = d.curve;
  if (curve === null)
    return '<section class="card c12"><h2>Curva S</h2><p class="empty">El cronograma no tiene fechas suficientes para dibujar la curva.</p></section>';
  const legend = [
    d.hasBaseline ? '<span><i class="l-base"></i>Línea base</span>' : '',
    '<span><i class="l-plan"></i>Plan vigente</span>',
    '<span><i class="l-est"></i>Real estimado</span>',
    curve.recorded.length > 0 ? '<span><i class="l-real"></i>Real registrado</span>' : '',
  ].join('');
  const note = [
    d.hasBaseline ? '' : 'Sin línea base: no se dibuja la línea comprometida.',
    curve.recorded.length === 0
      ? 'No hay avances registrados hasta la fecha de corte: la línea real es una estimación con las fechas reales y el avance actual.'
      : `Antes del ${day(curve.recorded[0]?.day ?? null)} la línea real es una estimación con las fechas reales y el avance actual.`,
  ]
    .filter((t) => t !== '')
    .join(' ');
  return `<section class="card c12 curve"><h2>Curva S de avance</h2><div class="legend">${legend}</div><div class="scroll">${curveSvg(curve, d.cutoff)}</div><p class="muted">${note}</p></section>`;
}

interface Scale {
  from: IsoDay;
  span: number;
  cutoff: IsoDay;
}

function scaleOf(groups: readonly Group[], cutoff: IsoDay): Scale | null {
  const all = groups.flatMap((g) => [g.baseline, g.current]).filter((r): r is Range => r !== null);
  if (all.length === 0) return null;
  const from = all.reduce((m, r) => (r.start < m ? r.start : m), cutoff);
  const to = all.reduce((m, r) => (r.end > m ? r.end : m), cutoff);
  return { from, span: daysBetween(from, to) + 1, cutoff };
}

function bars(
  scale: Scale,
  baseline: Range | null,
  current: Range | null,
  late: boolean,
  title: string,
): string {
  const rect = (cls: string, r: Range | null, y: number, h: number): string => {
    if (r === null) return '';
    const x = (daysBetween(scale.from, r.start) / scale.span) * 1000;
    const w = Math.max(3, ((daysBetween(r.start, r.end) + 1) / scale.span) * 1000);
    return `<rect class="${cls}" x="${n1(x)}" y="${String(y)}" width="${n1(w)}" height="${String(h)}" rx="2"/>`;
  };
  const cut = ((daysBetween(scale.from, scale.cutoff) + 0.5) / scale.span) * 1000;
  return `<svg viewBox="0 0 1000 18" height="18" preserveAspectRatio="none" role="img" aria-label="${e(title)}"><title>${e(title)}</title>${rect(late ? 'r-late' : 'r-now', current, 1, 10)}${rect('r-base', baseline, 13, 4)}<rect class="r-cut" x="${n1(cut)}" y="0" width="2" height="18"/></svg>`;
}

const spanText = (r: Range | null): string => (r === null ? 'sin fechas' : `${day(r.start)} a ${day(r.end)}`);

const barTitle = (name: string, baseline: Range | null, current: Range | null, late: boolean): string =>
  `${name}: ${spanText(current)}; línea base ${spanText(baseline)}${late ? '; atrasa' : ''}`;

const attrs = (group: string, t: { owner: string | null; status: string }): string =>
  `data-g="${e(group)}" data-o="${e(t.owner ?? '')}" data-s="${e(t.status)}"`;

function gantt(d: ScheduleReportData): string {
  const scale = scaleOf(d.groups, d.cutoff);
  const title = d.hasBaseline ? 'Gantt frente a la línea base' : 'Gantt del plan vigente';
  if (scale === null)
    return `<section class="card c12"><h2>${title}</h2><p class="empty">Las tareas no tienen fechas planificadas.</p></section>`;
  const task = (group: string, t: TaskRow): string =>
    `<div class="g sub" ${attrs(group, t)}><span class="label" title="${e(t.activity)}">${e(t.id)} ${e(t.activity)}</span>${bars(scale, t.baseline, t.current, t.late, barTitle(t.activity, t.baseline, t.current, t.late))}<span class="num">${pct(t.pct)}</span></div>`;
  const rows = d.groups
    .map(
      (g) =>
        `<details><summary class="g"><span class="label" title="${e(g.name)}">${e(g.name)}${g.late ? ' <span class="bad">▲ atrasa</span>' : ''}</span>${bars(scale, g.baseline, g.current, g.late, barTitle(g.name, g.baseline, g.current, g.late))}<span class="num">${pct(g.pct)}</span></summary><div>${g.tasks.map((t) => task(g.name, t)).join('')}</div></details>`,
    )
    .join('\n');
  return `<section class="card c12 gantt flow"><h2>${title} <span class="muted screen">(abra cada ${d.groupKind} para ver sus tareas)</span></h2><div class="legend"><span><i class="l-now"></i>Vigente</span><span><i class="l-late"></i>Atrasa (▲)</span>${d.hasBaseline ? '<span><i class="l-base"></i>Línea base</span>' : ''}<span>Línea vertical: corte</span></div>${rows}</section>`;
}

function landmarks(list: readonly Landmark[]): string {
  if (list.length === 0)
    return '<section class="card c12"><h2>Hitos y fechas clave</h2><p class="empty">El cronograma no tiene hitos ni fechas clave.</p></section>';
  const rows = list
    .map((l) => {
      const dev = l.deviationDays;
      const shift =
        dev === null
          ? '—'
          : dev > 0
            ? `<span class="${dev > 14 ? 'bad' : 'mid'}">+${days(dev)}</span>`
            : dev < 0
              ? `−${days(dev)}`
              : 'sin desvío';
      const state = l.done ? '✓ Cumplido' : l.overdue ? '<span class="bad">✕ Vencido</span>' : 'Pendiente';
      return `<tr><td>${e(l.name)}</td><td>${l.kind}</td><td>${day(l.baseline)}</td><td>${day(l.forecast)}</td><td>${shift}</td><td>${state}</td></tr>`;
    })
    .join('');
  return `<section class="card c12 flow"><h2>Hitos y fechas clave</h2><div class="scroll"><table><thead><tr><th>Nombre</th><th>Tipo</th><th>Línea base o comprometida</th><th>Previsto o real</th><th>Desvío</th><th>Estado</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
}

function attentionTable(
  title: string,
  list: readonly Attention[],
  groupOfTask: ReadonlyMap<string, string>,
  none: string,
): string {
  if (list.length === 0) return `<h3>${title}</h3><p class="empty">${none}</p>`;
  const rows = list
    .map((a, i) => {
      const tone = a.tone === 'rojo' ? 'bad' : a.tone === 'ambar' ? 'mid' : '';
      return `<tr${i >= PRINT_ROWS ? ' class="extra"' : ''} ${attrs(groupOfTask.get(a.id) ?? '', a)}><td>${e(a.id)} ${e(a.activity)}</td><td>${e(a.owner ?? 'Sin responsable')}</td><td class="${tone}">${e(a.situation)}</td></tr>`;
    })
    .join('');
  const more =
    list.length > PRINT_ROWS
      ? `<p class="muted more">Y ${String(list.length - PRINT_ROWS)} más: el detalle está en el reporte HTML.</p>`
      : '';
  return `<h3>${title} (${String(list.length)})</h3><div class="scroll"><table><thead><tr><th>Actividad</th><th>Responsable</th><th>Situación</th></tr></thead><tbody>${rows}</tbody></table></div>${more}`;
}

function breakdown(title: string, list: readonly Breakdown[]): string {
  const rows = list
    .map((b) => {
      const note = `${String(b.count)} ${b.count === 1 ? 'tarea' : 'tareas'}${b.planned === null ? '' : ` · planificado ${pct(b.planned)}`}`;
      const mark =
        b.planned === null
          ? ''
          : `<rect class="r-mark" x="${n1(Math.min(996, b.planned * 10))}" y="0" width="4" height="14"/>`;
      return `<div class="g" title="${e(`${b.name}: ${pct(b.pct)}, ${note}`)}"><span class="label">${e(b.name)}</span><svg viewBox="0 0 1000 14" height="14" preserveAspectRatio="none" role="img" aria-label="${e(`${b.name}: ${pct(b.pct)}, ${note}`)}"><rect class="r-track" x="0" y="2" width="1000" height="10"/><rect class="r-fill" x="0" y="2" width="${n1((b.pct ?? 0) * 10)}" height="10"/>${mark}</svg><span class="num">${pct(b.pct)}</span></div>`;
    })
    .join('');
  return `<section class="card c6 screen"><h2>${title}</h2>${rows}<p class="muted">La marca vertical es el planificado.</p></section>`;
}

const options = (values: readonly string[], empty: string): string =>
  `<option value="">Todos</option>` +
  [...new Set(values)]
    .sort((a, b) => a.localeCompare(b, 'es', { numeric: true }))
    .map((v) => `<option value="=${e(v)}">${e(v === '' ? empty : v)}</option>`)
    .join('');

function detail(d: ScheduleReportData, groupOfTask: ReadonlyMap<string, string>): string {
  const kind = d.groupKind === 'fase' ? 'Fase' : 'Paso';
  const rows = d.tasks
    .map(
      (t) =>
        `<tr ${attrs(groupOfTask.get(t.id) ?? '', t)}><td>${e(t.id)}</td><td>${e(t.activity)}</td><td>${e(groupOfTask.get(t.id) ?? '')}</td><td>${e(t.owner ?? '')}</td><td>${e(t.status)}</td><td>${pct(t.pct)}</td><td>${day(t.current?.start ?? null)}</td><td>${day(t.current?.end ?? null)}</td><td>${day(t.baseline?.end ?? null)}</td></tr>`,
    )
    .join('');
  return `<details class="card c12 screen" id="tasks"><summary>Ver todas las tareas</summary><div class="scroll"><table><thead><tr><th>ID</th><th>Actividad</th><th>${kind}</th><th>Responsable</th><th>Estado</th><th>Avance</th><th>Inicio</th><th>Fin</th><th>Fin línea base</th></tr></thead><tbody>${rows}</tbody></table></div></details>`;
}

function body(d: ScheduleReportData): string {
  if (!d.hasTasks)
    return '<section class="card c12"><p class="empty">El cronograma no tiene tareas: no hay gráficos que mostrar. Agregue las tareas en la pestaña Cronograma.</p></section>';
  const groupOfTask = new Map(d.groups.flatMap((g) => g.tasks.map((t) => [t.id, g.name] as const)));
  const kind = d.groupKind === 'fase' ? 'Fase' : 'Paso';
  const filters = `<div class="filters"><label>${kind}<select id="f-group">${options(
    d.groups.map((g) => g.name),
    '(vacío)',
  )}</select></label><label>Responsable<select id="f-owner">${options(
    d.tasks.map((t) => t.owner ?? ''),
    'Sin responsable',
  )}</select></label><label>Estado<select id="f-status">${options(
    d.tasks.map((t) => t.status),
    '(vacío)',
  )}</select></label><button type="button" id="clear">Quitar filtros</button><span class="muted" id="count" role="status"></span></div>`;
  return `${figures(d)}
${curveCard(d)}
${filters}
${gantt(d)}
${landmarks(d.landmarks)}
<section class="card c12 flow"><h2>Requiere atención y próximos 30 días</h2>${attentionTable('Atrasadas y en riesgo', d.attention, groupOfTask, 'Ninguna tarea atrasada ni en riesgo.')}${attentionTable('Inician o vencen en 30 días', d.upcoming, groupOfTask, 'Nada inicia ni vence en los próximos 30 días.')}</section>
${breakdown(`Avance por ${d.groupKind}`, d.byPhase)}
${breakdown('Avance por responsable', d.byOwner)}
${detail(d, groupOfTask)}`;
}

export function buildScheduleReport({
  projectId,
  name,
  data,
  comment,
  generatedLabel,
}: ScheduleReportInput): string {
  const title = `${projectId} · ${name}`;
  const icon = { verde: '✓', ambar: '▲', rojo: '✕', gris: '○' }[data.light];
  const label = data.light === 'gris' && data.hasBaseline ? 'Sin tareas' : LIGHT_LABEL[data.light];
  // La frase ya empieza con el rótulo, que va en la píldora.
  const sentence = data.sentence.startsWith(`${label}: `)
    ? data.sentence.slice(label.length + 2)
    : data.sentence;
  const said = sentence.charAt(0).toUpperCase() + sentence.slice(1);
  const note = comment.trim();
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="${SCHEDULE_REPORT_CSP}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(`Reporte de cronograma · ${title}`)}</title>
<style>${STYLE}</style>
</head>
<body>
<main>
<header>
  <div class="brand">${LOGO_IMG}<div><h1>${e(title)}</h1><div class="muted">Cronograma · Corte ${day(data.cutoff)} · generado ${e(generatedLabel)}</div></div></div>
  <div class="tools"><button id="theme" type="button">Cambiar tema</button></div>
</header>
<section class="card status ${data.light}"><span class="pill">${icon} ${label}</span><b>${e(said)}</b></section>
${note === '' ? '' : `<section class="card c12 comment"><h2>Comentario para el comité</h2><p>${e(note)}</p></section>\n`}${body(data)}
</main>
<script>${SCRIPT}</script>
</body>
</html>
`;
}
