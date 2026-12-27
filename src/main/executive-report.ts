import { createHash } from 'node:crypto';
import logoBase64 from '../renderer/assets/somoscmi.png?base64';
import { PHASES } from '../modules/pmo/domain/types';
import type { ExecutiveData } from '../modules/pmo/report/executive-data';

// Arma el reporte ejecutivo (spec reporte-ejecutivo): un solo archivo sin red, con estilos y guion fijos. Los datos
// van aparte, como JSON escapado dentro de un bloque que el navegador no ejecuta; el guion los lee y construye todo
// con `textContent`, nunca como marcado. La política es la del reporte HTML de cambios-2-4, más el logo (`data:`).

const STYLE = `
:root{color-scheme:light dark;--page:#f6f4f0;--card:#fcfcfb;--fg:#0b0b0b;--muted:#52514e;--line:#e4e1da;--s1:#2a78d6;--s2:#1baa7a;--track:#ecebe6;--good:#0b7a0b;--warn:#a86f00;--crit:#d03b3b;--accent:#ff8800}
:root[data-theme=dark]{color-scheme:dark;--page:#121211;--card:#1a1a19;--fg:#fff;--muted:#c3c2b7;--line:#33322f;--s1:#3987e5;--s2:#199e70;--track:#2a2a28;--good:#3fc23f;--warn:#fab219}
:root[data-theme=light]{color-scheme:light}
*{box-sizing:border-box}
body{margin:0;background:var(--page);color:var(--fg);font:14px/1.4 "Segoe UI",system-ui,sans-serif;padding:20px}
main{max-width:1180px;margin:auto;display:grid;gap:14px;grid-template-columns:repeat(12,1fr)}
header{grid-column:1/-1;display:flex;justify-content:space-between;align-items:end;gap:12px;flex-wrap:wrap;border-bottom:4px solid var(--accent);padding-bottom:10px}
.brand{display:flex;gap:14px;align-items:center}.logo{height:40px;background:#fff;border-radius:8px;padding:5px 8px}
h1{margin:0;font-size:24px}h2{margin:0 0 10px;font-size:14px}
.muted{color:var(--muted);font-size:12px}
select,button,summary{font:inherit;color:inherit;background:var(--card);border:1px solid var(--line);border-radius:8px;padding:6px 10px;cursor:pointer}
button:focus-visible,summary:focus-visible,input:focus-visible,.row:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px;min-width:0}
.k{grid-column:span 3}.k b{display:block;font-size:34px;line-height:1.15}
.c4{grid-column:span 4}.c6{grid-column:span 6}.c8{grid-column:span 8}.c12{grid-column:1/-1}
@media (max-width:820px){.k{grid-column:span 6}.c4,.c6,.c8{grid-column:1/-1}}
.row{display:grid;grid-template-columns:150px 1fr 54px;gap:8px;align-items:center;padding:4px 6px;border:0;border-radius:6px;width:100%;text-align:left;background:none}
.row:hover{background:var(--track)}
.name{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bar{height:9px;border-radius:0 4px 4px 0;background:var(--s1);width:0;transition:width .7s ease}
.bar.b{background:var(--s2);margin-top:2px}
.num{text-align:right;font-variant-numeric:tabular-nums;font-size:12px}
.legend{display:flex;gap:14px;font-size:12px;color:var(--muted);margin-bottom:6px;flex-wrap:wrap}
.legend i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px}
.donut{display:flex;gap:16px;align-items:center;flex-wrap:wrap}
.donut circle{cursor:pointer;transition:opacity .3s}
.donut button{display:block;border:0;padding:3px 6px;text-align:left;width:100%;background:none}
.donut button[aria-pressed=true]{background:var(--track);font-weight:700}
.line{position:relative;height:150px;margin:0 70px}
.line::before{content:"";position:absolute;top:74px;left:0;right:0;border-top:2px solid var(--line)}
.pin{position:absolute;transform:translateX(-50%);text-align:center;width:130px;font-size:12px}
.pin i{display:block;width:14px;height:14px;border-radius:50%;background:var(--s1);border:2px solid var(--card);margin:0 auto}
table{width:100%;border-collapse:collapse;font-size:13px}td,th{text-align:left;padding:5px 8px;border-bottom:1px solid var(--line)}
details.card>summary{font-weight:700;border:0;padding:0;background:none}
#picker{position:relative}#picker summary{font-weight:400;min-width:220px}
.menu{position:absolute;right:0;z-index:2;width:300px;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:8px;box-shadow:0 8px 24px #0003;max-height:320px;overflow:auto}
.menu input[type=search]{width:100%;font:inherit;padding:5px 8px;margin-bottom:6px;color:inherit;background:var(--card);border:1px solid var(--line);border-radius:6px}
.menu label{display:flex;gap:8px;padding:4px 2px;cursor:pointer}
#chips{flex-basis:100%;display:flex;gap:6px;flex-wrap:wrap}#chips:empty{display:none}
[hidden]{display:none!important}
.ring{text-align:center}.route{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center;font-size:12px}
.steps{display:grid;grid-template-columns:repeat(6,1fr);gap:4px;text-align:center;font-size:11px}
.route i,.steps i{display:block;height:12px;border-radius:4px;background:var(--track);margin-bottom:4px}
.route .A i,.steps .A i{background:var(--good)}.route .P i,.steps .P i{background:var(--s1)}
.matrix{display:grid;grid-template-columns:repeat(5,1fr);gap:2px}.matrix div{height:30px;display:grid;place-items:center;border-radius:4px;background:var(--track);font-weight:700;font-size:12px}
.matrix .z-Alto{background:color-mix(in srgb,var(--crit) 40%,var(--track))}.matrix .z-Medio{background:color-mix(in srgb,var(--warn) 40%,var(--track))}.matrix .z-Bajo{background:color-mix(in srgb,var(--good) 30%,var(--track))}
#one-b{display:flex;gap:28px;flex-wrap:wrap;align-items:center}
.tools{display:flex;gap:8px;align-items:start}.trackbox{background:var(--track);border-radius:4px}
.legend .s1{background:var(--s1)}.legend .s2{background:var(--s2)}
@media print{select,button,#picker{display:none}body{padding:0}}
`;

const SCRIPT = String.raw`
(function () {
  var D = JSON.parse(document.getElementById('pulse-data').textContent);
  var P = D.projects;
  var H = {
    'Saludable': ['var(--good)', '✓'],
    'Atención': ['var(--warn)', '▲'],
    'Crítico': ['var(--crit)', '✕']
  };
  var HEALTH = ['Saludable', 'Atención', 'Crítico'];
  var ids = new Set();
  var healthFilter = '';
  var $ = function (id) { return document.getElementById(id); };
  var SVG = 'http://www.w3.org/2000/svg';
  var el = function (tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  };
  var sv = function (tag, attrs) {
    var e = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    return e;
  };
  var label = function (p) { return p.key + ' · ' + p.name; };
  var norm = function (s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); };
  var num = new Intl.NumberFormat('es', { maximumFractionDigits: 0 });
  var pct = function (v) { return v === null ? 'Sin dato' : num.format(v) + ' %'; };
  var sum = function (list, f) { return list.reduce(function (a, p) { return a + f(p); }, 0); };
  var grow = function (bar, value, max) {
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      bar.style.width = Math.max(0, Math.min(100, max > 0 ? (value / max) * 100 : 0)) + '%';
    }); });
  };

  P.forEach(function (p) {
    var l = el('label'), c = el('input');
    c.type = 'checkbox';
    c.value = p.key;
    c.addEventListener('change', function () {
      if (c.checked) ids.add(p.key); else ids.delete(p.key);
      healthFilter = '';
      draw();
    });
    l.append(c, document.createTextNode(label(p)));
    $('opts').append(l);
  });
  $('q').addEventListener('input', function () {
    var q = norm($('q').value);
    Array.prototype.forEach.call($('opts').children, function (l) { l.hidden = !norm(l.textContent).includes(q); });
  });
  $('all').addEventListener('click', function () { ids.clear(); healthFilter = ''; draw(); });
  document.addEventListener('click', function (e) {
    if (!e.composedPath().includes($('picker'))) $('picker').open = false;
  });
  var choose = function (key) {
    if (ids.size === 1 && ids.has(key)) ids.clear(); else { ids.clear(); ids.add(key); }
    healthFilter = '';
    draw();
  };

  var ring = function (title, value, color) {
    var d = el('div', 'ring');
    var C = 2 * Math.PI * 48;
    var s = sv('svg', { width: 120, height: 120, viewBox: '0 0 120 120', role: 'img', 'aria-label': title + ': ' + pct(value) });
    var back = sv('circle', { cx: 60, cy: 60, r: 48, fill: 'none', 'stroke-width': 14 });
    back.style.stroke = 'var(--track)';
    var fill = sv('circle', { cx: 60, cy: 60, r: 48, fill: 'none', 'stroke-width': 14, transform: 'rotate(-90 60 60)',
      'stroke-dasharray': (value === null ? 0 : Math.min(100, Math.max(0, value)) / 100 * C) + ' ' + C });
    fill.style.stroke = color;
    var t = sv('text', { x: 60, y: 68, 'text-anchor': 'middle' });
    t.style.cssText = 'font-size:20px;font-weight:700;fill:var(--fg)';
    t.textContent = value === null ? '—' : num.format(value) + ' %';
    s.append(back, fill, t);
    d.append(s, el('div', 'muted', title));
    return d;
  };

  var marks = function (list, cls, caption) {
    var g = el('div', cls);
    list.forEach(function (m) {
      var c = el('div', m.state);
      c.append(el('i'), el('div', '', m.name), el('div', 'muted', caption(m)));
      g.append(c);
    });
    return g;
  };

  var one = function (list) {
    var box = $('one');
    box.hidden = !(ids.size === 1 && list.length === 1);
    if (box.hidden) return;
    var p = list[0];
    $('one-t').textContent = label(p) + '  ' + H[p.health][1] + ' ' + p.health;
    var parts = [ring('Avance', p.progressPct, 'var(--s1)'), ring('Presupuesto ejecutado', p.executedPct, 'var(--s2)')];
    var middle = el('div');
    middle.style.flex = '1 1 320px';
    if (p.plant) {
      middle.append(el('div', 'muted', 'Compuertas de los pasos de la planta'));
      middle.append(marks(p.plant.steps.map(function (s) {
        return { name: 'P' + s.n, state: s.gateReady ? 'A' : '', note: s.gateReady ? '✓' : s.done + '/' + s.active };
      }), 'steps', function (m) { return m.note; }));
    } else if (p.route) {
      middle.append(el('div', 'muted', 'Ruta de Puntos de Control'));
      middle.append(marks(p.route.map(function (r, i) {
        return { name: 'PC' + (i + 1), state: r, note: r === 'A' ? '✓' : r === 'N' ? 'n/a' : r === 'P' ? (p.nextPc && p.nextPc.days !== null ? (p.nextPc.days < 0 ? 'vencido' : 'en ' + p.nextPc.days + ' d') : 'próximo') : '' };
      }), 'route', function (m) { return m.note; }));
    } else {
      middle.append(el('div', 'muted', 'Sin Puntos de Control: el proyecto no está clasificado'));
    }
    parts.push(middle);
    var m = el('div');
    m.style.width = '190px';
    m.append(el('div', 'muted', 'Riesgos vigentes: probabilidad (→) × impacto (↑)'));
    var grid = el('div', 'matrix');
    for (var imp = 5; imp >= 1; imp--) {
      for (var prob = 1; prob <= 5; prob++) {
        var cell = p.matrix.filter(function (c) { return c.p === prob && c.i === imp; })[0];
        var d = el('div', cell ? 'z-' + cell.z : '', cell ? String(cell.n) : '');
        d.title = 'Probabilidad ' + prob + ', impacto ' + imp;
        grid.append(d);
      }
    }
    m.append(grid);
    parts.push(m);
    $('one-b').replaceChildren.apply($('one-b'), parts);
  };

  var rows = function (box, list, values, unit, max, key) {
    box.replaceChildren();
    if (!list.length) { box.append(el('p', 'muted', 'Sin datos para mostrar.')); return; }
    list.forEach(function (p) {
      var r = el('button', 'row');
      r.type = 'button';
      r.title = label(p);
      r.addEventListener('click', function () { choose(p.key); });
      var bars = el('div'), nums = el('div', 'num');
      values(p).forEach(function (v, j) {
        var b = el('div', 'bar' + (j ? ' b' : ''));
        bars.append(b);
        nums.append(el('div', '', v === null ? '—' : num.format(v) + unit));
        grow(b, v === null ? 0 : v, max);
      });
      r.append(el('div', 'name', key ? key(p) : p.name), bars, nums);
      box.append(r);
    });
  };

  function draw() {
    Array.prototype.forEach.call($('opts').querySelectorAll('input'), function (c) { c.checked = ids.has(c.value); });
    $('sum').textContent = ids.size ? 'Proyectos: ' + ids.size + ' elegido' + (ids.size > 1 ? 's' : '') : 'Proyectos: todos';
    $('chips').replaceChildren.apply($('chips'), P.filter(function (p) { return ids.has(p.key); }).map(function (p) {
      var b = el('button', '', label(p) + '  ✕');
      b.type = 'button';
      b.title = 'Quitar ' + label(p);
      b.addEventListener('click', function () { ids.delete(p.key); draw(); });
      return b;
    }));
    var base = P.filter(function (p) { return !ids.size || ids.has(p.key); });
    var L = base.filter(function (p) { return !healthFilter || p.health === healthFilter; });
    var n = L.length;
    one(L);
    $('k1').textContent = String(n);
    $('k1b').textContent = L.filter(function (p) { return p.health !== 'Saludable'; }).length + ' requieren atención';
    var withProgress = L.filter(function (p) { return p.progressPct !== null; });
    var avg = withProgress.length ? Math.round(sum(withProgress, function (p) { return p.progressPct; }) / withProgress.length) : null;
    $('k2').textContent = avg === null ? 'Sin dato' : avg + ' %';
    $('k2b').style.width = (avg === null ? 0 : Math.min(100, avg)) + '%';
    var approved = sum(L, function (p) { return p.approvedUsd || 0; });
    var executed = sum(L, function (p) { return p.executedUsd || 0; });
    $('k3').textContent = approved > 0 ? Math.round(executed / approved * 100) + ' %' : 'Sin dato';
    $('k3b').textContent = 'de USD ' + num.format(approved);
    $('k4').textContent = String(sum(L, function (p) { return p.highRisks; }));

    var svg = $('donut'), dl = $('dl');
    svg.replaceChildren();
    dl.replaceChildren();
    var C = 2 * Math.PI * 58, off = 0;
    HEALTH.forEach(function (k) {
      var q = base.filter(function (p) { return p.health === k; }).length;
      var len = base.length ? q / base.length * C : 0;
      var toggle = function () { healthFilter = healthFilter === k ? '' : k; draw(); };
      if (q) {
        var c = sv('circle', { cx: 75, cy: 75, r: 58, fill: 'none', 'stroke-width': 22,
          'stroke-dasharray': Math.max(len - 2, 0) + ' ' + C, 'stroke-dashoffset': -off, transform: 'rotate(-90 75 75)',
          opacity: healthFilter && healthFilter !== k ? 0.3 : 1 });
        c.style.stroke = H[k][0];
        var tt = sv('title');
        tt.textContent = k + ': ' + q;
        c.append(tt);
        c.addEventListener('click', toggle);
        svg.append(c);
      }
      off += len;
      var b = el('button');
      b.type = 'button';
      b.setAttribute('aria-pressed', String(healthFilter === k));
      var dot = el('span', '', H[k][1] + ' ');
      dot.style.color = H[k][0];
      b.append(dot, document.createTextNode(k + ' · ' + q));
      b.addEventListener('click', toggle);
      dl.append(b);
    });
    var t = sv('text', { x: 75, y: 84, 'text-anchor': 'middle' });
    t.style.cssText = 'font-size:28px;font-weight:700;fill:var(--fg)';
    t.textContent = String(n);
    svg.append(t);

    rows($('pv'), L, function (p) { return [p.progressPct, p.executedPct]; }, ' %', 100);
    rows($('risk'), L.filter(function (p) { return p.highRisks > 0; }).sort(function (a, b) { return b.highRisks - a.highRisks; }),
      function (p) { return [p.highRisks]; }, '', Math.max.apply(null, [1].concat(L.map(function (p) { return p.highRisks; }))));

    var ph = $('phase');
    ph.replaceChildren();
    D.phases.concat(['Sin fase']).forEach(function (name) {
      var q = L.filter(function (p) { return (p.phase || 'Sin fase') === name; }).length;
      if (name === 'Sin fase' && !q) return;
      var r = el('div', 'row'), w = el('div'), b = el('div', 'bar');
      w.append(b);
      r.append(el('div', 'name', name), w, el('div', 'num', String(q)));
      ph.append(r);
      grow(b, q, n || 1);
    });

    var line = $('line');
    line.replaceChildren();
    var dated = L.filter(function (p) { return p.nextPc && p.nextPc.days !== null; }).sort(function (a, b) { return a.nextPc.days - b.nextPc.days; });
    var maxDays = Math.max.apply(null, [30].concat(dated.map(function (p) { return p.nextPc.days; })));
    dated.forEach(function (p, i) {
      var d = el('div', 'pin');
      var days = p.nextPc.days;
      d.style.left = (Math.max(0, days) / maxDays * 100) + '%';
      d.style.top = i % 2 ? '68px' : '20px';
      var lab = el('div');
      lab.append(el('b', '', 'PC' + p.nextPc.n + ' · ' + p.key), el('div', 'muted', days < 0 ? 'vencido hace ' + (-days) + ' d' : 'en ' + days + ' días'));
      var dot = el('i');
      if (i % 2) d.append(dot, lab); else d.append(lab, dot);
      d.title = label(p);
      line.append(d);
    });
    var undated = L.filter(function (p) { return p.nextPc && p.nextPc.days === null; }).length;
    $('line-note').textContent = (dated.length ? '' : 'Ningún proyecto tiene fecha de próximo Punto de Control. ') + (undated ? undated + ' sin fecha planeada.' : '');

    var tb = $('tb');
    tb.replaceChildren();
    L.forEach(function (p) {
      var tr = el('tr');
      [label(p), H[p.health][1] + ' ' + p.health, p.phase || 'Sin fase', pct(p.progressPct), pct(p.executedPct), String(p.highRisks),
        p.nextPc ? 'PC' + p.nextPc.n + (p.nextPc.date ? ' · ' + p.nextPc.date : ' · sin fecha') : '—'].forEach(function (v) {
        tr.append(el('td', '', v));
      });
      tb.append(tr);
    });
  }

  var root = document.documentElement;
  var paint = function (theme) {
    root.dataset.theme = theme;
    $('theme').textContent = theme === 'dark' ? '☀ Claro' : '☾ Oscuro';
  };
  paint(matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light');
  $('theme').addEventListener('click', function () { paint(root.dataset.theme === 'dark' ? 'light' : 'dark'); });
  $('cut').textContent = 'Corte ' + D.cutoff + ' · generado ' + D.generatedLabel;
  draw();
})();
`;

const sha256 = (text: string): string => createHash('sha256').update(text).digest('base64');
const hash = (text: string): string => `'sha256-${sha256(text)}'`;

/** La política del archivo: nada de red ni más guion o estilo que los dos fijos; solo el logo como `data:`. */
export const EXECUTIVE_CSP = `default-src 'none'; img-src data:; style-src ${hash(STYLE)}; script-src ${hash(SCRIPT)}; base-uri 'none'; form-action 'none'`;

/**
 * El texto de la persona va como JSON dentro de un bloque que no se ejecuta: `<`, `>` y `&` se escapan para que
 * nada cierre el bloque ni abra marcado, y los separadores de línea de Unicode para que el JSON valga como texto.
 */
const jsonForHtml = (value: unknown): string =>
  JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

/** Huella de los datos sin la hora de generación: sirve para no reescribir un archivo que ya está al día. */
export const dataFingerprint = (data: ExecutiveData): string => {
  const rest = { cutoff: data.cutoff, projects: data.projects };
  return sha256(JSON.stringify(rest))
    .replace(/[^A-Za-z0-9]/g, '')
    .slice(0, 32);
};

export function buildExecutiveReport(data: ExecutiveData): string {
  return `<!DOCTYPE html>
<html lang="es" data-fingerprint="${dataFingerprint(data)}">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="${EXECUTIVE_CSP}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Reporte ejecutivo · Portafolio</title>
<style>${STYLE}</style>
</head>
<body>
<main>
<header>
  <div class="brand"><img class="logo" alt="CMI" src="data:image/png;base64,${logoBase64}"><div><h1>Portafolio TI Energía</h1><div class="muted" id="cut"></div></div></div>
  <div class="tools"><details id="picker"><summary id="sum">Proyectos: todos</summary><div class="menu"><input id="q" type="search" placeholder="Buscar proyecto" aria-label="Buscar proyecto"><div id="opts"></div></div></details><button id="all" type="button">Ver todo</button><button id="theme" type="button">Cambiar tema</button></div>
  <div id="chips"></div>
</header>
<section class="card c12" id="one" hidden><h2 id="one-t"></h2><div id="one-b"></div></section>
<section class="card k"><span class="muted">Proyectos</span><b id="k1"></b><span class="muted" id="k1b"></span></section>
<section class="card k"><span class="muted">Avance promedio</span><b id="k2"></b><div class="trackbox"><div class="bar" id="k2b"></div></div></section>
<section class="card k"><span class="muted">Presupuesto ejecutado</span><b id="k3"></b><span class="muted" id="k3b"></span></section>
<section class="card k"><span class="muted">Riesgos altos</span><b id="k4"></b><span class="muted">vigentes</span></section>
<section class="card c4"><h2>Salud</h2><div class="donut"><svg id="donut" width="150" height="150" viewBox="0 0 150 150" role="img" aria-label="Proyectos por salud"></svg><div id="dl"></div></div></section>
<section class="card c8"><h2>Avance frente a presupuesto</h2><div class="legend"><span><i class="s1"></i>Avance</span><span><i class="s2"></i>Presupuesto ejecutado</span></div><div id="pv"></div></section>
<section class="card c6"><h2>Proyectos por fase</h2><div id="phase"></div></section>
<section class="card c6"><h2>Riesgos altos por proyecto</h2><div id="risk"></div></section>
<section class="card c12"><h2>Próximos Puntos de Control</h2><div class="line" id="line"></div><p class="muted" id="line-note"></p></section>
<details class="card c12" id="detail"><summary>Ver el detalle en tabla</summary><table><thead><tr><th>Proyecto</th><th>Salud</th><th>Fase</th><th>Avance</th><th>Presupuesto</th><th>Riesgos altos</th><th>Próximo PC</th></tr></thead><tbody id="tb"></tbody></table></details>
</main>
<script type="application/json" id="pulse-data">${jsonForHtml({ ...data, phases: [...PHASES] })}</script>
<script>${SCRIPT}</script>
</body>
</html>
`;
}
