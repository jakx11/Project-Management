import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { readWorkbook, type WorkbookRead } from './read-workbook';
import {
  bigSheetWorkbook,
  buildWorkbook,
  encryptedWorkbook,
  IMPORT_CUSTOM_WEIGHTS,
  importBooks,
  sampleProject,
  workbookWithSheets,
  workbookWithoutSheets,
  zipBomb,
  type ImportBookName,
} from './test-fixtures';

// El constructor de libros sintéticos (T101): lo que genera, exceljs lo relee.

const load = async (bytes: Buffer): Promise<ExcelJS.Workbook> => {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(bytes as never);
  return wb;
};

describe('buildWorkbook', () => {
  it('«original»: título en la fila 1, encabezado en la fila 4, pesos en la fila 3 y hoja Archivo posicional', async () => {
    const wb = await load(
      await buildWorkbook({
        layout: 'original',
        projects: [sampleProject()],
        author: 'Nombre Apellido',
        idRange: [1, 9],
      }),
    );
    const projects = wb.getWorksheet('Proyectos');
    expect(projects?.getCell(1, 1).value).toContain('Proyectos');
    expect(projects?.getCell(4, 1).value).toBe('ID proyecto');
    expect(projects?.getCell(5, 1).value).toBe('P-001');
    expect(wb.getWorksheet('Clasificación')?.getCell(3, 3).value).toBe(0.15);
    expect(wb.getWorksheet('Clasificación')?.getCell(4, 13).value).toBe('Ancla: Ciberseguridad');
    expect(wb.getWorksheet('Archivo')?.getCell(4, 2).value).toBe('Nombre Apellido');
    expect(wb.getWorksheet('Puntos de Control')?.getCell(5, 3).value).toBe('PC1 – Listo para el kickoff');
  });

  it('«app»: el exportador real, con la hoja _meta', async () => {
    const wb = await load(await buildWorkbook({ layout: 'app', projects: [sampleProject()], author: 'x.y' }));
    expect(wb.getWorksheet('_meta')?.state).toBe('hidden');
    expect(wb.getWorksheet('Clasificación')?.getCell(4, 13).value).toBe('Ciberseguridad');
  });

  it('omitSheets y headerRow cambian la disposición', async () => {
    const wb = await load(
      await buildWorkbook({
        layout: 'original',
        projects: [sampleProject()],
        omitSheets: ['Hitos'],
        headerRow: 1,
      }),
    );
    expect(wb.getWorksheet('Hitos')).toBeUndefined();
    expect(wb.getWorksheet('Proyectos')?.getCell(1, 1).value).toBe('ID proyecto');
  });

  it('«app» exige un solo proyecto', async () => {
    await expect(
      buildWorkbook({ layout: 'app', projects: [sampleProject('P-001'), sampleProject('P-002')] }),
    ).rejects.toThrow(/un proyecto/);
  });

  it('«empty», «other» y «broken» no son libros legibles', async () => {
    expect((await buildWorkbook({ layout: 'empty', projects: [] })).length).toBe(0);
    expect((await buildWorkbook({ layout: 'other', projects: [] })).toString('utf8')).toContain(
      'texto plano',
    );
    await expect(
      load(await buildWorkbook({ layout: 'broken', projects: [sampleProject()] })),
    ).rejects.toThrow();
  });

  it('los auxiliares hostiles: cifrado, zip enorme, sin hojas, hojas por nombre, hoja grande', async () => {
    expect(encryptedWorkbook().subarray(0, 4).toString('hex')).toBe('d0cf11e0');
    const bomb = await zipBomb(8);
    expect(bomb.length).toBeLessThan(100_000);
    expect((await load(await workbookWithoutSheets())).worksheets).toHaveLength(0);
    expect((await load(await workbookWithSheets('A', 'B'))).worksheets.map((w) => w.name)).toEqual([
      'A',
      'B',
    ]);
    expect((await load(await bigSheetWorkbook(5))).getWorksheet('Proyectos')?.rowCount).toBe(6);
  });
});

// Libros de importación (T204): cada uno lo relee `readWorkbook` con los proyectos y avisos esperados. Una afirmación
// por caso. El lector entrega todo tal cual: las reglas de importación (vacío, aprobador sugerido) no son suyas.

async function readBook(name: ImportBookName): Promise<WorkbookRead> {
  const book = await importBooks[name]();
  const result = await readWorkbook(book.bytes, book.name);
  if ('unreadable' in result) throw new Error(`no se pudo leer: ${result.unreadable}`);
  return result;
}

async function refusal(name: ImportBookName): Promise<string | null> {
  const book = await importBooks[name]();
  const result = await readWorkbook(book.bytes, book.name);
  return 'unreadable' in result ? result.unreadable : null;
}

describe('importBooks (T204)', () => {
  it('original con varios proyectos, Activo, En pausa y Cerrado, sin avisos', async () => {
    const result = await readBook('severalProjects');
    expect({
      projects: result.projects.map((p) => [p.sourceId, p.general.status, p.warnings]),
      warnings: result.warnings,
    }).toEqual({
      projects: [
        ['P-010', 'Activo', []],
        ['P-011', 'Cerrado', []],
        ['P-012', 'En pausa', []],
      ],
      warnings: [],
    });
  });

  it('IDs de elemento repetidos y vacíos llegan tal cual, en el orden de las filas', async () => {
    const [p] = (await readBook('repeatedAndBlankIds')).projects;
    expect({
      milestones: p?.milestones.map((m) => [m.milestoneId, m.name]),
      raid: p?.raid.map((x) => [x.itemId, x.description]),
      tests: p?.tests.map((t) => [t.testId, t.name]),
    }).toEqual({
      milestones: [
        ['H-01', 'Arranque'],
        ['H-01', 'Arranque repetido'],
        [null, 'Hito sin ID'],
        ['H-02', 'Entrega parcial'],
      ],
      raid: [
        ['R-01', 'Retraso de un proveedor'],
        ['R-01', 'Riesgo repetido'],
        [null, 'Riesgo sin ID'],
      ],
      tests: [
        ['T-01', 'Prueba de humo'],
        ['T-01', 'Prueba repetida'],
        [null, 'Prueba sin ID'],
      ],
    });
  });

  it('beneficios con el mismo nombre normalizado llegan los dos', async () => {
    const [p] = (await readBook('sameNameBenefits')).projects;
    expect(p?.benefits.map((b) => b.name)).toEqual(['Ahorro de energía', 'ahorro de energia.']);
  });

  it('PC con aprobador sugerido (también « + Comité Directivo» en PC3 y PC5) y PC parcial, tal cual', async () => {
    const [p] = (await readBook('suggestedApprovers')).projects;
    expect(p?.controlPoints.map((c) => [c.n, c.approver, c.plannedDate, c.actualDate, c.decision])).toEqual([
      [1, 'Patrocinador + TI', '2027-01-04', '2027-01-05', 'Aprobar'],
      [3, 'Patrocinador + Comité Directivo', '2027-02-01', '2027-02-03', 'Aprobar'],
      [4, null, '2027-03-01', null, 'Pendiente'],
      [5, 'Operaciones + Patrocinador + Comité Directivo', '2027-04-01', null, 'Pendiente'],
    ]);
  });

  it('pesos y rangos distintos del estándar: «libro» en los dos', async () => {
    const [p] = (await readBook('customParams')).projects;
    expect({
      weights: p?.weights,
      weightsSource: p?.weightsSource,
      ranges: p?.ranges,
      rangesSource: p?.rangesSource,
    }).toEqual({
      weights: IMPORT_CUSTOM_WEIGHTS,
      weightsSource: 'libro',
      ranges: { budget: [100_000, 200_000, 300_000, 400_000], duration: [1, 2, 3, 4] },
      rangesSource: 'libro',
    });
  });

  it.each([
    ['xlsm', 'Este formato (.xlsm, con macros) no se admite. Guarde el libro como .xlsx.'],
    ['xls', 'Este formato (.xls, Excel antiguo) no se admite. Guarde el libro como .xlsx.'],
    ['damaged', 'El archivo está dañado y no se puede abrir como libro de Excel (.xlsx).'],
    ['tooBig', 'El archivo es demasiado grande para ser un libro PULSE (más de 10 MB).'],
  ] as const)('«%s» no se lee y da su motivo en español', async (name, reason) => {
    expect(await refusal(name)).toBe(reason);
  });

  it('un proyecto con ID sin formato P-### llega tal cual junto al válido (lo rechaza la importación)', async () => {
    const result = await readBook('invalidProjectId');
    expect(result.projects.map((p) => [p.sourceId, p.general.name])).toEqual([
      ['P-020', 'Proyecto válido'],
      ['PROY-7', 'Proyecto con ID inválido'],
    ]);
  });

  it('EDGE-1: libro con la hoja Proyectos sin filas: cero proyectos, sin error', async () => {
    expect((await readBook('noProjects')).projects).toEqual([]);
  });

  it('EDGE-4: proyecto sin clasificar y sin fechas, con los avisos del Tablero', async () => {
    const [p] = (await readBook('unclassifiedNoDates')).projects;
    expect(p?.warnings).toEqual([
      'El proyecto P-030 no tiene inicio planificado o fin planificado válidos; no aparecerá en el calendario.',
      expect.stringMatching(/^El proyecto P-030 está sin clasificar \(.+\); no tiene nivel de gobierno\.$/),
    ]);
  });
});
