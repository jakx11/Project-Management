import ExcelJS from 'exceljs';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Project } from '../model';
import { SHEET_HEADERS } from './format';
import { findHeaderRow, findSheet, normalizeName, readTable } from './read';
import { EXCEL_FIXTURE, PROJECT, exportAndLoad, sheetOf } from './test-fixtures';

// Lectura estilo Tablero: hojas por nombre normalizado, encabezado en las primeras 20 filas donde la primera
// columna se llama «ID proyecto», columnas por nombre (nunca por letra ni por posición).

let dir: string;
let wb: ExcelJS.Workbook;
beforeAll(async () => {
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-read-'));
  wb = await exportAndLoad(path.join(dir, 'P-001.xlsx'));
});
afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});

const lookup = (w: ExcelJS.Workbook, name: string): ExcelJS.Worksheet => {
  const ws = findSheet(w, name);
  if (ws === undefined) throw new Error(`no se encontró ${name}`);
  return ws;
};

describe('normalizeName / findSheet', () => {
  it('quita tildes, mayúsculas y espacios de los bordes', () => {
    expect(normalizeName('  Clasificación ')).toBe('clasificacion');
    expect(normalizeName('PUNTOS DE CONTROL')).toBe('puntos de control');
  });

  it('encuentra las hojas por nombre normalizado y no encuentra las que no hay', () => {
    expect(findSheet(wb, 'clasificacion')?.name).toBe('Clasificación');
    expect(findSheet(wb, 'PUNTOS de control')?.name).toBe('Puntos de Control');
    expect(findSheet(wb, 'Parametros')?.name).toBe('Parámetros');
    expect(findSheet(wb, 'Tipos de beneficio')).toBeUndefined();
  });
});

describe('findHeaderRow', () => {
  it('encuentra el encabezado en la fila 4 de cada hoja de datos', () => {
    for (const name of Object.keys(SHEET_HEADERS)) expect(findHeaderRow(sheetOf(wb, name))).toBe(4);
  });

  it('también lo encuentra en la fila 1 (libros v1 viejos, sin título) y en la 20, y no pasa de la 20', () => {
    const w = new ExcelJS.Workbook();
    for (const row of [1, 20, 21]) {
      const ws = w.addWorksheet(`h${String(row)}`);
      ws.getCell(row, 1).value = 'ID proyecto';
      ws.getCell(row, 2).value = 'Proyecto';
    }
    expect(findHeaderRow(lookup(w, 'h1'))).toBe(1);
    expect(findHeaderRow(lookup(w, 'h20'))).toBe(20);
    expect(findHeaderRow(lookup(w, 'h21'))).toBeNull();
  });

  it('ignora mayúsculas y tildes de «ID proyecto» y no se confunde con otra primera columna', () => {
    const w = new ExcelJS.Workbook();
    const ws = w.addWorksheet('x');
    ws.getCell(3, 1).value = 'Id Proyecto ';
    ws.getCell(2, 2).value = 'ID proyecto'; // no está en la primera columna
    expect(findHeaderRow(ws)).toBe(3);
    expect(findHeaderRow(w.addWorksheet('vacía'))).toBeNull();
  });
});

describe('readTable', () => {
  it('lee Proyectos por nombre de columna, con el valor real de cada celda', () => {
    const table = readTable(sheetOf(wb, 'Proyectos'));
    if (table === null) throw new Error('no se leyó la tabla');

    expect(table.headers).toEqual([...SHEET_HEADERS.Proyectos]);
    expect(table.rows).toHaveLength(1);
    const [row] = table.rows;
    expect(row?.['ID proyecto']).toBe('P-001');
    expect(row?.['Proyecto']).toBe(PROJECT.general.name);
    expect(row?.['Presupuesto aprobado (USD)']).toBe(PROJECT.general.approvedBudgetUsd);
    expect(row?.['Inicio planificado del proyecto']).toEqual(
      new Date(`${PROJECT.general.startDate ?? ''}T00:00:00.000Z`),
    );
    expect(row?.['% avance del cronograma']).toBe((PROJECT.general.scheduleProgressPct ?? 0) / 100);
    expect(row?.['Nivel de gobierno']).toBe('Estratégico');
  });

  it('lee las 7 filas de Puntos de Control y las demás hojas con una fila por registro', () => {
    expect(readTable(sheetOf(wb, 'Puntos de Control'))?.rows).toHaveLength(7);
    expect(readTable(sheetOf(wb, 'Hitos'))?.rows).toHaveLength(PROJECT.milestones.length);
    expect(readTable(sheetOf(wb, 'RAID'))?.rows).toHaveLength(PROJECT.raid.length);
    expect(readTable(sheetOf(wb, 'Pruebas'))?.rows).toHaveLength(PROJECT.tests.length);
    expect(readTable(sheetOf(wb, 'Beneficios'))?.rows).toHaveLength(PROJECT.benefits.length);
  });

  it('las celdas vacías son null, nunca 0 ni texto vacío', async () => {
    const empty: Project = {
      ...PROJECT,
      general: { ...PROJECT.general, approvedBudgetUsd: null, startDate: null, statusComment: null },
    };
    const w = await exportAndLoad(path.join(dir, 'vacio.xlsx'), empty);
    const row = readTable(sheetOf(w, 'Proyectos'))?.rows[0];
    expect(row?.['Presupuesto aprobado (USD)']).toBeNull();
    expect(row?.['Inicio planificado del proyecto']).toBeNull();
    expect(row?.['Comentario de estatus']).toBeNull();
  });

  it('ida y vuelta de RAID: lo exportado se lee con los mismos valores, columna por columna', () => {
    const rows = readTable(sheetOf(wb, 'RAID'))?.rows ?? [];
    expect(rows).toHaveLength(PROJECT.raid.length);
    PROJECT.raid.forEach((r, i) => {
      expect(rows[i]).toMatchObject({
        'ID proyecto': 'P-001',
        ID: r.itemId,
        Tipo: r.type,
        'Probabilidad (1-5)': r.probability,
        'Impacto (1-5)': r.impact,
        Puntaje: (r.probability ?? 0) * (r.impact ?? 0),
        Estado: r.status,
      });
    });
  });

  it('un libro v1 viejo (encabezado en la fila 1) también se lee', () => {
    const old = new ExcelJS.Workbook();
    const ws = old.addWorksheet('Proyectos');
    ws.addRow(['ID proyecto', 'Proyecto']);
    ws.addRow(['P-9', 'Viejo']);
    expect(readTable(ws)).toEqual({
      headers: ['ID proyecto', 'Proyecto'],
      rows: [{ 'ID proyecto': 'P-9', Proyecto: 'Viejo' }],
    });
  });

  it('el fixture excel-exportado-v1 se lee con el lector y trae el proyecto del ejemplo', async () => {
    const fixture = new ExcelJS.Workbook();
    await fixture.xlsx.readFile(EXCEL_FIXTURE);
    const row = readTable(lookup(fixture, 'proyectos'))?.rows[0];
    expect(row?.['ID proyecto']).toBe('P-001');
    expect(lookup(fixture, '_meta').state).toBe('hidden');
  });

  it('devuelve null si la hoja no tiene encabezado «ID proyecto»', () => {
    const w = new ExcelJS.Workbook();
    const ws = w.addWorksheet('Otra');
    ws.addRow(['x', 'y']);
    expect(readTable(ws)).toBeNull();
  });
});
