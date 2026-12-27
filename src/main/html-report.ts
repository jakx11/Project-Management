import { createHash } from 'node:crypto';
import type { ReportBlock, ReportContent } from '../shared/report';

// Arma el reporte HTML (spec cambios-2-4, CR-12 y CR-13): un solo archivo, sin red, con estilos y un guion fijos.
// Todo texto capturado pasa por `escapeHtml`, el único punto de escapado; el guion nunca lee datos como marcado.

const ORDER = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });

const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, (c) => ENTITIES[c] ?? c);

const STYLE = `
:root{color-scheme:light dark;--bg:#fff;--fg:#211d17;--muted:#5d5446;--line:#d9d1c2;--accent:#ff8800;--head:#faf8f4}
@media (prefers-color-scheme:dark){:root{--bg:#1a1714;--fg:#f2ece2;--muted:#b9b0a0;--line:#453f36;--head:#26221d}}
body{margin:0;padding:24px;background:var(--bg);color:var(--fg);font:14px/1.45 "Segoe UI",system-ui,sans-serif}
header{border-bottom:3px solid var(--accent);padding-bottom:8px;margin-bottom:16px}
h1{margin:0 0 6px;font-size:22px}h2{font-size:16px;margin:24px 0 8px}
dl{display:grid;grid-template-columns:auto 1fr;gap:2px 12px;margin:0;color:var(--muted)}dd{margin:0;color:var(--fg)}
.figures{display:flex;flex-wrap:wrap;gap:12px;padding:0;list-style:none}
.figures li{border:1px solid var(--line);border-radius:6px;padding:8px 12px;min-width:140px}
.figures b{display:block;font-size:20px}.figures span{color:var(--muted);font-size:12px}
.wrap{overflow-x:auto}table{border-collapse:collapse;width:100%;margin-bottom:8px}
th,td{border-bottom:1px solid var(--line);padding:5px 8px;text-align:left;vertical-align:top}
th{background:var(--head)}th button{all:unset;cursor:pointer;font-weight:700}th button:focus-visible{outline:2px solid var(--accent)}
input,select{font:inherit;color:inherit;background:var(--bg);border:1px solid var(--line);border-radius:4px;padding:3px 6px;box-sizing:border-box}
th select{display:block;width:100%;min-width:90px;max-width:220px;font-weight:400;margin-top:4px}
.search{margin:0 0 8px;display:flex;gap:8px;align-items:center}.count{color:var(--muted);font-size:12px}
@media print{select,.search{display:none}}
`;

const SCRIPT = `
(function () {
  var norm = function (s) { return s.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase(); };
  var order = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });
  document.querySelectorAll('[data-table]').forEach(function (box) {
    var table = box.querySelector('table');
    var body = table.tBodies[0];
    var rows = Array.prototype.slice.call(body.rows);
    var search = box.querySelector('.search input');
    var filters = Array.prototype.slice.call(table.querySelectorAll('th select'));
    var count = box.querySelector('.count');
    var key = function (c) { return !c ? '' : c.hasAttribute('data-v') ? c.getAttribute('data-v') : c.textContent; };
    var apply = function () {
      var all = norm(search.value.trim());
      var shown = 0;
      rows.forEach(function (row) {
        var cells = Array.prototype.map.call(row.cells, function (c) { return norm(c.textContent); });
        var ok = (all === '' || cells.join(' ').indexOf(all) >= 0) && filters.every(function (f, i) {
          return f.value === '' || f.value === '=' + key(row.cells[i]);
        });
        row.hidden = !ok;
        if (ok) shown += 1;
      });
      count.textContent = shown + ' de ' + rows.length + ' filas';
    };
    box.addEventListener('input', apply);
    table.querySelectorAll('th button').forEach(function (button, i) {
      button.addEventListener('click', function () {
        var th = button.parentNode;
        var dir = th.getAttribute('aria-sort') === 'ascending' ? -1 : 1;
        table.querySelectorAll('th').forEach(function (x) { x.removeAttribute('aria-sort'); });
        th.setAttribute('aria-sort', dir === 1 ? 'ascending' : 'descending');
        rows.sort(function (a, b) {
          return dir * order.compare(a.cells[i] ? a.cells[i].textContent : '', b.cells[i] ? b.cells[i].textContent : '');
        });
        rows.forEach(function (row) { body.appendChild(row); });
      });
    });
    apply();
  });
})();
`;

const hash = (text: string): string => `'sha256-${createHash('sha256').update(text).digest('base64')}'`;

/** La política del archivo: nada de red ni de otros guiones o estilos que los dos fijos. */
export const REPORT_CSP = `default-src 'none'; style-src ${hash(STYLE)}; script-src ${hash(SCRIPT)}; base-uri 'none'; form-action 'none'`;

/** La lista de una columna: cada valor una vez. «=» distingue «Todos» (sin valor) de la celda vacía. */
const options = (values: string[]): string =>
  `<option value="">Todos</option>` +
  [...new Set(values)]
    .sort(ORDER.compare)
    .map((v) => `<option value="=${escapeHtml(v)}">${v === '' ? '(vacío)' : escapeHtml(v)}</option>`)
    .join('');

const cell = (text: string, key: string): string =>
  `<td${key === text ? '' : ` data-v="${escapeHtml(key)}"`}>${escapeHtml(text)}</td>`;

const table = (headers: string[], rows: string[][], keys: string[][] = rows): string => {
  const width = Math.max(headers.length, ...rows.map((r) => r.length));
  const columns = Array.from({ length: width }, (_, i) => i);
  const head = columns
    .map((i) => {
      const name = headers[i] ?? '';
      const label = escapeHtml(name === '' ? `Columna ${String(i + 1)}` : name);
      return `<th scope="col"><button type="button">${label}</button><select aria-label="Filtrar ${label}">${options(keys.map((r) => r[i] ?? ''))}</select></th>`;
    })
    .join('');
  const body = rows
    .map((row, n) => `<tr>${columns.map((i) => cell(row[i] ?? '', keys[n]?.[i] ?? '')).join('')}</tr>`)
    .join('\n');
  return `<section data-table><p class="search"><label>Buscar <input type="search"></label><span class="count" role="status"></span></p><div class="wrap"><table><thead><tr>${head}</tr></thead><tbody>\n${body}\n</tbody></table></div></section>`;
};

const block = (b: ReportBlock): string => {
  if (b.kind === 'heading') return `<h2>${escapeHtml(b.text)}</h2>`;
  if (b.kind === 'text') return `<p>${escapeHtml(b.text)}</p>`;
  return table(b.headers, b.rows, b.keys);
};

export function buildHtmlReport(content: ReportContent): string {
  const meta = content.meta.map(([k, v]) => `<dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v)}</dd>`).join('');
  const figures = content.figures
    .map(
      ([label, value, note]) =>
        `<li>${escapeHtml(label)}<b>${escapeHtml(value)}</b><span>${escapeHtml(note)}</span></li>`,
    )
    .join('');
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="${REPORT_CSP}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(content.title)}</title>
<style>${STYLE}</style>
</head>
<body>
<header><h1>${escapeHtml(content.title)}</h1><dl>${meta}</dl></header>
<main>
${figures === '' ? '' : `<ul class="figures">${figures}</ul>\n`}${content.blocks.map(block).join('\n')}
</main>
<script>${SCRIPT}</script>
</body>
</html>
`;
}
