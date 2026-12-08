import ExcelJS from 'exceljs';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDatabase } from '../../../shared/db/connection';
import { migrate } from '../../../shared/db/migrations';
import { ANNEX_A_PARAMS, type TeamParams } from '../domain/types';
import { publishedCopyV1Schema, upgradeV1, type PublishedCopy } from '../main/published-copy';
import { createProjectRepository } from '../main/repository';
import { pmoMigrations } from '../main/schema';
import type { Project } from '../model';
import { FIRST_DATA_ROW, HEADER_ROW, META_SHEET, PARAMS_SHEET, SHEET_HEADERS, SHEET_ORDER } from './format';
import { extras } from './ws-extras';
import { exportProjectToXlsx, type ExportContext } from './xlsx';

const ROOT = path.resolve(__dirname, '../../../..');
// Copia publicada vieja (sin la lista de verificación): al leerla con el esquema, el valor manual queda «forzado».
const COPY: PublishedCopy = upgradeV1(
  publishedCopyV1Schema.parse(
    JSON.parse(
      readFileSync(path.join(ROOT, 'fixtures/copia-publicada-v1/ana/pmo-proyecto/P-001.json'), 'utf8'),
    ),
  ),
);
const EXCEL_FIXTURE = path.join(ROOT, 'fixtures/excel-exportado-v1/P-001.xlsx');

const project: Project = {
  id: 'P-001',
  ...COPY.data,
  publicationStatus: 'Publicado',
  lastPublishedAt: COPY.meta.publishedAt,
  paramsSnapshot: COPY.paramsUsed,
  lastLevel: 'Estratégico',
  createdAt: '2027-01-04T10:00:00.000Z',
  updatedAt: '2027-03-01T10:00:00.000Z',
};

const context: ExportContext = {
  currentParams: ANNEX_A_PARAMS,
  paramsSource: 'equipo',
  author: 'ana.perez',
  generatedAt: '2027-03-02T09:30:00.000Z',
};

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-xlsx-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

async function exportAndRead(p: Project = project, ctx: ExportContext = context) {
  const dest = path.join(dir, `${p.id}.xlsx`);
  const result = await exportProjectToXlsx(p, ctx, dest);
  expect(result).toEqual({ ok: true, value: dest });
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(dest);
  return workbook;
}

const sheet = (wb: ExcelJS.Workbook, name: string): ExcelJS.Worksheet => {
  const ws = wb.getWorksheet(name);
  if (ws === undefined) throw new Error(`falta la hoja ${name}`);
  return ws;
};

/** Valores de una fila (1-based), con `null` en las celdas vacías, sin la celda 0 de exceljs. */
const rowValues = (ws: ExcelJS.Worksheet, row: number, width: number): unknown[] =>
  Array.from({ length: width }, (_, i) => {
    const value = ws.getRow(row).getCell(i + 1).value;
    return value === undefined ? null : value;
  });

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

describe('exportProjectToXlsx — estructura (CA-24, parte automática)', () => {
  it('9 hojas visibles en el orden del libro original, más _meta oculta, con el encabezado en la fila 4', async () => {
    const wb = await exportAndRead();

    expect(wb.worksheets.map((ws) => ws.name)).toEqual([...SHEET_ORDER, META_SHEET]);
    for (const ws of wb.worksheets) expect(ws.state).toBe(ws.name === META_SHEET ? 'hidden' : 'visible');
    for (const [name, headers] of Object.entries(SHEET_HEADERS))
      expect(rowValues(sheet(wb, name), HEADER_ROW, headers.length)).toEqual(headers);
  });

  it('_meta lleva versión, tipo, ID, autor y fecha', async () => {
    const wb = await exportAndRead();

    expect(rowValues(sheet(wb, META_SHEET), 1, 2)).toEqual(['clave', 'valor']);
    expect([2, 3, 4, 5, 6].map((r) => rowValues(sheet(wb, META_SHEET), r, 2))).toEqual([
      ['schemaVersion', 1],
      ['type', 'pmo-proyecto'],
      ['projectId', 'P-001'],
      ['author', 'ana.perez'],
      ['generatedAt', '2027-03-02T09:30:00.000Z'],
    ]);
  });

  it('solo valores: ninguna celda es una fórmula', async () => {
    const wb = await exportAndRead();

    for (const ws of wb.worksheets)
      ws.eachRow((row) => {
        row.eachCell((cell) => {
          expect(cell.type).not.toBe(ExcelJS.ValueType.Formula);
        });
      });
  });
});

describe('exportProjectToXlsx — valores (CA-32)', () => {
  it('CA-32: Proyectos tiene cada dato general en su columna, con lo calculado', async () => {
    const ws = sheet(await exportAndRead(), 'Proyectos');
    const g = project.general;

    expect(rowValues(ws, FIRST_DATA_ROW, 20)).toEqual([
      'P-001',
      g.name,
      g.businessOwner,
      g.itBusinessPartner,
      g.projectManager,
      g.phase,
      g.status,
      day('2027-01-04'),
      day('2027-07-03'),
      420000,
      126000.5,
      0.3,
      'PC4 Listo para Desplegar',
      day('2027-05-10'),
      g.pendingDecision,
      g.statusComment,
      g.projectType,
      'Estratégico',
      g.sponsor,
      g.location,
    ]);
    expect(ws.getCell('H5').numFmt).toBe('yyyy-mm-dd');
    expect(ws.getCell('J5').numFmt).toBe('#,##0.00');
    expect(ws.getCell('L5').numFmt).toBe('0 %');
  });

  it('CA-32: Clasificación tiene los 8 factores, los puntajes calculados, las 4 anclas y el nivel', async () => {
    const ws = sheet(await exportAndRead(), 'Clasificación');
    const { factors: f, anchors: a } = project.classification;

    expect(rowValues(ws, FIRST_DATA_ROW, 22)).toEqual([
      'P-001',
      project.general.name,
      f.businessImpact,
      3,
      f.techComplexity,
      3,
      f.implementationComplexity,
      f.dependencies,
      f.operationalCriticality,
      f.areasInvolved,
      f.vendorCount,
      f.residualRisk,
      a.cyber,
      a.ot,
      a.regulatory,
      a.continuity,
      3.37,
      'Estándar',
      'Estratégico',
      'Estratégico',
      project.general.projectType,
      // Columna 22: la lista de verificación; esta copia es vieja (forzada, sin lista), queda vacía.
      null,
    ]);
    expect(ws.getCell('Q5').numFmt).toBe('0.00');
  });

  describe('Complejidad tecnológica con lista de verificación', () => {
    const withTech = (patch: Partial<Project['classification']>): Project => ({
      ...project,
      classification: { ...project.classification, ...patch },
    });
    const tech = async (p: Project) => {
      const ws = sheet(await exportAndRead(p), 'Clasificación');
      return { score: ws.getCell('E5').value, list: ws.getCell('V5').value, header: ws.getCell('V4').value };
    };

    it('automático: la columna actual muestra el puntaje de la lista y la columna 22 la cadena 0/1', async () => {
      const result = await tech(
        withTech({ techForced: false, techChecklist: [false, true, false, true, true, false] }),
      );
      expect(result).toEqual({ score: 4, list: '010110', header: 'Lista de complejidad tecnológica' });
    });

    it('lista vacía (ninguno aplica): puntaje 1 y «000000»', async () => {
      const result = await tech(
        withTech({ techForced: false, techChecklist: [false, false, false, false, false, false] }),
      );
      expect(result.score).toBe(1);
      expect(result.list).toBe('000000');
    });

    it('forzado: el valor manual manda en la columna actual y la lista se exporta tal cual', async () => {
      const result = await tech(
        withTech({ techForced: true, techChecklist: [true, true, true, true, true, true] }),
      );
      expect(result.score).toBe(project.classification.factors.techComplexity);
      expect(result.list).toBe('111111');
    });

    it('automático sin evaluar: ambas celdas vacías, nunca 0, y sin clasificar', async () => {
      const wb = await exportAndRead(withTech({ techForced: false, techChecklist: null }));
      const ws = sheet(wb, 'Clasificación');
      expect(ws.getCell('E5').value).toBeNull();
      expect(ws.getCell('V5').value).toBeNull();
      expect(ws.getCell('T5').value).toBe('Sin clasificar');
    });
  });

  it('CA-32: Puntos de Control tiene las 7 filas con lo capturado, el modo y quién aprueba', async () => {
    const ws = sheet(await exportAndRead(), 'Puntos de Control');

    expect(rowValues(ws, FIRST_DATA_ROW, 10)).toEqual([
      'P-001',
      project.general.name,
      'PC1 Listo para el kickoff',
      day('2027-01-04'),
      day('2027-01-04'),
      'Formal',
      'Aprobar',
      'Luis Mora',
      'No aplica',
      null,
    ]);
    expect(rowValues(ws, FIRST_DATA_ROW + 2, 10)).toEqual([
      'P-001',
      project.general.name,
      'PC3 Listo para Ejecutar',
      day('2027-02-15'),
      day('2027-02-15'),
      'Formal',
      'Aprobar con condiciones',
      expect.any(String),
      'Con observaciones',
      'Cerrar hallazgo de segmentación antes de la FAT',
    ]);
    expect(ws.getCell('H7').value).not.toBe('');
    expect(ws.rowCount).toBe(HEADER_ROW + 7);
  });

  it('CA-32: Hitos, RAID, Pruebas y Beneficios tienen una fila por registro', async () => {
    const wb = await exportAndRead();
    const [m] = project.milestones;
    const r = project.raid[1];
    const [t] = project.tests;
    const [b] = project.benefits;
    if (m === undefined || r === undefined || t === undefined || b === undefined)
      throw new Error('fixture incompleto');
    const name = project.general.name;

    expect(sheet(wb, 'Hitos').rowCount).toBe(HEADER_ROW + project.milestones.length);
    expect(rowValues(sheet(wb, 'Hitos'), FIRST_DATA_ROW, 8)).toEqual([
      'P-001',
      name,
      m.milestoneId,
      m.name,
      m.owner,
      m.date === null ? null : day(m.date),
      m.acceptanceCriteria,
      m.status,
    ]);

    expect(sheet(wb, 'RAID').rowCount).toBe(HEADER_ROW + project.raid.length);
    expect(rowValues(sheet(wb, 'RAID'), FIRST_DATA_ROW + 1, 16)).toEqual([
      'P-001',
      name,
      'R-02',
      'Riesgo',
      r.description,
      2,
      5,
      10,
      'Alto',
      r.owner,
      r.mitigation,
      null,
      r.contingency,
      day('2027-03-01'),
      'En mitigación',
      'Impacto OT',
    ]);

    expect(rowValues(sheet(wb, 'Pruebas'), FIRST_DATA_ROW, 7)).toEqual([
      'P-001',
      name,
      t.testId,
      t.name,
      t.result,
      t.severity,
      t.comment,
    ]);

    expect(rowValues(sheet(wb, 'Beneficios'), FIRST_DATA_ROW, 11)).toEqual([
      'P-001',
      name,
      b.name,
      b.type,
      b.kpi,
      40,
      10,
      day('2028-01-03'),
      null,
      null,
      'Sin medir',
    ]);
  });

  it('CA-32: % avance del beneficio se escribe como fracción con formato de porcentaje', async () => {
    const [first] = project.benefits;
    if (first === undefined) throw new Error('fixture sin beneficio');
    const measured: Project = { ...project, benefits: [{ ...first, actual: 25 }] };

    const ws = sheet(await exportAndRead(measured), 'Beneficios');

    expect(ws.getCell('J5').value).toBe(0.5);
    expect(ws.getCell('J5').numFmt).toBe('0 %');
  });

  it('CA-32: exportar no cambia los datos en la app', async () => {
    const db = openDatabase(path.join(dir, 'pulse.db'));
    try {
      const migrated = migrate(db, pmoMigrations);
      if (!migrated.ok) throw new Error(migrated.message);
      const repo = createProjectRepository(db, () => '2027-03-01T10:00:00.000Z');
      repo.restore('P-001', COPY.data, COPY.paramsUsed, COPY.meta.publishedAt);
      const before = repo.get('P-001');
      if (before === null) throw new Error('no se guardó');

      await exportAndRead(before);

      expect(repo.get('P-001')).toEqual(before);
    } finally {
      db.close();
    }
  });

  it('un dato sin capturar queda vacío, nunca 0; sin clasificar dice «Sin clasificar»', async () => {
    const empty: Project = {
      ...project,
      general: { ...project.general, approvedBudgetUsd: null, scheduleProgressPct: null, startDate: null },
      classification: {
        ...project.classification,
        factors: { ...project.classification.factors, businessImpact: null },
      },
    };

    const wb = await exportAndRead(empty);

    expect(sheet(wb, 'Proyectos').getCell('H5').value).toBeNull();
    expect(sheet(wb, 'Proyectos').getCell('J5').value).toBeNull();
    expect(sheet(wb, 'Proyectos').getCell('L5').value).toBeNull();
    expect(sheet(wb, 'Proyectos').getCell('R5').value).toBe('Sin clasificar');
    expect(rowValues(sheet(wb, 'Clasificación'), FIRST_DATA_ROW, 21).slice(2)).toEqual([
      null,
      null,
      4,
      null,
      3,
      3,
      4,
      3,
      3,
      3,
      4,
      4,
      2,
      3,
      null,
      null,
      null,
      'Sin clasificar',
      'Redes OT',
    ]);
  });
});

describe('exportProjectToXlsx — hoja Parámetros (CA-33)', () => {
  it('CA-33: con Impacto 20 % muestra 20 % y los rangos con que se calculó', async () => {
    const team: TeamParams = {
      weights: { ...ANNEX_A_PARAMS.weights, businessImpact: 20, residualRisk: 0 },
      budgetRanges: [40000, 120000, 400000, 1500000],
      durationRanges: [3, 6, 9, 12],
    };
    const calculated: Project = { ...project, paramsSnapshot: team };

    const ws = sheet(
      await exportAndRead(calculated, { ...context, currentParams: ANNEX_A_PARAMS, paramsSource: 'equipo' }),
      PARAMS_SHEET,
    );

    // Disposición del libro original: bandas en la fila 4, encabezados en la 5, puntajes 1-5 en las filas 6-10.
    expect(rowValues(ws, 4, 8)).toEqual([
      null,
      '1. Presupuesto aprobado (USD)',
      null,
      null,
      null,
      '2. Duración planificada (meses)',
      null,
      null,
    ]);
    expect(rowValues(ws, 5, 8)).toEqual([
      null,
      'Puntaje',
      'Hasta (USD, incluido)',
      'Rango que aplica',
      null,
      'Puntaje',
      'Hasta (meses, incluido)',
      'Rango que aplica',
    ]);
    expect([6, 7, 8, 9, 10].map((r) => rowValues(ws, r, 8))).toEqual([
      [null, 1, 40000, 'Hasta 40.000 USD', null, 1, 3, 'Hasta 3 meses'],
      [null, 2, 120000, 'Más de 40.000 hasta 120.000 USD', null, 2, 6, 'Más de 3 hasta 6 meses'],
      [null, 3, 400000, 'Más de 120.000 hasta 400.000 USD', null, 3, 9, 'Más de 6 hasta 9 meses'],
      [null, 4, 1500000, 'Más de 400.000 hasta 1.500.000 USD', null, 4, 12, 'Más de 9 hasta 12 meses'],
      [null, 5, 'sin tope', 'Más de 1.500.000 USD', null, 5, 'sin tope', 'Más de 12 meses'],
    ]);
    expect(ws.getCell('C6').numFmt).toBe('#,##0.00');
    expect(rowValues(ws, 12, 2)).toEqual([null, '3. Pesos de los factores']);
    expect(rowValues(ws, 13, 4)).toEqual([null, 'Factor', 'Factor', 'Peso']);
    expect(ws.getCell('B14').value).toBe('Impacto al negocio');
    expect(ws.getCell('D14').value).toBe(0.2);
    expect(ws.getCell('D14').numFmt).toBe('0 %');
    expect(ws.getCell('B23').value).toBe('Riesgo residual general');
    expect(ws.getCell('D23').value).toBe(0);
    expect(rowValues(ws, 25, 4)).toEqual([
      null,
      'Origen de los parámetros',
      'Origen de los parámetros',
      'equipo',
    ]);
  });

  it('CA-33: los parámetros de la hoja son los de su copia publicada (paramsUsed), no los actuales del equipo', async () => {
    const current: TeamParams = {
      ...ANNEX_A_PARAMS,
      budgetRanges: [1, 2, 3, 4],
      durationRanges: [5, 6, 7, 8],
    };
    const ws = sheet(await exportAndRead(project, { ...context, currentParams: current }), PARAMS_SHEET);

    expect([6, 7, 8, 9].map((r) => ws.getCell(`C${String(r)}`).value)).toEqual([
      ...COPY.paramsUsed.budgetRanges,
    ]);
    expect([6, 7, 8, 9].map((r) => ws.getCell(`G${String(r)}`).value)).toEqual([
      ...COPY.paramsUsed.durationRanges,
    ]);
  });
});

describe('exportProjectToXlsx — origen de los parámetros (CA-33)', () => {
  it('la etiqueta de origen corresponde a los valores de la instantánea, no al origen actual', async () => {
    const team: TeamParams = { ...ANNEX_A_PARAMS, budgetRanges: [40000, 120000, 400000, 1500000] };
    const ws = sheet(
      await exportAndRead(
        { ...project, paramsSnapshot: team },
        { ...context, paramsSource: 'por defecto (Anexo A)' },
      ),
      PARAMS_SHEET,
    );

    expect(rowValues(ws, 25, 4)).toEqual([
      null,
      'Origen de los parámetros',
      'Origen de los parámetros',
      'equipo',
    ]);
  });

  it('una instantánea igual al Anexo A se etiqueta «por defecto (Anexo A)»', async () => {
    const ws = sheet(
      await exportAndRead(
        { ...project, paramsSnapshot: ANNEX_A_PARAMS },
        { ...context, paramsSource: 'equipo' },
      ),
      PARAMS_SHEET,
    );

    expect(rowValues(ws, 25, 4)).toEqual([
      null,
      'Origen de los parámetros',
      'Origen de los parámetros',
      'por defecto (Anexo A)',
    ]);
  });
});

describe('exportProjectToXlsx — sin instantánea', () => {
  it('un proyecto nunca calculado usa los parámetros actuales del equipo', async () => {
    const current: TeamParams = { ...ANNEX_A_PARAMS, budgetRanges: [1, 2, 3, 4] };
    const ws = sheet(
      await exportAndRead({ ...project, paramsSnapshot: null }, { ...context, currentParams: current }),
      PARAMS_SHEET,
    );

    expect([6, 7, 8, 9].map((r) => ws.getCell(`C${String(r)}`).value)).toEqual([1, 2, 3, 4]);
  });

  it('sin clasificar no hay próximo PC ni modo: la matriz no se calcula', async () => {
    const unclassified: Project = {
      ...project,
      classification: {
        ...project.classification,
        factors: { ...project.classification.factors, businessImpact: null },
      },
    };
    const wb = await exportAndRead(unclassified);

    expect(sheet(wb, 'Proyectos').getCell('M5').value).toBeNull();
    expect(sheet(wb, 'Proyectos').getCell('N5').value).toBeNull();
    expect(sheet(wb, 'Puntos de Control').getCell('F5').value).toBeNull();
  });
});

describe('exportProjectToXlsx — errores', () => {
  it('carpeta de destino inexistente → CannotWrite, sin archivos a medias', async () => {
    const dest = path.join(dir, 'no-existe', 'P-001.xlsx');

    expect(await exportProjectToXlsx(project, context, dest)).toEqual({ ok: false, code: 'CannotWrite' });
    expect(readdirSync(dir)).toEqual([]);
  });
});

describe('ejemplo de fixtures (CA-19)', () => {
  it('CA-19: el Excel v1 de fixtures se lee sin errores y tiene el formato de la página', async () => {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(EXCEL_FIXTURE);

    expect(wb.worksheets.map((ws) => ws.name)).toEqual([...SHEET_ORDER, META_SHEET]);
    for (const [name, headers] of Object.entries(SHEET_HEADERS))
      expect(rowValues(sheet(wb, name), HEADER_ROW, headers.length)).toEqual(headers);
    expect(rowValues(sheet(wb, META_SHEET), 2, 2)).toEqual(['schemaVersion', 1]);
    expect(rowValues(sheet(wb, META_SHEET), 3, 2)).toEqual(['type', 'pmo-proyecto']);
    expect(sheet(wb, 'Proyectos').getCell('A5').value).toBe('P-001');
  });

  it('CA-19: el Excel de fixtures es lo que el exportador genera hoy con la copia de ejemplo (sin deriva)', async () => {
    const fixture = new ExcelJS.Workbook();
    await fixture.xlsx.readFile(EXCEL_FIXTURE);
    const fresh = await exportAndRead(project, {
      currentParams: COPY.paramsUsed,
      paramsSource: 'por defecto (Anexo A)',
      author: COPY.meta.author,
      generatedAt: '2027-03-02T09:30:00.000Z',
    });

    // Valores, formatos de número y TODO el estilo: relleno, fuente, alineación, borde, anchos, alturas,
    // congelado, color de pestaña, cuadrícula, filtro, reglas condicionales y validaciones.
    const dump = (wb: ExcelJS.Workbook) =>
      wb.worksheets.map((ws) => ({
        name: ws.name,
        state: ws.state,
        rows: ws.getSheetValues().map((row) => (Array.isArray(row) ? [...row] : row)),
        cells: cellsOf(ws),
        widths: ws.columns.map((c) => c.width),
        heights: Array.from({ length: ws.rowCount }, (_, i) => ws.getRow(i + 1).height),
        views: ws.views,
        tab: ws.properties.tabColor,
        filter: ws.autoFilter,
        merges: Object.keys((ws as unknown as { _merges: object })._merges),
        conditional: extras(ws).conditionalFormattings,
        validations: extras(ws).dataValidations.model,
      }));
    const cellsOf = (ws: ExcelJS.Worksheet): unknown[] => {
      const cells: unknown[] = [];
      ws.eachRow({ includeEmpty: true }, (row) => {
        row.eachCell({ includeEmpty: true }, (cell) => {
          cells.push([cell.address, cell.numFmt, cell.font, cell.fill, cell.alignment, cell.border]);
        });
      });
      return cells;
    };
    expect(dump(fresh)).toEqual(dump(fixture));
  });
});
