// @vitest-environment jsdom
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { buildHtmlReport, escapeHtml } from './html-report';
import type { ReportContent } from '../shared/report';

const EVIL = '<script>alert(1)</script>';
const IMG = '"><img src=x onerror=alert(1)>';

const content = (over: Partial<ReportContent> = {}): ReportContent => ({
  title: 'Tablero · Portafolio',
  meta: [['Fecha de corte', '1 mar 2027']],
  figures: [['Proyectos', '3', 'todos']],
  blocks: [
    { kind: 'heading', text: 'Proyectos' },
    {
      kind: 'table',
      headers: ['ID', 'Nombre'],
      rows: [
        ['P-001', 'Uno'],
        ['P-002', 'Dos'],
      ],
    },
  ],
  ...over,
});

const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html');

describe('CR-13: el HTML no ejecuta nada capturado', () => {
  it('escapa los cinco caracteres con significado', () => {
    expect(escapeHtml(`<a href="x">&'`)).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&#39;');
  });

  it.each([EVIL, IMG])('el texto «%s» se ve como texto en cada lugar del reporte', (evil) => {
    const html = buildHtmlReport(
      content({
        title: evil,
        meta: [[evil, evil]],
        figures: [[evil, evil, evil]],
        blocks: [
          { kind: 'heading', text: evil },
          { kind: 'text', text: evil },
          { kind: 'table', headers: [evil], rows: [[evil]] },
          // Con valor principal aparte, que viaja en el atributo `data-v`.
          { kind: 'table', headers: ['x'], rows: [['entero']], keys: [[evil]] },
        ],
      }),
    );
    const doc = parse(html);
    expect(doc.querySelectorAll('script')).toHaveLength(1);
    expect(doc.querySelectorAll('img')).toHaveLength(0);
    expect(doc.querySelector('td')?.textContent).toBe(evil);
    expect(doc.querySelector('h1')?.textContent).toBe(evil);
  });
});

describe('CR-12: un solo archivo, sin red', () => {
  const html = buildHtmlReport(content());

  it('no referencia nada de fuera', () => {
    expect(html).not.toMatch(/https?:|\bsrc=|<link|@import|url\(/);
  });

  it('su política solo admite el estilo y el guion que lleva dentro', () => {
    const doc = parse(html);
    const csp =
      doc.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute('content') ?? '';
    expect(csp).toContain("default-src 'none'");
    for (const tag of ['style', 'script']) {
      const text = doc.querySelector(tag)?.textContent ?? '';
      expect(csp).toContain(createHash('sha256').update(text).digest('base64'));
    }
  });

  it('lleva encabezado, indicadores, filas y un filtro por columna', () => {
    const doc = parse(html);
    expect(doc.querySelector('dd')?.textContent).toBe('1 mar 2027');
    expect(doc.querySelector('.figures b')?.textContent).toBe('3');
    expect(doc.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(doc.querySelectorAll('th select')).toHaveLength(2);
  });

  it('el guion busca, filtra por columna y ordena', () => {
    const doc = parse(html);
    document.body.innerHTML = doc.body.innerHTML;
    // El guion es fijo y propio: se ejecuta aquí sobre el documento de la prueba.
    new Function(doc.querySelector('script')?.textContent ?? '')();
    const visible = () =>
      [...document.querySelectorAll<HTMLTableRowElement>('tbody tr')]
        .filter((r) => !r.hidden)
        .map((r) => r.cells[0]?.textContent);
    const type = (input: HTMLInputElement, value: string) => {
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    type(document.querySelector('.search input') as HTMLInputElement, 'DOS');
    expect(visible()).toEqual(['P-002']);
    type(document.querySelector('.search input') as HTMLInputElement, '');
    const pick = (value: string) => {
      const list = document.querySelectorAll<HTMLSelectElement>('th select')[1] as HTMLSelectElement;
      list.value = value;
      list.dispatchEvent(new Event('input', { bubbles: true }));
    };
    pick('=Uno');
    expect(visible()).toEqual(['P-001']);
    pick('');
    const sort = document.querySelector('th button') as HTMLButtonElement;
    sort.click();
    sort.click();
    expect(visible()).toEqual(['P-002', 'P-001']);
    expect(document.querySelector('th')?.getAttribute('aria-sort')).toBe('descending');
  });
});

describe('filtros por columna en lista desplegable', () => {
  const rows = [
    ['Alta', 'x'],
    ['Media', ''],
    ['Alta', 'x y'],
    ['', 'x'],
  ];
  const doc = () =>
    parse(buildHtmlReport(content({ blocks: [{ kind: 'table', headers: ['Nivel', 'Nota'], rows }] })));
  const options = (i: number) =>
    [...(doc().querySelectorAll('th select')[i] as HTMLSelectElement).options].map((o) => [o.value, o.text]);

  it('ofrece cada valor una vez, ordenado, con «Todos» y «(vacío)»', () => {
    expect(options(0)).toEqual([
      ['', 'Todos'],
      ['=', '(vacío)'],
      ['=Alta', 'Alta'],
      ['=Media', 'Media'],
    ]);
  });

  it('elegir un valor muestra solo las filas iguales, no las que lo contienen', () => {
    const d = doc();
    document.body.innerHTML = d.body.innerHTML;
    new Function(d.querySelector('script')?.textContent ?? '')();
    const list = document.querySelectorAll<HTMLSelectElement>('th select')[1] as HTMLSelectElement;
    const shown = (value: string) => {
      list.value = value;
      list.dispatchEvent(new Event('input', { bubbles: true }));
      return [...document.querySelectorAll<HTMLTableRowElement>('tbody tr')].filter((r) => !r.hidden).length;
    };
    expect(shown('=x')).toBe(2);
    expect(shown('=')).toBe(1);
    expect(shown('')).toBe(4);
  });
});

describe('valor principal de una celda', () => {
  const block = {
    kind: 'table' as const,
    headers: ['Salud'],
    rows: [['Crítico Señal: Calidad'], ['Crítico Señal: Riesgos'], ['Saludable']],
    keys: [['Crítico'], ['Crítico'], ['Saludable']],
  };

  it('la lista ofrece el valor principal y al elegirlo salen todas sus filas, con su texto entero', () => {
    const doc = parse(buildHtmlReport(content({ blocks: [block] })));
    document.body.innerHTML = doc.body.innerHTML;
    new Function(doc.querySelector('script')?.textContent ?? '')();
    const list = document.querySelector('th select') as HTMLSelectElement;
    expect([...list.options].map((o) => o.text)).toEqual(['Todos', 'Crítico', 'Saludable']);
    list.value = '=Crítico';
    list.dispatchEvent(new Event('input', { bubbles: true }));
    const shown = [...document.querySelectorAll<HTMLTableRowElement>('tbody tr')].filter((r) => !r.hidden);
    expect(shown.map((r) => r.textContent)).toEqual(['Crítico Señal: Calidad', 'Crítico Señal: Riesgos']);
  });
});
