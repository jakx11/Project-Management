import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { findSheet as findSheetOfExport } from '../export/read';
import { precheck, readMeta } from './read-workbook';
import { buildWorkbook, encryptedWorkbook, sampleProject } from './test-fixtures';
import { findSheet } from './tolerant';

// T308 (pmo-cronograma): piezas del lector del Tablero que reutiliza el lector del cronograma, con los mismos
// valores que hoy.

const workbook = (...names: string[]): ExcelJS.Workbook => {
  const wb = new ExcelJS.Workbook();
  for (const name of names) wb.addWorksheet(name);
  return wb;
};

describe('findSheet', () => {
  it('encuentra la hoja sin tildes, mayúsculas ni espacios en los bordes', () => {
    const wb = workbook('Clasificación', 'Puntos de Control', 'Parámetros', '_meta');
    expect(findSheet(wb, 'clasificacion')?.name).toBe('Clasificación');
    expect(findSheet(wb, ' PUNTOS de control ')?.name).toBe('Puntos de Control');
    expect(findSheet(wb, 'Parametros')?.name).toBe('Parámetros');
    expect(findSheet(wb, '_META')?.name).toBe('_meta');
    expect(findSheet(wb, 'Cronograma')).toBeUndefined();
  });

  it('es la misma que usa el lector de libros exportados', () => {
    expect(findSheetOfExport).toBe(findSheet);
  });
});

describe('precheck', () => {
  it('rechaza por nombre, vacío y contraseña con los motivos aprobados; un libro válido pasa', async () => {
    const valid = await buildWorkbook({ layout: 'app', projects: [sampleProject()] });
    expect(await precheck(valid, 'libro.xlsm')).toBe(
      'Este formato (.xlsm, con macros) no se admite. Guarda el libro como .xlsx.',
    );
    expect(await precheck(new Uint8Array(), 'libro.xlsx')).toBe('El archivo está vacío.');
    expect(await precheck(encryptedWorkbook(), 'libro.xlsx')).toBe(
      'El archivo está protegido con contraseña y no se puede leer. Guárdalo sin contraseña.',
    );
    expect(await precheck(valid, 'libro.xlsx')).toBeNull();
  });
});

describe('readMeta', () => {
  it('lee clave y valor de _meta con clave tolerante; sin _meta, vacío', async () => {
    const bytes = await buildWorkbook({ layout: 'app', projects: [sampleProject()] });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(Buffer.from(bytes) as never);
    const meta = readMeta(wb);
    // El exportador escribe la v2 (spec pmo-cronograma); el lector acepta la 1 y la 2 sin aviso.
    expect(meta.get('schemaversion')).toBe('2');
    expect(meta.get('type')).toBe('pmo-proyecto');
    expect(readMeta(workbook('Proyectos')).size).toBe(0);
  });
});
