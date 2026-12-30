import { createHash } from 'node:crypto';
import logoBase64 from '../renderer/assets/somoscmi.png?base64';

// Armazón común de los reportes para gerencia (spec reportes-gerencia, D-1): estilo base, política de contenido con
// huellas, logo, tema claro y oscuro y escapado. El HTML del portafolio sale de aquí byte a byte como en la 2.5.0.

export const BASE_STYLE = `
:root{color-scheme:light dark;--page:#f6f4f0;--card:#fcfcfb;--fg:#0b0b0b;--muted:#52514e;--line:#e4e1da;--s1:#2a78d6;--s2:#1baa7a;--track:#ecebe6;--good:#0b7a0b;--warn:#a86f00;--crit:#d03b3b;--accent:#ff8800}
:root[data-theme=dark]{color-scheme:dark;--page:#121211;--card:#1a1a19;--fg:#fff;--muted:#c3c2b7;--line:#33322f;--s1:#3987e5;--s2:#199e70;--track:#2a2a28;--good:#3fc23f;--warn:#fab219}
:root[data-theme=light]{color-scheme:light}
*{box-sizing:border-box}
body{margin:0;background:var(--page);color:var(--fg);font:14px/1.4 "Segoe UI",system-ui,sans-serif;padding:20px}
main{max-width:1180px;margin:auto;display:grid;gap:14px;grid-template-columns:repeat(12,1fr)}
header{grid-column:1/-1;display:flex;justify-content:space-between;align-items:end;gap:12px;flex-wrap:wrap;border-bottom:4px solid var(--accent);padding-bottom:10px}
.brand{display:flex;gap:14px;align-items:center}.logo{height:40px;background:#fff;border-radius:8px;padding:5px 8px}
:root[data-theme=dark] .logo{background:var(--card);border:1px solid #857c6b;filter:invert(1) hue-rotate(180deg)}
h1{margin:0;font-size:24px}h2{margin:0 0 10px;font-size:14px}
.muted{color:var(--muted);font-size:12px}
select,button,summary{font:inherit;color:inherit;background:var(--card);border:1px solid var(--line);border-radius:8px;padding:6px 10px;cursor:pointer}
button:focus-visible,summary:focus-visible,input:focus-visible,.row:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px;min-width:0}
.k{grid-column:span 3}.k b{display:block;font-size:34px;line-height:1.15}
.c4{grid-column:span 4}.c6{grid-column:span 6}.c8{grid-column:span 8}.c12{grid-column:1/-1}
@media (max-width:820px){.k{grid-column:span 6}.c4,.c6,.c8{grid-column:1/-1}}
`;

/** Reglas de papel comunes, dentro de `@media print`: A4 horizontal, siempre claro y sin partir bloques. */
export const PRINT_BASE = `@page{size:A4 landscape;margin:10mm}
:root,:root[data-theme=dark]{color-scheme:light;--page:#fff;--card:#fff;--fg:#0b0b0b;--muted:#52514e;--line:#e4e1da;--s1:#2a78d6;--s2:#1baa7a;--track:#ecebe6;--good:#0b7a0b;--warn:#a86f00;--crit:#d03b3b}
*{-webkit-print-color-adjust:exact;print-color-adjust:exact}
:root[data-theme=dark] .logo,.logo{background:#fff;border:0;filter:none}
body{padding:0;font-size:12px}
main{display:grid;gap:8px;max-width:none}
.card{break-inside:avoid;padding:10px}
.card.flow{break-inside:auto}
tr,.g{break-inside:avoid}thead{display:table-header-group}h2,h3{break-after:avoid}
`;

/** El guion que pinta el tema; usa `$` del guion que lo incluye y un botón `#theme`. */
export const THEME_SCRIPT = `  var root = document.documentElement;
  var paint = function (theme) {
    root.dataset.theme = theme;
    $('theme').textContent = theme === 'dark' ? '☀ Claro' : '☾ Oscuro';
  };
  paint(matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light');
  $('theme').addEventListener('click', function () { paint(root.dataset.theme === 'dark' ? 'light' : 'dark'); });
`;

export const sha256 = (text: string): string => createHash('sha256').update(text).digest('base64');
const hash = (text: string): string => `'sha256-${sha256(text)}'`;

/** La política del archivo: nada de red ni más guion o estilo que los dados (fijos); solo el logo como `data:`. */
export const reportCsp = (style: string, script: string): string =>
  `default-src 'none'; img-src data:; style-src ${hash(style)}; script-src ${hash(script)}; base-uri 'none'; form-action 'none'`;

export const LOGO_IMG = `<img class="logo" alt="CMI" src="data:image/png;base64,${logoBase64}">`;

/**
 * El texto de la persona va como JSON dentro de un bloque que no se ejecuta: `<`, `>` y `&` se escapan para que
 * nada cierre el bloque ni abra marcado, y los separadores de línea de Unicode para que el JSON valga como texto.
 */
export const jsonForHtml = (value: unknown): string =>
  JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** El único punto de escapado del texto capturado que va como marcado. */
export const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, (c) => ENTITIES[c] ?? c);
