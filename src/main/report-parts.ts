import { BASE_STYLE, escapeHtml, LOGO_IMG, PRINT_BASE, reportCsp, THEME_SCRIPT } from './report-shell';

// Piezas de los reportes que se arman enteros en el principal (Proyecto, Riesgos y los que siguen): página, cifras y
// tablas. El guion fijo solo pone el tema; sin atributos `style`, que la política no admite.

export const PARTS_STYLE = `${BASE_STYLE}.k b{font-size:28px}
.brand>div{min-width:0;overflow-wrap:anywhere}
.bad{color:var(--crit);font-weight:600}.mid{color:var(--warn);font-weight:600}.ok{color:var(--good);font-weight:600}
table{width:100%;border-collapse:collapse;font-size:13px}td,th{text-align:left;padding:5px 8px;border-bottom:1px solid var(--line);overflow-wrap:anywhere}
.scroll{overflow-x:auto}
details.card>summary{font-weight:700;border:0;padding:0;background:none}
@media (max-width:600px){body{padding:10px}.k{grid-column:1/-1}}
@media screen and (max-width:600px){table{min-width:600px}}
@media print{
${PRINT_BASE}button,details{display:none}
td,th{overflow-wrap:break-word}
}
`;

const SCRIPT = `
(function () {
  var $ = function (id) { return document.getElementById(id); };
${THEME_SCRIPT}
})();
`;

export const partsCsp = (style: string): string => reportCsp(style, SCRIPT);

export const day = (iso: string | null): string => (iso === null ? '—' : iso.split('-').reverse().join('/'));

export const kpi = (label: string, value: string, note: string, tone = '', span = ''): string =>
  `<section class="card k${span}"><span class="muted">${label}</span><b${tone === '' ? '' : ` class="${tone}"`}>${value}</b><span class="muted">${note}</span></section>`;

/** Las celdas llegan ya escapadas. */
export const table = (head: readonly string[], rows: readonly string[][]): string =>
  `<div class="scroll"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

export function reportPage(input: {
  style: string;
  /** Texto plano: se escapa aquí. */
  title: string;
  heading: string;
  /** Ya escapado. */
  meta: string;
  body: string;
}): string {
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${partsCsp(input.style)}">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(input.title)}</title>
<style>${input.style}</style>
</head>
<body>
<main>
<header><div class="brand">${LOGO_IMG}<div><h1>${escapeHtml(input.heading)}</h1><div class="muted">${input.meta}</div></div></div><button id="theme" type="button">Tema</button></header>
${input.body}
</main>
<script>${SCRIPT}</script>
</body>
</html>
`;
}
