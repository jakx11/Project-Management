import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import type { ScheduleBookResult } from './book-types';
import { readScheduleBook } from './read-book';

// T343, ronda 1 de la revisión (panel de tres): lo que los revisores rompieron o sobrevivió como mutante.

type Cell = string | number | null;

async function read(
  rows: Cell[][],
  numFmt?: { row: number; col: number; fmt: string },
): Promise<ScheduleBookResult> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Cronograma');
  rows.forEach((r, i) => {
    r.forEach((v, j) => {
      if (v !== null) ws.getCell(i + 1, j + 1).value = v;
    });
  });
  if (numFmt) ws.getCell(numFmt.row, numFmt.col).numFmt = numFmt.fmt;
  const bytes = new Uint8Array(await wb.xlsx.writeBuffer());
  return readScheduleBook(bytes, 'c.xlsx');
}

const HEAD: Cell[] = ['ID', 'Fase', 'Actividad', '% avance'];

function ok(r: ScheduleBookResult) {
  if ('unreadable' in r) throw new Error(r.unreadable);
  return r;
}

describe('readScheduleBook, endurecimiento (T343 ronda 1)', () => {
  it('seguridad: un encabezado de 60 000 espacios no congela el lector (regex lineal)', async () => {
    const started = Date.now();
    const result = await read([
      ['ID', 'Actividad', 'Fase', null, null, ' '.repeat(60_000) + 'x'],
      ['1', 'a', 1],
    ]);
    expect(Date.now() - started).toBeLessThan(3_000);
    expect('unreadable' in result || result.rows.length === 1).toBe(true);
  });

  it('CR-37: texto «50,5» sin «%» es 50,5 %, no 505 recortado a 100', async () => {
    const book = ok(await read([HEAD, ['1', 1, 'a', '50,5']]));
    expect(book.rows[0]?.progressPct).toBe(50.5);
    expect(book.rows[0]?.progressMark).toBeUndefined();
  });

  it('CR-37: el borde exacto 100 % no se marca «clamped»', async () => {
    const book = ok(await read([HEAD, ['1', 1, 'a', 100]]));
    expect(book.rows[0]?.progressPct).toBe(100);
    expect(book.rows[0]?.progressMark).toBeUndefined();
  });

  it('caso 3: una fila con solo «ID» no es la fila de encabezados; el libro con solo «ID» se rechaza', async () => {
    const result = await read([['ID'], ['1']]);
    expect('unreadable' in result).toBe(true);
  });

  it('caso 3: la fila verdadera (fila 5) gana a una fila 3 con solo «ID»', async () => {
    const book = ok(await read([[null], [null], ['ID'], [null], HEAD, ['7', 2, 'real', 10]]));
    expect(book.rows.map((r) => r.id)).toEqual(['7']);
  });

  it('CR-37: fase numérica 8 y 0 llegan sin fase y con lo que traían', async () => {
    const book = ok(await read([HEAD, ['1', 8, 'a'], ['2', 0, 'b'], ['3', 7, 'c'], ['4', 1, 'd']]));
    expect(book.rows.map((r) => r.phase)).toEqual([null, null, 7, 1]);
    expect(book.rows[0]?.phaseRaw).toBe('8');
    expect(book.rows[1]?.phaseRaw).toBe('0');
  });
});
