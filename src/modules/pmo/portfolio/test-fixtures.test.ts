import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import {
  bigSheetWorkbook,
  buildWorkbook,
  encryptedWorkbook,
  sampleProject,
  workbookWithSheets,
  workbookWithoutSheets,
  zipBomb,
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
