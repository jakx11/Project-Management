// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { collectReport } from './report-content';

const tableIn = (html: string) => {
  document.body.innerHTML = `<main>${html}</main>`;
  const block = collectReport(document.querySelector('main') as Element, 'Prueba').blocks[0];
  if (block?.kind !== 'table') throw new Error('sin tabla');
  return block;
};

afterEach(() => {
  document.body.innerHTML = '';
});

describe('collectReport: lo que las listas del reporte HTML necesitan', () => {
  it('cada celda con renglón secundario trae aparte su valor principal', () => {
    const table = tableIn(
      '<table><thead><tr><th>Salud</th><th>Presup.</th></tr></thead><tbody><tr>' +
        '<td><b>Crítico</b><span class="sub1">Señal: Calidad</span></td><td>40 %<small>USD 0,17 M</small></td>' +
        '</tr></tbody></table>',
    );
    expect(table.rows).toEqual([['Crítico Señal: Calidad', '40% USD 0,17 M']]);
    expect(table.keys).toEqual([['Crítico', '40%']]);
  });

  it('sin renglones secundarios no manda valores aparte; si solo hay secundario, vale el texto entero', () => {
    expect(tableIn('<table><tbody><tr><td>Uno</td></tr></tbody></table>').keys).toBeUndefined();
    expect(
      tableIn('<table><tbody><tr><td><span class="sub1">Ilegible</span></td></tr></tbody></table>').keys,
    ).toBeUndefined();
  });

  it('el encabezado de paso pasa a ser la columna «Paso», no una fila', () => {
    const table = tableIn(
      '<table><thead><tr><th>ID</th><th>Actividad</th></tr></thead>' +
        '<tbody><tr class="cr-print-step"><th colspan="2">Paso 1 · Inicio — 1 tarea · 0 %</th></tr>' +
        '<tr><td>1</td><td>Reunión</td></tr></tbody>' +
        '<tbody><tr class="cr-print-step"><th colspan="2">Paso 2 · Diseño — 1 tarea · 0 %</th></tr>' +
        '<tr><td>2</td><td>Planos</td></tr></tbody></table>',
    );
    expect(table.headers).toEqual(['ID', 'Actividad', 'Paso']);
    expect(table.rows).toEqual([
      ['1', 'Reunión', 'Paso 1 · Inicio — 1 tarea · 0%'],
      ['2', 'Planos', 'Paso 2 · Diseño — 1 tarea · 0%'],
    ]);
    expect(table.keys?.map((row) => row[2])).toEqual(['Paso 1 · Inicio', 'Paso 2 · Diseño']);
  });

  it('un paso sin actividades conserva su fila', () => {
    const table = tableIn(
      '<table><thead><tr><th>ID</th><th>Actividad</th></tr></thead>' +
        '<tbody><tr class="cr-print-step"><th colspan="2">Paso 1 · Inicio — 0 tareas · 0 %</th></tr></tbody>' +
        '<tbody><tr class="cr-print-step"><th colspan="2">Paso 2 · Diseño — 1 tarea · 0 %</th></tr>' +
        '<tr><td>2</td><td>Planos</td></tr></tbody></table>',
    );
    expect(table.rows).toEqual([
      ['', '', 'Paso 1 · Inicio — 0 tareas · 0%'],
      ['2', 'Planos', 'Paso 2 · Diseño — 1 tarea · 0%'],
    ]);
  });
});
