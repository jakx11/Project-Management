import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readWorkbook } from '../portfolio/read-workbook';
import { readScheduleBook } from './read-book';

// CR-14: los libros que exportaba la 2.2 (encabezados «Inicio plan», «Depende de», «Fecha de inicio»…) se importan
// en la 2.3 sin perder columnas.
const file = (name: string): Uint8Array =>
  new Uint8Array(readFileSync(path.resolve(__dirname, '../../../../fixtures', name)));

describe('cambios-2-3 · libros de la 2.2 (CR-14)', () => {
  it('el libro de cronograma llega con sus tareas, fechas y fechas clave, sin avisos de columnas', async () => {
    const book = await readScheduleBook(
      file('excel-cronograma-v1/P-001-cronograma.xlsx'),
      'P-001-cronograma.xlsx',
    );
    if ('unreadable' in book) throw new Error(book.unreadable);
    expect(book.warnings.filter((w) => /columna|encabezado/i.test(w))).toEqual([]);
    const read = JSON.stringify(book);
    for (const field of ['plannedStart', 'plannedEnd', 'plannedDate'])
      expect(read).toMatch(new RegExp(`"${field}":"20`));
  });

  it('el libro de proyecto llega con las fechas del proyecto, sin avisos', async () => {
    const result = await readWorkbook(file('excel-exportado-2.2/P-001.xlsx'), 'P-001.xlsx');
    if ('unreadable' in result) throw new Error(result.unreadable);
    expect(result.warnings).toEqual([]);
    expect(result.projects[0]?.general.startDate).toMatch(/^20\d\d-/);
    expect(result.projects[0]?.general.plannedEndDate).toMatch(/^20\d\d-/);
  });
});

describe('cambios-2-4 · fechas de las pruebas en el libro (CR-07, CR-08)', () => {
  it('un libro de la 2.3, sin las columnas, se importa sin avisos y con las fechas vacías', async () => {
    const result = await readWorkbook(file('excel-exportado-2.3/P-001.xlsx'), 'P-001.xlsx');
    if ('unreadable' in result) throw new Error(result.unreadable);
    expect(result.warnings).toEqual([]);
    const tests = result.projects[0]?.tests ?? [];
    expect(tests.length).toBeGreaterThan(0);
    for (const test of tests) expect([test.scheduledDate, test.executedDate]).toEqual([null, null]);
  });
});
