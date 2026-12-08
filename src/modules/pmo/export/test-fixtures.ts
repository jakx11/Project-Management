import ExcelJS from 'exceljs';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ANNEX_A_PARAMS } from '../domain/types';
import { publishedCopyV1Schema, upgradeV1, type PublishedCopy } from '../main/published-copy';
import type { Project } from '../model';
import { exportProjectToXlsx, type ExportContext } from './xlsx';

// Datos comunes de las pruebas del Excel exportado: el proyecto de la copia publicada de ejemplo.

export const ROOT = path.resolve(__dirname, '../../../..');
export const EXCEL_FIXTURE = path.join(ROOT, 'fixtures/excel-exportado-v1/P-001.xlsx');

export const COPY: PublishedCopy = upgradeV1(
  publishedCopyV1Schema.parse(
    JSON.parse(
      readFileSync(path.join(ROOT, 'fixtures/copia-publicada-v1/ana/pmo-proyecto/P-001.json'), 'utf8'),
    ),
  ),
);

export const PROJECT: Project = {
  id: 'P-001',
  ...COPY.data,
  publicationStatus: 'Publicado',
  lastPublishedAt: COPY.meta.publishedAt,
  paramsSnapshot: COPY.paramsUsed,
  lastLevel: 'Estratégico',
  createdAt: '2027-01-04T10:00:00.000Z',
  updatedAt: '2027-03-01T10:00:00.000Z',
};

export const CONTEXT: ExportContext = {
  currentParams: ANNEX_A_PARAMS,
  paramsSource: 'equipo',
  author: 'ana.perez',
  generatedAt: '2027-03-02T09:30:00.000Z',
};

/** Exporta a `dest` y devuelve el libro leído de vuelta con exceljs. */
export async function exportAndLoad(
  dest: string,
  project: Project = PROJECT,
  context: ExportContext = CONTEXT,
): Promise<ExcelJS.Workbook> {
  const result = await exportProjectToXlsx(project, context, dest);
  if (!result.ok) throw new Error('no se pudo exportar');
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(dest);
  return workbook;
}

/** Una hoja por nombre exacto; falla si no está. */
export function sheetOf(wb: ExcelJS.Workbook, name: string): ExcelJS.Worksheet {
  const ws = wb.getWorksheet(name);
  if (ws === undefined) throw new Error(`falta la hoja ${name}`);
  return ws;
}
