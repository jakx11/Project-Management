import ExcelJS from 'exceljs';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ANNEX_A_PARAMS } from '../domain/types';
import type { Project } from '../model';
import { schedule, task, keyDate } from '../schedule/test-fixtures';
import type { ScheduleData } from '../schedule/types';
import { readScheduleBook } from '../schedule-import/read-book';
import { projectOf } from '../schedule-import/test-plan';
import { exportScheduleToXlsx, type ScheduleExportContext } from './schedule-xlsx';
import { ROOT } from './test-fixtures';

// Exportador del libro del cronograma (T349; formato-excel-cronograma v1, casos de prueba §7 1, 2, 4 y 6).

const FIXTURE = path.join(ROOT, 'fixtures/excel-cronograma-v1/P-001-cronograma.xlsx');

const CONTEXT: ScheduleExportContext = {
  currentParams: ANNEX_A_PARAMS,
  paramsSource: 'equipo',
  author: 'ana.perez',
  generatedAt: '2027-03-02T09:30:00.000Z',
  today: '2027-03-02',
};

/** §7 caso 1: 3 tareas (hito con criterio, una sin fechas, una con fin real y % vacío), 2 fechas clave, base y corte. */
function sample(over: Partial<ScheduleData> = {}): Project {
  return projectOf(
    schedule(
      [
        task({
          id: 'H-1',
          phase: 2,
          activity: 'Firma del contrato',
          owner: 'Legal',
          front: 'Contratos',
          isMilestone: true,
          dependsOn: 'T-3',
          durationDays: 0,
          plannedStart: '2027-03-10',
          plannedEnd: '2027-03-10',
          baselineStart: '2027-03-01',
          baselineEnd: '2027-03-05',
          progressPct: 30,
          notes: 'Con el área legal',
          acceptanceCriteria: 'Contrato firmado por ambas partes',
        }),
        task({ id: 'T-2', phase: 1, activity: '=SUMA(A1:A2) pendiente' }),
        task({
          id: 'T-3',
          phase: 1,
          activity: 'Levantamiento',
          durationDays: 5,
          plannedStart: '2027-02-01',
          plannedEnd: '2027-02-05',
          actualStart: '2027-02-01',
          actualEnd: '2027-02-06',
          progressPct: null,
        }),
      ],
      {
        cutoffDate: '2027-03-01',
        baseline: { version: 'v1', date: '2027-02-01' },
        keyDates: [
          keyDate({ name: 'Arranque', plannedDate: '2027-03-12', linkedTaskId: 'H-1' }),
          keyDate({
            name: '@Cierre',
            plannedDate: '2027-04-01',
            actualDate: '2027-03-30',
            linkedTaskId: 'T-3',
          }),
        ],
        ...over,
      },
    ),
  );
}

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(os.tmpdir(), 'pulse-sched-xlsx-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

async function exportAndLoad(project: Project, context = CONTEXT): Promise<ExcelJS.Workbook> {
  const dest = path.join(dir, 'P-001-cronograma.xlsx');
  const result = await exportScheduleToXlsx(project, context, dest);
  expect(result).toEqual({ ok: true, value: dest });
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(dest);
  return wb;
}

const val = (cell: ExcelJS.Cell): unknown => {
  const v = cell.value;
  return v instanceof Date ? v.toISOString().slice(0, 10) : v;
};
const row = (ws: ExcelJS.Worksheet, r: number, columns: number): unknown[] =>
  Array.from({ length: columns }, (_, i) => val(ws.getCell(r, i + 1)) ?? null);
const sheet = (wb: ExcelJS.Workbook, name: string): ExcelJS.Worksheet => {
  const ws = wb.getWorksheet(name);
  if (ws === undefined) throw new Error(`falta la hoja ${name}`);
  return ws;
};

describe('exportScheduleToXlsx (CR-30, formato-excel-cronograma v1)', () => {
  it('caso 1: las hojas y su orden son las de la página, con _meta oculta', async () => {
    const wb = await exportAndLoad(sample());
    expect(wb.worksheets.map((w) => [w.name, w.state])).toEqual([
      ['Proyecto', 'visible'],
      ['Cronograma', 'visible'],
      ['Fechas clave', 'visible'],
      ['Resumen', 'visible'],
      ['Listas', 'visible'],
      ['_meta', 'hidden'],
    ]);
  });

  it('caso 1: _meta lleva el tipo pmo-cronograma, la versión 1, el ID, el autor y la fecha', async () => {
    const meta = sheet(await exportAndLoad(sample()), '_meta');
    expect([1, 2, 3, 4, 5, 6].map((r) => row(meta, r, 2))).toEqual([
      ['clave', 'valor'],
      ['schemaVersion', '1'],
      ['type', 'pmo-cronograma'],
      ['projectId', 'P-001'],
      ['author', 'ana.perez'],
      ['generatedAt', '2027-03-02T09:30:00.000Z'],
    ]);
  });

  it('caso 1: hoja Proyecto, formulario Dato/Valor en la fila 5 y datos desde la 6', async () => {
    const project = sample();
    const ws = sheet(await exportAndLoad(project), 'Proyecto');
    expect(val(ws.getCell('A1'))).toBe('PULSE — Cronograma del proyecto');
    expect(row(ws, 5, 2)).toEqual(['Dato', 'Valor']);
    const g = project.general;
    expect([6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16].map((r) => row(ws, r, 2))).toEqual([
      ['Proyecto', g.name],
      ['ID en el portafolio', 'P-001'],
      ['Dueño del negocio', g.businessOwner],
      ['Socio de negocio de TI', g.itBusinessPartner],
      ['Gerente de proyecto', g.projectManager],
      ['Patrocinador', g.sponsor],
      ['Nivel de gobierno', expect.stringMatching(/^(Simple|Estándar|Estratégico|Sin clasificar)$/) as never],
      ['Inicio planificado del proyecto', g.startDate],
      ['Fecha de corte', '2027-03-01'],
      ['Versión de la línea base', 'v1'],
      ['Fecha de la línea base', '2027-02-01'],
    ]);
  });

  it('caso 1: hoja Cronograma, encabezado en la fila 5, filas por fase y calculadas como valores', async () => {
    const ws = sheet(await exportAndLoad(sample()), 'Cronograma');
    expect(row(ws, 5, 21)).toEqual([
      'ID',
      'Fase',
      'Actividad',
      'Responsable',
      'Frente',
      'Hito',
      'Dependencia',
      'Duración (días)',
      'Inicio planificado',
      'Fin planificado',
      'Inicio real',
      'Fin real',
      '% avance',
      'Inicio de línea base',
      'Fin de línea base',
      'Notas',
      'Nombre de la fase',
      'Estado',
      'Peso',
      'Avance efectivo',
      'Criterio de aceptación',
    ]);
    // Por fase y, dentro de cada fase, en el orden de la tabla: T-2, T-3 (fase 1) y H-1 (fase 2).
    expect(row(ws, 6, 21)).toEqual([
      'T-2',
      1,
      '=SUMA(A1:A2) pendiente',
      null,
      null,
      'No',
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      'Descubrimiento',
      'No iniciada',
      1,
      0,
      null,
    ]);
    expect(row(ws, 7, 21)).toEqual([
      'T-3',
      1,
      'Levantamiento',
      null,
      null,
      'No',
      null,
      5,
      '2027-02-01',
      '2027-02-05',
      '2027-02-01',
      '2027-02-06',
      null,
      null,
      null,
      null,
      'Descubrimiento',
      'Completada',
      5,
      1,
      null,
    ]);
    expect(row(ws, 8, 21)).toEqual([
      'H-1',
      2,
      'Firma del contrato',
      'Legal',
      'Contratos',
      'Sí',
      'T-3',
      0,
      '2027-03-10',
      '2027-03-10',
      null,
      null,
      0.3,
      '2027-03-01',
      '2027-03-05',
      'Con el área legal',
      'Inicio',
      'En curso',
      1,
      0.3,
      'Contrato firmado por ambas partes',
    ]);
    expect(ws.getCell('M8').numFmt).toBe('0 %');
    expect(ws.getCell('I8').numFmt).toBe('yyyy-mm-dd');
    expect(ws.getCell('M7').value).toBeNull(); // % vacío sale vacío, nunca 0
    expect(ws.getCell('T7').numFmt).toBe('0 %');
  });

  it('caso 1: hoja Fechas clave con sus calculadas', async () => {
    const ws = sheet(await exportAndLoad(sample()), 'Fechas clave');
    expect(row(ws, 5, 8)).toEqual([
      'Fecha clave',
      'Fecha planificada',
      'Fecha real',
      'Actividad ligada',
      'Fase de la tarea',
      'Fin planificado de la actividad',
      'Margen (días)',
      'Estado',
    ]);
    expect(row(ws, 6, 8)).toEqual([
      'Arranque',
      '2027-03-12',
      null,
      'H-1',
      'Inicio',
      '2027-03-10',
      2,
      'En fecha',
    ]);
    expect(row(ws, 7, 8)).toEqual([
      '@Cierre',
      '2027-04-01',
      '2027-03-30',
      'T-3',
      'Descubrimiento',
      '2027-02-05',
      53,
      'En fecha',
    ]);
  });

  it('caso 1: hoja Resumen con los indicadores como valores, tareas por estado e hitos próximos', async () => {
    const ws = sheet(await exportAndLoad(sample()), 'Resumen');
    expect(row(ws, 5, 3)).toEqual(['Indicador', 'Valor', 'Nota']);
    expect(row(ws, 6, 3)).toEqual(['Fecha de corte usada', '2027-03-01', null]);
    expect(row(ws, 7, 1)).toEqual(['Avance global']);
    // Peso: T-2 = 1 (avance 0), T-3 = 5 (avance 1), H-1 = 1 (avance 0,3) → (0 + 5 + 0,3) / 7
    expect(ws.getCell('B7').value as number).toBeCloseTo(5.3 / 7, 10);
    expect(row(ws, 8, 1)).toEqual(['Avance · Descubrimiento']);
    expect(ws.getCell('B8').value as number).toBeCloseTo(5 / 6, 10);
    expect(row(ws, 14, 3)).toEqual(['Avance · Realización de Beneficios', null, 'Sin tareas en esta fase.']);
    expect(row(ws, 15, 3)).toEqual(['Fin del proyecto', '2027-03-10', null]);
    expect(row(ws, 16, 3)).toEqual(['Fin de línea base', '2027-03-05', null]);
    expect(row(ws, 17, 3)).toEqual(['Desviación (días)', 5, null]);
    expect(row(ws, 18, 3)).toEqual(['Tareas', 3, null]);
    expect([19, 20, 21, 22, 23].map((r) => row(ws, r, 2))).toEqual([
      ['Tareas · Completada', 1],
      ['Tareas · Atrasada', 0],
      ['Tareas · En riesgo', 0],
      ['Tareas · En curso', 1],
      ['Tareas · No iniciada', 1],
    ]);
    expect(row(ws, 24, 3)).toEqual(['Próxima fecha clave', '2027-03-12', 'Arranque']);
    expect(row(ws, 25, 3)).toEqual(['Hitos pendientes próximos (14 días)', 1, null]);
    expect(row(ws, 27, 5)).toEqual(['ID', 'Hito', 'Responsable', 'Fin planificado', 'Estado']);
    expect(row(ws, 28, 5)).toEqual(['H-1', 'Firma del contrato', 'Legal', '2027-03-10', 'En curso']);
  });

  it('caso 1: hoja Listas con las seis listas y los 17 responsables', async () => {
    const ws = sheet(await exportAndLoad(sample()), 'Listas');
    expect(row(ws, 3, 6)).toEqual([
      'Fase',
      'Nombre de la fase',
      'Responsables sugeridos',
      'Hito',
      'Estado de la actividad',
      'Estado de la fecha clave',
    ]);
    expect(row(ws, 4, 6)).toEqual([
      1,
      'Descubrimiento',
      'Arquitecto de Ciberseguridad',
      'Sí',
      'Completada',
      'Sin fecha',
    ]);
    expect(val(ws.getCell('C20'))).toBe('Soporte y mesa de ayuda');
    expect(val(ws.getCell('B10'))).toBe('Realización de Beneficios');
  });

  it('caso 1: ninguna celda lleva fórmula (principios 3b y 17)', async () => {
    const wb = await exportAndLoad(sample());
    for (const ws of wb.worksheets)
      ws.eachRow((r) =>
        r.eachCell((cell) => {
          expect(cell.type, `${ws.name}!${cell.address}`).not.toBe(ExcelJS.ValueType.Formula);
        }),
      );
    const raw = readFileSync(path.join(dir, 'P-001-cronograma.xlsx'));
    expect(raw.includes(Buffer.from('<f>'))).toBe(false); // el ZIP va comprimido: la prueba real es la de celdas
  });

  it('caso 1: estilo del libro, pestañas, congelado, anchos y reglas', async () => {
    const wb = await exportAndLoad(sample());
    const crono = sheet(wb, 'Cronograma');
    expect(crono.getCell('A5').fill).toMatchObject({ fgColor: { argb: 'FFEF6600' } });
    expect(crono.getCell('A1').font).toMatchObject({ name: 'Cambria', size: 16, bold: true });
    expect(crono.properties.tabColor).toEqual({ argb: 'FFFF8800' });
    expect(crono.views[0]).toMatchObject({ state: 'frozen', xSplit: 3, ySplit: 5 });
    expect(crono.getColumn(3).width).toBe(42);
    expect(crono.getCell('Q6').fill).toMatchObject({ fgColor: { argb: 'FFF8F7F5' } }); // calculada
    expect(crono.autoFilter).toBe('A5:U8');
    const dv = (crono as unknown as { dataValidations: { model: Record<string, unknown> } }).dataValidations
      .model;
    expect(Object.keys(dv).length).toBeGreaterThanOrEqual(5);
    expect(sheet(wb, 'Resumen').properties.tabColor).toEqual({ argb: 'FF7030A0' });
    expect(sheet(wb, 'Listas').properties.tabColor).toEqual({ argb: 'FF002060' });
    expect(sheet(wb, 'Fechas clave').views[0]).toMatchObject({ state: 'frozen', xSplit: 1, ySplit: 5 });
  });

  it('caso 2: fecha de corte vacía → celda vacía y el Resumen dice que usó la fecha de exportación', async () => {
    const project = sample({ cutoffDate: null });
    const wb = await exportAndLoad(project);
    expect(row(sheet(wb, 'Proyecto'), 14, 2)).toEqual(['Fecha de corte', null]);
    expect(row(sheet(wb, 'Resumen'), 6, 3)).toEqual([
      'Fecha de corte usada',
      '2027-03-02',
      'Vacía en el cronograma: se usó la fecha de exportación.',
    ]);
    // Con otro reloj, otra fecha: la exportación nunca lee el reloj por su cuenta.
    const other = await exportAndLoad(project, { ...CONTEXT, today: '2027-05-09' });
    expect(val(sheet(other, 'Resumen').getCell('B6'))).toBe('2027-05-09');
  });

  it('caso 4: un texto que empieza con =, +, - o @ se escribe como texto', async () => {
    const project = sample();
    project.schedule.tasks = [task({ id: 'F-1', activity: '=1+1', notes: '+cmd', owner: '-x', front: '@y' })];
    const ws = sheet(await exportAndLoad(project), 'Cronograma');
    expect([
      val(ws.getCell('C6')),
      val(ws.getCell('P6')),
      val(ws.getCell('D6')),
      val(ws.getCell('E6')),
    ]).toEqual(['=1+1', '+cmd', '-x', '@y']);
    expect(ws.getCell('C6').type).toBe(ExcelJS.ValueType.String);
  });

  it('un proyecto sin tareas se exporta igual: hojas con encabezado y sin filas', async () => {
    const wb = await exportAndLoad(projectOf());
    const crono = sheet(wb, 'Cronograma');
    expect(row(crono, 5, 2)).toEqual(['ID', 'Fase']);
    expect(crono.getCell('A6').value).toBeNull();
    const resumen = sheet(wb, 'Resumen');
    expect(row(resumen, 7, 3)).toEqual(['Avance global', null, 'Sin tareas.']);
    expect(row(resumen, 16, 3)).toEqual(['Fin de línea base', null, 'Sin línea base.']);
    expect(row(resumen, 17, 3)).toEqual(['Desviación (días)', null, 'Sin línea base.']);
  });

  it('destino que no se puede escribir → CannotWrite y nada queda a medias', async () => {
    const blocked = path.join(dir, 'no-existe', 'x.xlsx');
    expect(await exportScheduleToXlsx(sample(), CONTEXT, blocked)).toEqual({
      ok: false,
      code: 'CannotWrite',
    });
  });

  it('caso 6: el ejemplo de fixtures/excel-cronograma-v1 se lee con readScheduleBook', async () => {
    const bytes = readFileSync(FIXTURE);
    const read = await readScheduleBook(bytes, 'P-001-cronograma.xlsx');
    if ('unreadable' in read) throw new Error(read.unreadable);
    expect(read.meta).toEqual({ type: 'pmo-cronograma', schemaVersion: '1', projectId: 'P-001' });
    expect(read.rows.map((r) => r.id)).toEqual(['T-2', 'T-3', 'H-1']);
    expect(read.keyDateRows.map((k) => k.name)).toEqual(['Arranque', '@Cierre']);
    expect(read.project.cutoffDate).toBe('2027-03-01');
    expect(read.project.baselineVersion).toBe('v1');
    expect(read.rows[2]?.acceptanceCriteria).toBe('Contrato firmado por ambas partes');
  });

  it.runIf(process.env.PULSE_REGENERATE_FIXTURES === '1')('regenera el ejemplo', async () => {
    const result = await exportScheduleToXlsx(sample(), CONTEXT, path.join(dir, 'x.xlsx'));
    if (!result.ok) throw new Error('no se pudo exportar');
    writeFileSync(FIXTURE, readFileSync(path.join(dir, 'x.xlsx')));
  });
});

describe('cambios-2-3 · subtareas en el Excel', () => {
  const tree = () =>
    sample({
      tasks: [
        task({ id: 'M-1', phase: 2, activity: 'Madre' }),
        task({ id: 'M-1.1', phase: 5, activity: 'Hija' }),
        task({ id: 'M-2', phase: 3, activity: 'Otra' }),
      ],
      keyDates: [],
    });

  it('la subtarea va bajo su tarea, sangrada, y los conteos no cuentan a la tarea que la tiene', async () => {
    const wb = await exportAndLoad(tree());
    const ws = sheet(wb, 'Cronograma');
    expect([6, 7, 8].map((r) => val(ws.getCell(r, 1)))).toEqual(['M-1', 'M-1.1', 'M-2']);
    expect(ws.getCell(7, 3).alignment?.indent).toBe(1);
    expect(ws.getCell(6, 3).alignment?.indent ?? 0).toBe(0);
    const summary = sheet(wb, 'Resumen');
    const total: unknown[] = [];
    summary.eachRow((r) => {
      if (r.getCell(1).value === 'Tareas') total.push(r.getCell(2).value);
    });
    expect(total).toEqual([2]);
  });
});
