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

interface PrintRules {
  hidden: string[];
  shown: string[];
}

/** Los selectores que las reglas `@media print` esconden, y los que vuelven a mostrar. */
function printRules(): PrintRules {
  const rules: PrintRules = { hidden: [], shown: [] };
  const walk = (list: CSSRuleList, print: boolean) => {
    for (const rule of Array.from(list)) {
      if (rule instanceof CSSMediaRule) walk(rule.cssRules, print || rule.media.mediaText.includes('print'));
      else if (print && rule instanceof CSSStyleRule && rule.style.display !== '') {
        (rule.style.display === 'none' ? rules.hidden : rules.shown).push(rule.selectorText);
      }
    }
  };
  for (const sheet of Array.from(document.styleSheets)) walk(sheet.cssRules, false);
  return rules;
}

const matches = (el: Element, selectors: string[]): boolean =>
  selectors.some((s) => {
    try {
      return el.matches(s);
    } catch {
      return false;
    }
  });

function makePrinted(): (el: Element) => boolean {
  const rules = printRules();
  return (el) => {
    if (el.closest('[data-html-only]') !== null) return true;
    if (el.matches(SKIP) || matches(el, rules.hidden)) return false;
    if (matches(el, rules.shown)) return true;
    return getComputedStyle(el).display !== 'none';
  };
}

const tidy = (text: string): string =>
  text
    .replace(/\s+/g, ' ')
    .replace(/ ([,.;:%)])/g, '$1')
    .trim();

export function collectReport(root: Element, title: string): ReportContent {
  const printed = makePrinted();
  const textOf = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? '';
    if (!(node instanceof Element) || !printed(node)) return '';
    const inner = Array.from(node.childNodes, textOf).join('');
    return ` ${inner} `;
  };
  const read = (el: Element): string => tidy(textOf(el));

  const content: ReportContent = { title, meta: [], figures: [], blocks: [] };
  const push = (block: ReportBlock) => content.blocks.push(block);

  const tableOf = (table: HTMLTableElement) => {
    const cells = (row: HTMLTableRowElement) => Array.from(row.cells).filter(printed).map(read);
    const head = table.tHead?.rows[table.tHead.rows.length - 1];
    const rows = Array.from(table.tBodies)
      .filter(printed)
      .flatMap((body) => Array.from(body.rows))
      .filter(printed)
      .map(cells);
    push({ kind: 'table', headers: head === undefined ? [] : cells(head), rows });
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
    if (el.matches('.kpi')) {
      const part = (selector: string) => {
        const found = el.querySelector(selector);
        return found === null ? '' : read(found);
      };
      content.figures.push([part('.kl'), part('.kv'), part('.ks')]);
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
