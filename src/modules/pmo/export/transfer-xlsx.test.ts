import ExcelJS from 'exceljs';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Project } from '../model';
import { addDays } from '../schedule/dates';
import { schedule, task } from '../schedule/test-fixtures';
import { projectOf } from '../schedule-import/test-plan';
import { newTransfer } from '../transfer/template';
import { contract, punch, must, TODAY } from '../transfer/test-fixtures';
import { summarize } from '../transfer/summary';
import type { Point, PunchItem, TransferData } from '../transfer/types';
import { extras } from './ws-extras';
import { buildTransferWorkbook, type TransferExportContext } from './transfer-xlsx';
import { ROOT } from './test-fixtures';

// Libro 27 exportado (T423–T425; formato-excel-transferencia v1). Los encabezados salen del fixture escrito a
// mano desde la página, no del código que se prueba.

interface Book {
  hojas: { nombre: string; oculta: boolean }[];
  filaEncabezado: number;
  resumen: {
    encabezado: string[];
    indicadores: string[];
    anadidos: string[];
    bloqueGrupos: { titulo: string; encabezado: string[] };
    bloqueFases: { titulo: string; encabezado: string[] };
  };
  entrega: { encabezado: string[]; campos: string[]; modalidades: string[] };
  fases: string[];
  paquete: string[];
  pendientes: string[];
  contratos: string[];
  cierre: {
    indicadores: { encabezado: string[]; filas: string[] };
    firmas: { filaEncabezado: number; encabezado: string[] };
    lecciones: { filaEncabezado: number; encabezado: string[] };
  };
  listas: { encabezado: string[]; tiposDeProyecto: string[] };
  meta: { claves: string[]; type: string; schemaVersion: string };
  minimoDeFilas: { Paquete: number; Pendientes: number; 'Contratos y servicios': number };
}
const BOOK = JSON.parse(readFileSync(path.join(ROOT, 'fixtures/libro-27-encabezados.json'), 'utf8')) as Book;

const CONTEXT: TransferExportContext = {
  today: TODAY,
  author: 'ana.perez',
  now: '2027-03-01T15:00:00.000Z',
};

const project = (over: Partial<Project['general']> = {}): Project => {
  const base = projectOf();
  return { ...base, general: { ...base.general, approvedBudgetUsd: 100_000, ...over } };
};

async function load(p: Project, t: TransferData, ctx = CONTEXT): Promise<ExcelJS.Workbook> {
  const bytes = await buildTransferWorkbook(p, t, ctx);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(Buffer.from(bytes) as unknown as ExcelJS.Buffer);
  return wb;
}

const sheet = (wb: ExcelJS.Workbook, name: string): ExcelJS.Worksheet => {
  const ws = wb.getWorksheet(name);
  if (ws === undefined) throw new Error(`falta la hoja ${name}`);
  return ws;
};
const val = (cell: ExcelJS.Cell): unknown => {
  const v = cell.value;
  return v instanceof Date ? v.toISOString().slice(0, 10) : v;
};
const row = (ws: ExcelJS.Worksheet, r: number, columns: number): unknown[] =>
  Array.from({ length: columns }, (_, i) => val(ws.getCell(r, i + 1)) ?? null);

const validationKeys = (ws: ExcelJS.Worksheet): string[] => Object.keys(extras(ws).dataValidations.model);
const conditionalRefs = (ws: ExcelJS.Worksheet): string[] =>
  extras(ws).conditionalFormattings.map((g) => g.ref);
/** Última fila que cubre alguna regla de la columna dada (p. ej. `G6:G90` → 90). */
const lastRowCovered = (refs: string[], column: string): number =>
  Math.max(
    0,
    ...refs.flatMap((ref) => {
      const m = new RegExp(`^${column}\\d+(?::[A-Z]+(\\d+))?$`).exec(ref);
      return m === null ? [] : [Number(m[1] ?? /\d+/.exec(ref)?.[0])];
    }),
  );

describe('buildTransferWorkbook · hojas y encabezados (CT-24)', () => {
  it('tiene las 10 hojas del libro 27 en su orden, con _meta oculta', async () => {
    const wb = await load(project(), newTransfer());
    expect(wb.worksheets.map((w) => ({ nombre: w.name, oculta: w.state === 'hidden' }))).toEqual(BOOK.hojas);
  });

  it('los encabezados están en la fila 5 con los nombres exactos de la página', async () => {
    const wb = await load(project(), newTransfer());
    const h = BOOK.filaEncabezado;
    expect(row(sheet(wb, 'Resumen'), h, 3)).toEqual(BOOK.resumen.encabezado);
    expect(row(sheet(wb, 'Entrega'), h, 3)).toEqual(BOOK.entrega.encabezado);
    expect(row(sheet(wb, 'Fases'), h, BOOK.fases.length)).toEqual(BOOK.fases);
    expect(row(sheet(wb, 'Verificación'), h, BOOK.paquete.length)).toEqual(BOOK.paquete);
    expect(row(sheet(wb, 'Pendientes'), h, BOOK.pendientes.length)).toEqual(BOOK.pendientes);
    expect(row(sheet(wb, 'Contratos y servicios'), h, BOOK.contratos.length)).toEqual(BOOK.contratos);
    expect(row(sheet(wb, 'Listas'), h, 2)).toEqual(BOOK.listas.encabezado);
  });

  it('Cierre y firmas: encabezados en las filas 5, 15 y 24', async () => {
    const ws = sheet(await load(project(), newTransfer()), 'Cierre y firmas');
    expect(row(ws, 5, 3)).toEqual(BOOK.cierre.indicadores.encabezado);
    expect(row(ws, BOOK.cierre.firmas.filaEncabezado, 4)).toEqual(BOOK.cierre.firmas.encabezado);
    expect(row(ws, BOOK.cierre.lecciones.filaEncabezado, 4)).toEqual(BOOK.cierre.lecciones.encabezado);
    expect([6, 7, 8, 9, 10, 11, 12].map((r) => val(ws.getCell(r, 1)))).toEqual(BOOK.cierre.indicadores.filas);
  });

  it('_meta: tipo pmo-transferencia, versión 1, ID, autor y fecha', async () => {
    const meta = sheet(await load(project(), newTransfer()), '_meta');
    expect([1, 2, 3, 4, 5, 6].map((r) => row(meta, r, 2))).toEqual([
      ['clave', 'valor'],
      ['schemaVersion', BOOK.meta.schemaVersion],
      ['type', BOOK.meta.type],
      ['projectId', 'P-001'],
      ['author', 'ana.perez'],
      ['generatedAt', '2027-03-01T15:00:00.000Z'],
    ]);
    expect(BOOK.meta.claves).toEqual(['schemaVersion', 'type', 'projectId', 'author', 'generatedAt']);
  });

  it('Listas lleva los grupos de la transferencia y los 12 tipos de proyecto', async () => {
    const t = newTransfer();
    const ws = sheet(await load(project(), t), 'Listas');
    expect(t.groups.map((_, i) => val(ws.getCell(6 + i, 1)))).toEqual(t.groups.map((g) => g.name));
    expect(BOOK.listas.tiposDeProyecto.map((_, i) => val(ws.getCell(6 + i, 2)))).toEqual(
      BOOK.listas.tiposDeProyecto,
    );
  });

  it('Resumen: 21 indicadores del libro 27 y las dos filas añadidas, en valores', async () => {
    const t = newTransfer();
    const wb = await load(project(), t);
    const ws = sheet(wb, 'Resumen');
    const s = summarize(t, { today: TODAY, approvedBudgetUsd: 100_000, schedule: null });
    expect(BOOK.resumen.indicadores.map((_, i) => val(ws.getCell(6 + i, 1)))).toEqual(
      BOOK.resumen.indicadores,
    );
    expect(val(ws.getCell('B6'))).toBe(s.activePoints);
    expect(val(ws.getCell('C6'))).toBe(`de ${String(t.points.length)} en total · 0 no aplican`);
    expect(val(ws.getCell('B8'))).toBe(0);
    expect(ws.getCell('B8').numFmt).toBe('0 %');
    expect(val(ws.getCell('B26'))).toBe(s.verdictTransfer.text);
    expect(BOOK.resumen.anadidos.map((_, i) => val(ws.getCell(27 + i, 1)))).toEqual(BOOK.resumen.anadidos);
    expect(val(ws.getCell('B27'))).toBe(s.verdictFinal.text);
    expect(val(ws.getCell('B28'))).toBe(TODAY);
  });

  it('Resumen: las cifras salen de summarize (críticos, pendientes, contratos, firmas)', async () => {
    const t = newTransfer();
    const done: TransferData = {
      ...t,
      points: t.points.map((p, i) => (i < 10 ? { ...p, status: 'cumplido' as const } : p)),
      punchList: [punch({ itemId: 'P-01', severity: 'Alta' }), punch({ itemId: 'P-02', status: 'Cerrado' })],
      contracts: [
        contract({ contractId: 'C-01', end: '2027-03-20' }),
        contract({ contractId: 'C-02', end: '2027-01-01' }),
      ],
    };
    const ws = sheet(await load(project(), done), 'Resumen');
    const s = summarize(done, { today: TODAY, approvedBudgetUsd: 100_000, schedule: null });
    const at = (name: string): unknown => {
      const r = 6 + BOOK.resumen.indicadores.indexOf(name);
      return val(ws.getCell(r, 2));
    };
    expect(at('Puntos cumplidos')).toBe(s.donePoints);
    expect(at('Pendientes abiertos (punch list)')).toBe(1);
    expect(at('Pendientes abiertos de severidad Alta')).toBe(1);
    expect(at('Pendientes cerrados')).toBe(1);
    expect(at('Por vencer en los próximos 90 días')).toBe(1);
    expect(at('Vencidos')).toBe(1);
    expect(at('Firmas recogidas')).toBe(0);
  });

  it('Resumen: avance por grupo (barra de 20 caracteres) y por fase', async () => {
    const t = newTransfer();
    const ws = sheet(await load(project(), t), 'Resumen');
    let titleRow = 0;
    ws.eachRow((r, n) => {
      if (val(r.getCell(1)) === BOOK.resumen.bloqueGrupos.titulo) titleRow = n;
    });
    expect(titleRow).toBeGreaterThan(28);
    expect(row(ws, titleRow + 1, 4)).toEqual(BOOK.resumen.bloqueGrupos.encabezado);
    const first = row(ws, titleRow + 2, 4);
    expect(first[0]).toBe(must(t.groups[0]).name);
    expect(String(first[2])).toHaveLength(20);
    expect(first[2]).toBe('░'.repeat(20));
    let phasesRow = 0;
    ws.eachRow((r, n) => {
      if (val(r.getCell(1)) === BOOK.resumen.bloqueFases.titulo) phasesRow = n;
    });
    expect(phasesRow).toBeGreaterThan(titleRow + t.groups.length);
    expect(row(ws, phasesRow + 1, 5)).toEqual(BOOK.resumen.bloqueFases.encabezado);
  });
});

describe('buildTransferWorkbook · valores y formatos', () => {
  it('Entrega: 14 campos del libro 27; Proyecto es «ID · nombre»; modalidad con el texto del libro', async () => {
    const t = newTransfer();
    const withDelivery: TransferData = {
      ...t,
      delivery: { ...t.delivery, modality: 'Definitiva', system: 'Sistema X', goLive: '2027-04-01' },
    };
    const p = project();
    const ws = sheet(await load(p, withDelivery), 'Entrega');
    expect(BOOK.entrega.campos.map((_, i) => val(ws.getCell(6 + i, 1)))).toEqual(BOOK.entrega.campos);
    expect(val(ws.getCell('B6'))).toBe(`P-001 · ${p.general.name}`);
    expect(val(ws.getCell('B7'))).toBe('Sistema X');
    expect(val(ws.getCell('B10'))).toBe('Definitiva (one-shot)');
    expect(val(ws.getCell('B11'))).toBe('2027-04-01');
    expect(ws.getCell('B11').numFmt).toBe('dd/mm/yyyy');
    expect(val(ws.getCell('B12'))).toBe(p.general.projectManager);
  });

  it('Paquete: estado ☐ ☑ N/A, crítico Sí/No y nombres de grupo y de fase', async () => {
    const t = newTransfer();
    const phase = { ...must(t.phases[0]), phaseId: 'F-01', name: 'Fase uno' };
    const edited: TransferData = {
      ...t,
      phases: [phase],
      points: t.points.map((p, i): Point => {
        if (i === 0) return { ...p, status: 'cumplido', date: '2027-02-10', phaseId: 'F-01' };
        if (i === 1) return { ...p, status: 'na' };
        return p;
      }),
    };
    const ws = sheet(await load(project(), edited), 'Verificación');
    const [id, group, text, critical, , phaseName, status, date] = row(ws, 6, 11);
    expect([id, group, text]).toEqual([
      edited.points[0]?.pointId,
      must(edited.groups.find((g) => g.groupId === edited.points[0]?.groupId)).name,
      edited.points[0]?.text,
    ]);
    expect(critical).toBe(edited.points[0]?.critical === true ? 'Sí' : 'No');
    expect([phaseName, status, date]).toEqual(['Fase uno', '☑', '2027-02-10']);
    expect(val(ws.getCell('G7'))).toBe('N/A');
    expect(val(ws.getCell('G8'))).toBe('☐');
  });

  it('Cierre y firmas: 98 ⇒ celda 0,98 con formato «0 %»', async () => {
    const t = newTransfer();
    const ws = sheet(
      await load(project(), { ...t, indicators: { ...t.indicators, availabilityPct: 98 } }),
      'Cierre y firmas',
    );
    expect(val(ws.getCell('B6'))).toBe(0.98);
    expect(ws.getCell('B6').numFmt).toBe('0 %');
  });

  it('CT-10: presupuesto 100 000 y costo 105 000 ⇒ +5,0 %; con presupuesto 0 o vacío, celda vacía', async () => {
    const t = newTransfer();
    const withCost: TransferData = { ...t, indicators: { ...t.indicators, actualCost: 105_000 } };
    const ok = sheet(await load(project(), withCost), 'Cierre y firmas');
    expect(val(ok.getCell('B10'))).toBe(100_000);
    expect(val(ok.getCell('B11'))).toBe(105_000);
    expect(val(ok.getCell('B12'))).toBe(0.05);
    expect(ok.getCell('B12').numFmt).toBe('+0.0 %;-0.0 %;0.0 %');

    for (const budget of [0, null]) {
      const ws = sheet(await load(project({ approvedBudgetUsd: budget }), withCost), 'Cierre y firmas');
      expect(val(ws.getCell('B12'))).toBeNull();
    }
  });

  it('CT-17: con línea base el cumplimiento del cronograma es el calculado; sin ella, el capturado', async () => {
    const t = newTransfer();
    const manual: TransferData = { ...t, indicators: { ...t.indicators, scheduleCompliancePct: 77 } };
    const ws = sheet(await load(project(), manual), 'Cierre y firmas');
    expect(val(ws.getCell('B8'))).toBe(0.77);
    expect(ws.getCell('B8').numFmt).toBe('0 %');

    const start = '2027-01-01';
    const end = addDays(start, 200);
    const withBaseline = projectOf(
      schedule([
        task({ id: '1', baselineStart: start, baselineEnd: addDays(start, 100), plannedEnd: start }),
        task({
          id: '2',
          baselineStart: addDays(start, 100),
          baselineEnd: end,
          plannedEnd: addDays(end, 20),
        }),
      ]),
      { general: project().general },
    );
    const wb = await load(withBaseline, manual);
    const calc = sheet(wb, 'Cierre y firmas');
    expect(val(calc.getCell('B8'))).toBe(0.91);
    expect(String(val(calc.getCell('C8')))).toContain('cronograma');
    expect(String(val(ws.getCell('C8')))).toMatch(/capturado/i);
  });

  it('un texto que empieza con =, +, - o @ sale como texto', async () => {
    const t = newTransfer();
    const hostile: TransferData = {
      ...t,
      delivery: { ...t.delivery, system: '=HYPERLINK("http://x")' },
      punchList: [
        punch({ itemId: 'P-01', description: '+cmd|calc' } as Partial<PunchItem> & { itemId: string }),
      ],
      contracts: [contract({ contractId: 'C-01', item: '@SUM(A1)', vendor: '-2+3' })],
    };
    const wb = await load(project(), hostile);
    for (const [name, address, text] of [
      ['Entrega', 'B7', '=HYPERLINK("http://x")'],
      ['Pendientes', 'B6', '+cmd|calc'],
      ['Contratos y servicios', 'D6', '@SUM(A1)'],
      ['Contratos y servicios', 'C6', '-2+3'],
    ] as const) {
      const cell = sheet(wb, name).getCell(address);
      expect(cell.type).toBe(ExcelJS.ValueType.String);
      expect(cell.value).toBe(text);
    }
  });

  it('ninguna celda del libro lleva fórmula', async () => {
    const t = newTransfer();
    const wb = await load(project(), {
      ...t,
      punchList: [punch({ itemId: 'P-01' })],
      contracts: [contract({ contractId: 'C-01' })],
    });
    for (const ws of wb.worksheets)
      ws.eachRow((r) =>
        r.eachCell((c) => {
          expect(c.type).not.toBe(ExcelJS.ValueType.Formula);
        }),
      );
  });

  it('Pendientes y Contratos: columnas y valores por fila', async () => {
    const t = newTransfer();
    const edited: TransferData = {
      ...t,
      punchList: [
        punch({ itemId: 'P-01', severity: 'Alta', status: 'En proceso', commitDate: '2027-04-01' }),
      ],
      contracts: [
        contract({
          contractId: 'C-01',
          type: 'Servicio con monitoreo',
          serviceClass: 'Principal',
          deliveryDate: '2027-02-01',
          monitored: 'No',
          end: '2027-12-31',
        }),
      ],
    };
    const wb = await load(project(), edited);
    expect(row(sheet(wb, 'Pendientes'), 6, 10)).toEqual([
      'P-01',
      'Pendiente P-01',
      'Alta',
      null,
      null,
      '2027-04-01',
      null,
      'En proceso',
      null,
      null,
    ]);
    const c = row(sheet(wb, 'Contratos y servicios'), 6, 14);
    expect(c[0]).toBe('C-01');
    expect(c[1]).toBe('Servicio con monitoreo');
    expect(c[5]).toBe('2027-12-31');
    expect(c[8]).toBe('Principal');
    expect(c[10]).toBe('2027-02-01');
    expect(c[11]).toBe('No');
  });

  it('Cierre y firmas: las 6 firmas y las lecciones', async () => {
    const t = newTransfer();
    const edited: TransferData = {
      ...t,
      signatures: t.signatures.map((s, i) =>
        i === 0 ? { ...s, name: 'Ana', date: '2027-03-01', signed: true } : s,
      ) as TransferData['signatures'],
      lessons: [{ topic: 'Paso 1', lesson: 'Documentar antes', owner: 'Luis', date: '2027-03-02' }],
    };
    const ws = sheet(await load(project(), edited), 'Cierre y firmas');
    expect(row(ws, 16, 4)).toEqual([must(t.signatures[0]).role, 'Ana', '2027-03-01', '☑']);
    expect(row(ws, 21, 4)[3]).toBe('☐');
    expect(row(ws, 25, 4)).toEqual(['Paso 1', 'Documentar antes', 'Luis', '2027-03-02']);
  });
});

describe('buildTransferWorkbook · reglas, validaciones y estilo', () => {
  it('cubre al menos las filas del libro 27 en validaciones y formato condicional', async () => {
    const wb = await load(project(), newTransfer());
    const paquete = sheet(wb, 'Verificación');
    expect(lastRowCovered(validationKeys(paquete), 'G')).toBeGreaterThanOrEqual(
      5 + BOOK.minimoDeFilas.Paquete,
    );
    expect(lastRowCovered(conditionalRefs(paquete), 'A')).toBeGreaterThanOrEqual(
      5 + BOOK.minimoDeFilas.Paquete,
    );
    const pend = sheet(wb, 'Pendientes');
    expect(lastRowCovered(validationKeys(pend), 'C')).toBeGreaterThanOrEqual(
      5 + BOOK.minimoDeFilas.Pendientes,
    );
    const con = sheet(wb, 'Contratos y servicios');
    expect(lastRowCovered(validationKeys(con), 'L')).toBeGreaterThanOrEqual(
      5 + BOOK.minimoDeFilas['Contratos y servicios'],
    );
  });

  it('estilo: título Cambria, encabezado naranja, hojas de captura y congelado', async () => {
    const wb = await load(project(), newTransfer());
    const ws = sheet(wb, 'Verificación');
    expect(ws.getCell('A1').font).toMatchObject({ name: 'Cambria', size: 16, bold: true });
    expect(ws.getCell('A5').fill).toMatchObject({ fgColor: { argb: 'FFEF6600' } });
    expect(ws.getCell('G6').fill).toMatchObject({ fgColor: { argb: 'FFFFF6D9' } });
    expect(ws.views[0]).toMatchObject({ state: 'frozen', ySplit: 5 });
    expect(sheet(wb, 'Resumen').getCell('B6').fill).toMatchObject({ fgColor: { argb: 'FFD5EDB0' } });
  });
});

describe('buildTransferWorkbook · 80 puntos', () => {
  it('80 puntos, 60 pendientes y 60 contratos: abre con exceljs y las reglas cubren la última fila', async () => {
    const t = newTransfer();
    const extraPoints: Point[] = Array.from({ length: 80 - t.points.length }, (_, i) => ({
      ...must(t.points[0]),
      pointId: `T-${String(100 + i)}`,
      text: `Punto extra ${String(i)}`,
    }));
    const big: TransferData = {
      ...t,
      points: [...t.points, ...extraPoints],
      punchList: Array.from({ length: 60 }, (_, i) =>
        punch({ itemId: `P-${String(i + 1).padStart(2, '0')}` }),
      ),
      contracts: Array.from({ length: 60 }, (_, i) =>
        contract({ contractId: `C-${String(i + 1).padStart(2, '0')}` }),
      ),
    };
    const started = performance.now();
    const wb = await load(project(), big);
    const elapsed = performance.now() - started;
    expect(elapsed).toBeLessThanOrEqual(1500);

    const paquete = sheet(wb, 'Verificación');
    expect(val(paquete.getCell(5 + 80, 1))).toBe('T-' + String(100 + 80 - t.points.length - 1));
    expect(lastRowCovered(validationKeys(paquete), 'G')).toBeGreaterThanOrEqual(5 + 80);
    expect(lastRowCovered(conditionalRefs(paquete), 'A')).toBeGreaterThanOrEqual(5 + 80);

    const pend = sheet(wb, 'Pendientes');
    expect(val(pend.getCell(5 + 60, 1))).toBe('P-60');
    expect(lastRowCovered(validationKeys(pend), 'C')).toBeGreaterThanOrEqual(5 + 60);
    expect(lastRowCovered(conditionalRefs(pend), 'A')).toBeGreaterThanOrEqual(5 + 60);

    const con = sheet(wb, 'Contratos y servicios');
    expect(val(con.getCell(5 + 60, 1))).toBe('C-60');
    expect(lastRowCovered(validationKeys(con), 'L')).toBeGreaterThanOrEqual(5 + 60);
    expect(lastRowCovered(conditionalRefs(con), 'L')).toBeGreaterThanOrEqual(5 + 60);
  });
});
