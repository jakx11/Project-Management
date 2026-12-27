import type { ReportBlock, ReportContent } from '../../shared/report';

// Recoge de la ventana lo mismo que saldría en el papel (spec cambios-2-4, D-3), como datos de texto: se salta lo que
// la hoja `@media print` esconde y toma encabezado, indicadores, tablas y textos en su orden.
// `data-no-html` marca los dibujos que no pasan; `data-html-only`, las tablas que los sustituyen.

const SKIP =
  'script, style, svg, input, select, textarea, img, canvas, .noprint, [data-no-html], [role="dialog"]';
const INLINE = new Set([
  'SPAN',
  'B',
  'STRONG',
  'EM',
  'I',
  'SMALL',
  'A',
  'BUTTON',
  'ABBR',
  'SUP',
  'SUB',
  'CODE',
  'BR',
]);

/**
 * Aplica las reglas `@media print` a la ventana mientras dura `run`, para que sea la cascada del navegador la que diga
 * qué sale en el papel (una regla que vuelve a mostrar gana a la que esconde). Es síncrono: no llega a pintarse.
 */
function asPrinted<T>(run: () => T): T {
  const changed: [MediaList, string][] = [];
  const walk = (list: CSSRuleList) => {
    for (const rule of Array.from(list)) {
      if (!(rule instanceof CSSMediaRule)) continue;
      if (rule.media.mediaText.includes('print')) {
        changed.push([rule.media, rule.media.mediaText]);
        rule.media.mediaText = 'all';
      }
      walk(rule.cssRules);
    }
  };
  try {
    for (const sheet of Array.from(document.styleSheets)) walk(sheet.cssRules);
    return run();
  } finally {
    for (const [media, text] of changed) media.mediaText = text;
  }
}

function printed(el: Element): boolean {
  if (el.closest('[data-html-only]') !== null) return true;
  if (el.matches(SKIP)) return false;
  return getComputedStyle(el).display !== 'none';
}

/** El renglón secundario de una celda («Señal: …», «USD …»): se ve, pero no es por lo que se filtra. */
const SECONDARY = '.sub1, small';

const tidy = (text: string): string =>
  text
    .replace(/\s+/g, ' ')
    .replace(/ ([,.;:%)])/g, '$1')
    .trim();

export function collectReport(root: Element, title: string): ReportContent {
  return asPrinted(() => collect(root, title));
}

function collect(root: Element, title: string): ReportContent {
  const textOf = (node: Node, skip?: string): string => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? '';
    if (!(node instanceof Element) || !printed(node) || (skip !== undefined && node.matches(skip))) return '';
    const inner = Array.from(node.childNodes, (child) => textOf(child, skip)).join('');
    return ` ${inner} `;
  };
  const read = (el: Element): string => tidy(textOf(el));

  const content: ReportContent = { title, meta: [], figures: [], blocks: [] };
  const push = (block: ReportBlock) => content.blocks.push(block);

  const tableOf = (table: HTMLTableElement) => {
    const cells = (row: HTMLTableRowElement) => Array.from(row.cells).filter(printed);
    const main = (cell: Element) => tidy(textOf(cell, SECONDARY)) || read(cell);
    const head = table.tHead?.rows[table.tHead.rows.length - 1];
    const headers = head === undefined ? [] : cells(head).map(read);
    const rows: string[][] = [];
    const keys: string[][] = [];
    // El título de un grupo (los pasos de una planta) no es una fila: acompaña a las suyas en su propia columna.
    // La celda lleva el título entero (nombre, actividades y avance) y la lista filtra por el nombre.
    let group: { title: string; name: string; rows: number } | null = null;
    const closeGroup = () => {
      if (group === null || group.rows > 0) return;
      const blank = headers.map(() => '');
      rows.push([...blank, group.title]);
      keys.push([...blank, group.name]);
    };
    Array.from(table.tBodies)
      .filter(printed)
      .flatMap((body) => Array.from(body.rows))
      .filter(printed)
      .forEach((row) => {
        if (row.classList.contains('cr-print-step')) {
          closeGroup();
          const title = read(row);
          group = { title, name: title.slice(0, title.lastIndexOf(' — ')) || title, rows: 0 };
          return;
        }
        if (group !== null) group.rows += 1;
        rows.push([...cells(row).map(read), ...(group === null ? [] : [group.title])]);
        keys.push([...cells(row).map(main), ...(group === null ? [] : [group.name])]);
      });
    closeGroup();
    const same = keys.every((row, i) => row.every((key, j) => key === rows[i]?.[j]));
    push({
      kind: 'table',
      headers: group === null ? headers : [...headers, 'Paso'],
      rows,
      ...(same ? {} : { keys }),
    });
  };

  const figureOf = (el: Element): [string, string, string] => {
    const part = (selector: string) => {
      const found = el.querySelector(selector);
      return found === null ? '' : read(found);
    };
    return [part('.kl'), part('.kv'), part('.ks')];
  };

  const metaOf = (list: Element) => {
    const terms = Array.from(list.querySelectorAll(':scope > dt'), read);
    const values = Array.from(list.querySelectorAll(':scope > dd'), read);
    terms.forEach((term, i) => content.meta.push([term, values[i] ?? '']));
  };

  const walk = (el: Element) => {
    if (!printed(el)) return;
    if (el.matches('.print-head, .cr-print-head')) {
      // El título del archivo ya lo da quien pide el reporte; del encabezado salen los datos.
      el.querySelectorAll('dl').forEach(metaOf);
      el.querySelectorAll('.meta > span').forEach((span) => {
        const [term = '', ...value] = read(span).split(':');
        content.meta.push([tidy(term), tidy(value.join(':'))]);
      });
      return;
    }
    if (el instanceof HTMLTableElement) return tableOf(el);
    // Las cifras de una hoja de planta se quedan con su planta, en tabla; las de la pantalla van arriba.
    if (el.matches('.plt-sheet .kpis')) {
      const rows = Array.from(el.querySelectorAll('.kpi'), figureOf);
      push({ kind: 'table', headers: ['Indicador', 'Valor', 'Detalle'], rows });
      return;
    }
    if (el.matches('.kpi')) {
      content.figures.push(figureOf(el));
      return;
    }
    if (/^H[1-6]$/.test(el.tagName)) {
      const text = read(el);
      if (text !== '') push({ kind: 'heading', text });
      return;
    }
    const children = Array.from(el.children);
    const leaf =
      el.tagName === 'LI' || el.tagName === 'P' || children.every((child) => INLINE.has(child.tagName));
    if (leaf && el.querySelector('table, ul, ol, h2, h3, h4') === null) {
      const text = read(el);
      if (text !== '') push({ kind: 'text', text });
      return;
    }
    for (const node of Array.from(el.childNodes)) {
      if (node instanceof Element) walk(node);
      else if (node.nodeType === Node.TEXT_NODE && tidy(node.textContent ?? '') !== '')
        push({ kind: 'text', text: tidy(node.textContent ?? '') });
    }
  };

  walk(root);
  return content;
}
