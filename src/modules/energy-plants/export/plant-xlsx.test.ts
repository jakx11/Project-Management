// En las pruebas, las hojas de la plantilla existen siempre.
/* eslint-disable @typescript-eslint/no-non-null-assertion */
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { CATALOG } from '../domain/catalog';
import { initialDocument } from '../domain/initial';
import { parsePlant } from '../domain/schema';
import type { PlantData } from '../domain/types';
import { buildPlantWorkbook } from './plant-xlsx';

const SHEETS = [
  'Instrucciones',
  'Resumen',
  'Proyecto',
  'Fechas',
  'Cuestionario',
  'Requerimientos',
  'Equipos',
  'Personal y equipos',
  'Tickets técnicos',
  'Supuestos',
  'Checklist',
  'Aprobaciones',
  'Cambios',
  'Listas',
];

const general = {
  name: 'Parque Ficticio Norte',
  location: 'País Inventado, Norte',
  startDate: '2027-01-11',
  projectManager: 'Ana Prueba',
  sponsor: 'Luis Ejemplo',
};

const context = { projectId: 'P-001', author: 'autor.prueba', now: '2027-02-01T10:00:00.000Z' };

function sample(): PlantData {
  const doc = initialDocument();
  doc.info = {
    pid: 'PID-99',
    plantName: '=HYPERLINK("http://invalid","x")',
    capacityMw: 12.5,
    types: ['Solar', 'BESS'],
    modality: 'Parcial (por secciones)',
    sections: 3,
    opsRep: 'Rosa Operaciones',
    epcRep: '+EPC inventado',
    version: '@v1',
  };
  doc.dates.cod = { date: '2027-09-30', deliveredBy: 'Equipo inventado', receivedOn: '2027-01-15' };
  doc.answers = {
    A3: { answer: 'Fibra', detail: '-sin detalle' },
    E3: { answer: '2027-05-01', detail: '2027-05-02' },
  };
  doc.checklist['1.1'] = {
    role: 'Rol inventado',
    name: 'Ana Prueba',
    due: '2027-01-20',
    done: '2027-01-21',
    mark: '☑',
    notes: 'Nota\u0001 con control',
  };
  doc.requirements = [{ ...doc.requirements[0]!, id: 'REQ-001', status: 'Sí', date: '2027-03-01' }];
  doc.equipment = [{ ...doc.equipment[0]!, quantity: 2, copperPorts: 24 }];
  doc.people = [
    {
      name: 'Persona Uno',
      role: 'Técnico',
      origin: null,
      device: 'Laptop',
      sap: '☑',
      prometheus: '☐',
      autodesk: '☐',
      office365: '☑',
      otherAccess: null,
      requiredDate: '2027-04-01',
      status: null,
    },
  ];
  doc.tickets = [
    {
      esferaId: 'T-1',
      date: '2027-02-02',
      requester: 'Ana Prueba',
      reason: 'Abrir puerto',
      ipFrom: null,
      ipTo: null,
      network: 'OT',
      ports: '502',
      info: null,
      status: 'Abierto',
      attendedOn: null,
      assignee: 'Externo',
      vendor: 'Proveedor inventado',
    },
  ];
  doc.assumptions = [{ id: 'S-01', text: 'Supuesto inventado', owner: 'Ana Prueba', reviewDate: null }];
  doc.approvals[0] = { ...doc.approvals[0]!, name: 'Ana Prueba', date: '2027-02-10', signed: '☑' };
  doc.changes = [{ version: 'v2', date: '2027-02-11', description: 'Cambio inventado', approvedBy: 'Luis' }];
  return doc;
}

const load = async (bytes: Uint8Array) => {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(bytes as unknown as ExcelJS.Buffer);
  return wb;
};

const rowOf = (ws: ExcelJS.Worksheet, key: string): number => {
  for (let r = 1; r <= ws.rowCount; r++) if (ws.getCell(r, 1).text.trim() === key) return r;
  throw new Error(`sin fila ${key}`);
};

const validated = (ws: ExcelJS.Worksheet): string[] =>
  Object.keys(
    (ws as unknown as { dataValidations: { model: Record<string, unknown> } }).dataValidations.model,
  ).sort();

const day = (cell: ExcelJS.Cell): string => (cell.value as Date).toISOString().slice(0, 10);

describe('T613: libro del Levantamiento (CA-18)', () => {
  let template: ExcelJS.Workbook;
  let book: ExcelJS.Workbook;
  let bytes: Uint8Array;

  beforeAll(async () => {
    expect(parsePlant(sample()).ok).toBe(true);
    template = await load(readFileSync(path.join(__dirname, 'plant-template.xlsx')));
    bytes = await buildPlantWorkbook(sample(), general, context);
    book = await load(bytes);
  });

  const sheet = (name: string) => book.getWorksheet(name)!;

  it('lleva las 14 hojas de la plantilla en su orden y _meta oculta', () => {
    expect(book.worksheets.map((w) => w.name)).toEqual([...SHEETS, '_meta']);
    expect(sheet('_meta').state).toBe('hidden');
    const meta = Object.fromEntries(
      [2, 3, 4, 5, 6].map((r) => [sheet('_meta').getCell(r, 1).text, sheet('_meta').getCell(r, 2).text]),
    );
    expect(meta).toEqual({
      schemaVersion: '1',
      type: 'plantas-levantamiento',
      projectId: 'P-001',
      author: 'autor.prueba',
      generatedAt: context.now,
    });
  });

  it('«Proyecto» toma los datos generales del proyecto y los de la planta por su rótulo', () => {
    const ws = sheet('Proyecto');
    const value = (label: string) => ws.getCell(rowOf(ws, label), 2);
    for (const { k } of CATALOG.proyecto) expect(() => rowOf(ws, k)).not.toThrow();
    expect(value('Proyecto / PID').value).toBe('Parque Ficticio Norte · PID-99');
    expect(value('Capacidad (MW)').value).toBe(12.5);
    expect(value('Tipo de proyecto').value).toBe('Solar + BESS');
    expect(value('Ubicación (país, departamento, municipio)').value).toBe(general.location);
    expect(day(value('Fecha de inicio del proyecto'))).toBe(general.startDate);
    expect(value('Fecha de inicio del proyecto').numFmt).toMatch(/y/i);
    expect(value('Gerente de Proyecto de Tecnología').value).toBe('Ana Prueba');
    expect(value('Sponsor Ejecutivo').value).toBe('Luis Ejemplo');
  });

  it('nunca escribe texto de la persona como fórmula', () => {
    const ws = sheet('Proyecto');
    const plant = ws.getCell(rowOf(ws, 'Planta'), 2);
    expect(plant.type).toBe(ExcelJS.ValueType.String);
    expect(plant.value).toBe('=HYPERLINK("http://invalid","x")');
    expect(ws.getCell(rowOf(ws, 'Representante EPC'), 2).value).toBe('+EPC inventado');
  });

  it('llena Fechas, Cuestionario, Checklist y las listas en sus columnas', () => {
    const fechas = sheet('Fechas');
    const cod = rowOf(fechas, 'cod');
    expect(day(fechas.getCell(cod, 3))).toBe('2027-09-30');
    expect(fechas.getCell(cod, 3).numFmt).toMatch(/y/i);
    expect(fechas.getCell(cod, 7).value).toBe('Equipo inventado');
    expect(day(fechas.getCell(cod, 8))).toBe('2027-01-15');

    const cuest = sheet('Cuestionario');
    expect(cuest.getCell(rowOf(cuest, 'A3'), 3).value).toBe('Fibra');
    expect(cuest.getCell(rowOf(cuest, 'A3'), 4).value).toBe('-sin detalle');
    expect(day(cuest.getCell(rowOf(cuest, 'E3'), 3))).toBe('2027-05-01');
    expect(day(cuest.getCell(rowOf(cuest, 'E3'), 4))).toBe('2027-05-02');
    expect(cuest.getCell(rowOf(cuest, 'A1'), 3).formula).toContain('Proyecto!');

    const check = sheet('Checklist');
    const item = rowOf(check, '1.1');
    expect(check.getCell(item, 4).value).toBe('Rol inventado');
    expect(check.getCell(item, 8).value).toBe('☑');
    expect(check.getCell(item, 9).value).toBe('Nota con control');

    expect(sheet('Requerimientos').getCell('A6').value).toBe('REQ-001');
    expect(sheet('Requerimientos').getCell('G6').value).toBe('Sí');
    expect(sheet('Requerimientos').getCell('A7').value).toBeNull();
    expect(sheet('Equipos').getCell('D6').value).toBe(2);
    expect(sheet('Equipos').getCell('A7').value).toBeNull();
    expect(sheet('Personal y equipos').getCell('B6').value).toBe('Persona Uno');
    expect(sheet('Personal y equipos').getCell('F6').value).toBe('☑');
    expect(sheet('Personal y equipos').getCell('F7').value).toBe('☐');
    expect(sheet('Tickets técnicos').getCell('B6').value).toBe('T-1');
    expect(sheet('Tickets técnicos').getCell('M6').formula).toContain('Falta');
    expect(sheet('Tickets técnicos').getCell('O6').value).toBe('Proveedor inventado');
    expect(sheet('Supuestos').getCell('A6').value).toBe('S-01');
    expect(sheet('Supuestos').getCell('B6').value).toBe('Supuesto inventado');
    expect(sheet('Aprobaciones').getCell('D6').value).toBe('☑');
    expect(sheet('Cambios').getCell('A6').value).toBe('v2');
    expect(sheet('Listas').getCell('A6').value).toBe(CATALOG.areas[0]);
  });

  it('conserva fórmulas, validaciones, formatos condicionales y paneles fijos', () => {
    for (const name of SHEETS) {
      const before = template.getWorksheet(name)!;
      const after = sheet(name);
      const formulas = (ws: ExcelJS.Worksheet) => {
        const out: string[] = [];
        ws.eachRow((row) =>
          row.eachCell((c) => {
            if (c.type === ExcelJS.ValueType.Formula) out.push(c.address);
          }),
        );
        return out;
      };
      expect(formulas(after), name).toEqual(formulas(before));
      expect(validated(after), name).toEqual(validated(before));
      const cf = (ws: ExcelJS.Worksheet) =>
        (ws as unknown as { conditionalFormattings: { ref: string }[] }).conditionalFormattings.map(
          (f) => f.ref,
        );
      expect(cf(after), name).toEqual(cf(before));
      expect(after.views[0]?.state, name).toBe(before.views[0]?.state);
    }
  });

  it('deja protegidas las hojas sin clave, con las amarillas libres, y bloquea la estructura', async () => {
    const zip = await JSZip.loadAsync(bytes);
    const workbook = await zip.file('xl/workbook.xml')!.async('string');
    expect(workbook).toMatch(/<workbookProtection lockStructure="1"\/>\s*<bookViews>/);
    expect(workbook).not.toContain('_FilterDatabase');
    for (let i = 1; i <= SHEETS.length; i++) {
      const xml = await zip.file(`xl/worksheets/sheet${String(i)}.xml`)!.async('string');
      const protection = /<sheetProtection[^>]*>/.exec(xml)?.[0] ?? '';
      expect(protection).toContain('sheet="1"');
      expect(protection).not.toMatch(/password|hashValue/);
      expect(protection).toContain('formatColumns="0"');
      expect(protection).toContain('formatRows="0"');
    }
    expect(sheet('Proyecto').getCell('B6').protection?.locked).toBe(false);
    expect(sheet('Proyecto').getCell('A6').protection?.locked).not.toBe(false);
  });
});
