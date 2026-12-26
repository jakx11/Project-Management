import { DEFAULT_SCHEDULE_FIELDS } from '../model';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createDeflateRaw, deflateRawSync } from 'node:zlib';
import {
  ANCHOR_LABELS,
  ANNEX_A_PARAMS,
  FACTOR_LABELS,
  WEIGHTED_FACTORS,
  type TeamParams,
} from '../domain/types';
import { LIST_COLUMNS, PARAMS_HEADERS, SHEET_HEADERS } from '../export/format';
import { exportProjectToXlsx, type ExportContext } from '../export/xlsx';
import type { Project, SectionRows } from '../model';
import { emptySchedule } from '../schedule/types';

// Constructor de libros sintéticos para las pruebas del lector del Tablero (T101). Todo es inventado: ningún dato
// de personas ni de proyectos reales. Los libros «app» salen del exportador real; los «original» imitan la
// disposición del libro de los colaboradores (título en la fila 1, encabezado en la fila 4, pesos en la fila 3 de
// Clasificación, anclas con «Ancla: », PC con raya, hoja Archivo posicional, columnas calculadas sin valor guardado).

export type SyntheticProject = Omit<SectionRows, 'schedule' | 'transfer' | 'plant'> & {
  id: string;
  params?: TeamParams;
};

export interface WorkbookSpec {
  /** `original`: libro de colaborador; `app`: exportado (un proyecto); el resto son bytes que no son un libro. */
  layout: 'original' | 'app' | 'broken' | 'empty' | 'other';
  projects: readonly SyntheticProject[];
  /** Responsable: «Archivo» B4 (original) o `_meta` (app). Por defecto uno inventado. */
  author?: string;
  /** Rango de IDs de la hoja «Archivo» (original): ID inicial y final tal como se escriben en las celdas. */
  idRange?: readonly [unknown, unknown];
  /** Hojas que no se escriben (nombre exacto). */
  omitSheets?: readonly string[];
  /** Fila (1-based) del encabezado de las hojas de datos; por defecto 4. */
  headerRow?: number;
  /** Ajustes finales sobre el libro antes de serializarlo. */
  mutate?: (workbook: ExcelJS.Workbook) => void;
}

const GENERATED_AT = '2027-03-02T09:30:00.000Z';

/** Un proyecto sintético completo y clasificable (nivel Estándar, sin anclas altas). */
export function sampleProject(id = 'P-001', overrides: Partial<SyntheticProject> = {}): SyntheticProject {
  return {
    id,
    general: {
      ...DEFAULT_SCHEDULE_FIELDS,
      name: `Proyecto de ejemplo ${id}`,
      businessOwner: 'Área Uno',
      itBusinessPartner: 'Socio Uno',
      projectManager: 'Gerente Uno',
      sponsor: 'Patrocinador Uno',
      location: 'Sede Uno',
      phase: 'Ejecución',
      status: 'Activo',
      startDate: '2027-01-04',
      plannedEndDate: '2027-07-03',
      approvedBudgetUsd: 420_000,
      executedBudgetUsd: 126_000.5,
      scheduleProgressPct: 30,
      pendingDecision: 'Aprobar la prueba',
      statusComment: 'Va en curso',
      projectType: 'Aplicaciones',
    },
    classification: {
      factors: {
        businessImpact: 4,
        techComplexity: 4,
        implementationComplexity: 3,
        dependencies: 3,
        operationalCriticality: 4,
        areasInvolved: 3,
        vendorCount: 3,
        residualRisk: 3,
      },
      techChecklist: null,
      techForced: true,
      anchors: { cyber: 2, ot: 1, regulatory: 2, continuity: 3 },
    },
    controlPoints: [
      {
        n: 1,
        plannedDate: '2027-01-04',
        actualDate: '2027-01-05',
        decision: 'Aprobar',
        approver: 'Aprobador Uno',
        cyberOtConformity: 'No aplica',
        notes: null,
      },
      {
        n: 2,
        plannedDate: '2027-01-25',
        actualDate: null,
        decision: 'Pendiente',
        approver: null,
        cyberOtConformity: 'Pendiente',
        notes: 'Falta una firma',
      },
    ],
    milestones: [
      {
        milestoneId: 'H-01',
        name: 'Arranque',
        owner: 'Gerente Uno',
        date: '2027-01-04',
        acceptanceCriteria: 'Acta firmada',
        status: 'Completado',
      },
      {
        milestoneId: 'H-02',
        name: 'Entrega parcial',
        owner: 'Gerente Uno',
        date: '2027-04-20',
        acceptanceCriteria: null,
        status: 'Atención',
      },
    ],
    raid: [
      {
        itemId: 'R-01',
        type: 'Riesgo',
        description: 'Retraso de un proveedor',
        probability: 3,
        impact: 4,
        affectedAnchor: null,
        owner: 'Gerente Uno',
        mitigation: 'Seguimiento semanal',
        triggerEvent: 'Atraso de dos semanas',
        contingency: 'Usar inventario',
        reviewDate: '2027-03-01',
        status: 'Abierto',
      },
      {
        itemId: 'R-02',
        type: 'Dependencia',
        description: 'Ventana de mantenimiento',
        probability: 2,
        impact: 2,
        affectedAnchor: 'ot',
        owner: null,
        mitigation: null,
        triggerEvent: null,
        contingency: null,
        reviewDate: null,
        status: 'En mitigación',
      },
    ],
    tests: [
      {
        testId: 'T-01',
        name: 'Prueba de humo',
        result: 'Pasa',
        severity: 'Media',
        comment: null,
        scheduledDate: null,
        executedDate: null,
      },
      {
        testId: 'T-02',
        name: 'Prueba de carga',
        result: 'No pasa',
        severity: 'Alta',
        comment: 'Revisar',
        scheduledDate: null,
        executedDate: null,
      },
    ],
    benefits: [
      {
        name: 'Menos reprocesos',
        type: 'Reducción de ineficiencias',
        kpi: 'Reprocesos por mes',
        baseline: 100,
        target: 40,
        measurementDate: '2027-12-01',
        actual: 70,
        status: 'En medición',
      },
    ],
    ...overrides,
  };
}

const toDate = (iso: string | null): Date | null => (iso === null ? null : new Date(`${iso}T00:00:00.000Z`));

type Raw = string | number | boolean | Date | null;
const DATE_FORMAT = 'dd/mm/yyyy';

function putRow(ws: ExcelJS.Worksheet, rowNumber: number, values: readonly Raw[]): void {
  values.forEach((value, i) => {
    if (value === null) return;
    const cell = ws.getCell(rowNumber, i + 1);
    cell.value = value;
    if (value instanceof Date) cell.numFmt = DATE_FORMAT;
  });
}

/** Título en la fila 1 y el encabezado en `headerRow`; devuelve la primera fila de datos. */
function startSheet(
  wb: ExcelJS.Workbook,
  name: string,
  headers: readonly string[],
  headerRow: number,
): number {
  const ws = wb.addWorksheet(name);
  ws.getCell(1, 1).value = `Libro sintético — ${name}`;
  putRow(ws, headerRow, headers);
  return headerRow + 1;
}

const withoutApp = (headers: readonly string[]): string[] =>
  headers.filter((h) => h !== 'Patrocinador' && h !== 'Ubicación' && h !== 'Origen del % de avance');

const LEGACY_HEADERS: Record<string, string> = {
  'Inicio planificado del proyecto': 'Fecha de inicio',
  'Fin planificado del proyecto': 'Fecha fin planificada',
};

/** Proyectos del original: «Nivel de gobierno» (17) y «Tipo de proyecto» (18) al revés que en la app. */
const originalProjectHeaders = (): string[] => {
  const h = withoutApp(SHEET_HEADERS.Proyectos);
  const level = h.indexOf('Nivel de gobierno');
  const type = h.indexOf('Tipo de proyecto');
  [h[level], h[type]] = [h[type] ?? '', h[level] ?? ''];
  // El libro original conserva los nombres de fecha anteriores a la 2.3 (alias del lector, CR-14).
  return h.map((name) => LEGACY_HEADERS[name] ?? name);
};

const ANCHOR_HEADERS = Object.values(ANCHOR_LABELS);
const originalClassificationHeaders = (): string[] =>
  SHEET_HEADERS.Clasificación.filter((h) => h !== 'Lista de complejidad tecnológica').map((h) =>
    ANCHOR_HEADERS.includes(h) ? `Ancla: ${h}` : h,
  );
const originalPcName = (name: string): string => name.replace(/^(PC\d) /, '$1 – ');

function writeOriginal(spec: WorkbookSpec, wb: ExcelJS.Workbook): void {
  const row = spec.headerRow ?? 4;
  const skip = new Set(spec.omitSheets ?? []);
  const sheet = (
    name: string,
    headers: readonly string[],
  ): { ws: ExcelJS.Worksheet; first: number } | null => {
    if (skip.has(name)) return null;
    const first = startSheet(wb, name, headers, row);
    return { ws: wb.getWorksheet(name) as ExcelJS.Worksheet, first };
  };
  const params = spec.projects[0]?.params ?? ANNEX_A_PARAMS;

  if (!skip.has('Instrucciones'))
    wb.addWorksheet('Instrucciones').getCell(1, 1).value = 'Instrucciones de uso';
  if (!skip.has('Parámetros')) {
    const ws = wb.addWorksheet('Parámetros');
    ws.getCell(1, 1).value = 'Parámetros de calificación';
    putRow(ws, 12, [
      null,
      PARAMS_HEADERS.budget[0],
      PARAMS_HEADERS.budget[1],
      PARAMS_HEADERS.budget[2],
      null,
    ]);
    ws.getCell(12, 6).value = PARAMS_HEADERS.duration[0];
    ws.getCell(12, 7).value = PARAMS_HEADERS.duration[1];
    params.budgetRanges.forEach((limit, i) => {
      ws.getCell(13 + i, 2).value = i + 1;
      ws.getCell(13 + i, 3).value = limit;
    });
    params.durationRanges.forEach((limit, i) => {
      ws.getCell(13 + i, 6).value = i + 1;
      ws.getCell(13 + i, 7).value = limit;
    });
  }

  const projects = sheet('Proyectos', originalProjectHeaders());
  if (projects !== null) {
    spec.projects.forEach((p, i) => {
      const g = p.general;
      const byName: Record<string, Raw> = {
        'ID proyecto': p.id,
        Proyecto: g.name,
        'Dueño del negocio': g.businessOwner,
        'Socio de negocio de TI': g.itBusinessPartner,
        'Gerente de proyecto': g.projectManager,
        'Fase actual': g.phase,
        'Estado del proyecto': g.status,
        'Fecha de inicio': toDate(g.startDate),
        'Fecha fin planificada': toDate(g.plannedEndDate),
        'Presupuesto aprobado (USD)': g.approvedBudgetUsd,
        'Presupuesto ejecutado (USD)': g.executedBudgetUsd,
        '% avance del cronograma': g.scheduleProgressPct === null ? null : g.scheduleProgressPct / 100,
        'Decisión pendiente': g.pendingDecision,
        'Comentario de estado': g.statusComment,
        'Tipo de proyecto': g.projectType,
      };
      putRow(
        projects.ws,
        projects.first + i,
        originalProjectHeaders().map((h) => byName[h] ?? null),
      );
    });
  }

  const classification = sheet('Clasificación', originalClassificationHeaders());
  if (classification !== null) {
    const headers = originalClassificationHeaders();
    // Fila 3: pesos (fracción) bajo cada uno de los 10 factores.
    WEIGHTED_FACTORS.forEach((factor) => {
      const col = headers.indexOf(FACTOR_LABELS[factor]) + 1;
      classification.ws.getCell(row - 1, col).value = params.weights[factor] / 100;
    });
    spec.projects.forEach((p, i) => {
      const c = p.classification;
      const f = c.factors;
      const byName: Record<string, Raw> = {
        'ID proyecto': p.id,
        'Impacto al negocio': f.businessImpact,
        'Complejidad tecnológica': f.techComplexity,
        'Complejidad de implementación': f.implementationComplexity,
        Dependencias: f.dependencies,
        'Criticidad operacional': f.operationalCriticality,
        'Número de áreas involucradas': f.areasInvolved,
        'Número de proveedores': f.vendorCount,
        'Riesgo residual general': f.residualRisk,
        'Ancla: Ciberseguridad': c.anchors.cyber,
        'Ancla: Impacto OT': c.anchors.ot,
        'Ancla: Impacto regulatorio': c.anchors.regulatory,
        'Ancla: Continuidad de negocio': c.anchors.continuity,
      };
      putRow(
        classification.ws,
        classification.first + i,
        headers.map((h) => byName[h] ?? null),
      );
    });
  }

  const pcs = sheet('Puntos de Control', SHEET_HEADERS['Puntos de Control']);
  if (pcs !== null) {
    const names = LIST_COLUMNS.find((c) => c.header === 'Punto de Control')?.values ?? [];
    let r = pcs.first;
    for (const p of spec.projects) {
      for (const cp of p.controlPoints) {
        const byName: Record<string, Raw> = {
          'ID proyecto': p.id,
          'Punto de Control': originalPcName(names[cp.n - 1] ?? `PC${String(cp.n)}`),
          'Fecha planificada': toDate(cp.plannedDate),
          'Fecha real': toDate(cp.actualDate),
          Decisión: cp.decision,
          'Quién aprueba': cp.approver,
          'Conformidad Ciber/OT': cp.cyberOtConformity,
          'Condiciones u observaciones': cp.notes,
        };
        putRow(
          pcs.ws,
          r++,
          SHEET_HEADERS['Puntos de Control'].map((h) => byName[h] ?? null),
        );
      }
    }
  }

  // El libro original no tiene la columna «Origen» (la sumó la v2 del Excel exportado).
  const milestones = sheet(
    'Hitos',
    SHEET_HEADERS.Hitos.filter((h) => h !== 'Origen'),
  );
  if (milestones !== null) {
    let r = milestones.first;
    for (const p of spec.projects)
      for (const m of p.milestones)
        putRow(milestones.ws, r++, [
          p.id,
          null,
          m.milestoneId,
          m.name,
          m.owner,
          toDate(m.date),
          m.acceptanceCriteria,
          m.status,
        ]);
  }

  const raidHeaders = SHEET_HEADERS.RAID.filter((h) => h !== 'Ancla afectada');
  const raid = sheet('RAID', raidHeaders);
  if (raid !== null) {
    let r = raid.first;
    for (const p of spec.projects)
      for (const x of p.raid) {
        const byName: Record<string, Raw> = {
          'ID proyecto': p.id,
          ID: x.itemId,
          Tipo: x.type,
          Descripción: x.description,
          'Probabilidad (1-5)': x.probability,
          'Impacto (1-5)': x.impact,
          Responsable: x.owner,
          Mitigación: x.mitigation,
          Disparador: x.triggerEvent,
          Contingencia: x.contingency,
          'Fecha de revisión': toDate(x.reviewDate),
          Estado: x.status,
        };
        putRow(
          raid.ws,
          r++,
          raidHeaders.map((h) => byName[h] ?? null),
        );
      }
  }

  const tests = sheet('Pruebas', SHEET_HEADERS.Pruebas);
  if (tests !== null) {
    let r = tests.first;
    for (const p of spec.projects)
      for (const t of p.tests)
        putRow(tests.ws, r++, [p.id, null, t.testId, t.name, t.result, t.severity, t.comment]);
  }

  const benefits = sheet('Beneficios', SHEET_HEADERS.Beneficios);
  if (benefits !== null) {
    let r = benefits.first;
    for (const p of spec.projects)
      for (const b of p.benefits)
        putRow(benefits.ws, r++, [
          p.id,
          null,
          b.name,
          b.type,
          b.kpi,
          b.baseline,
          b.target,
          toDate(b.measurementDate),
          b.actual,
          null,
          b.status,
        ]);
  }

  if (!skip.has('Archivo')) {
    const ws = wb.addWorksheet('Archivo');
    ws.getCell(1, 1).value = 'Archivo';
    putRow(ws, 3, ['Dato', 'Valor', 'Nota']);
    const [first, last] = spec.idRange ?? [null, null];
    ws.getCell(4, 1).value = 'Responsable del archivo';
    ws.getCell(4, 2).value = spec.author ?? 'Responsable Uno';
    ws.getCell(5, 1).value = 'ID inicial';
    ws.getCell(6, 1).value = 'ID final';
    if (first !== null && first !== undefined) ws.getCell(5, 2).value = first as ExcelJS.CellValue;
    if (last !== null && last !== undefined) ws.getCell(6, 2).value = last as ExcelJS.CellValue;
  }
  if (!skip.has('Listas')) wb.addWorksheet('Listas').getCell(1, 1).value = 'Listas de valores permitidos';
}

/** Exporta un proyecto con el exportador real de la app y devuelve los bytes del libro. */
async function writeApp(spec: WorkbookSpec): Promise<Buffer> {
  const [first, ...rest] = spec.projects;
  if (first === undefined || rest.length > 0) throw new Error('el libro «app» lleva exactamente un proyecto');
  const params = first.params ?? ANNEX_A_PARAMS;
  const { id, params: _params, ...data } = first;
  void _params;
  const project: Project = {
    id,
    ...data,
    schedule: emptySchedule(),
    transfer: null,
    plant: null,
    publicationStatus: 'Publicado',
    lastPublishedAt: null,
    paramsSnapshot: params,
    lastLevel: null,
    createdAt: GENERATED_AT,
    updatedAt: GENERATED_AT,
  };
  const context: ExportContext = {
    currentParams: params,
    paramsSource: 'equipo',
    author: spec.author ?? 'persona.uno',
    generatedAt: GENERATED_AT,
  };
  const dir = mkdtempSync(path.join(tmpdir(), 'pulse-portfolio-'));
  try {
    const dest = path.join(dir, `${id}.xlsx`);
    const result = await exportProjectToXlsx(project, context, dest);
    if (!result.ok) throw new Error('no se pudo exportar el libro de prueba');
    return readFileSync(dest);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

async function reserialize(bytes: Buffer, spec: WorkbookSpec): Promise<Buffer> {
  const skip = new Set(spec.omitSheets ?? []);
  if (skip.size === 0 && spec.mutate === undefined) return bytes;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(bytes as never);
  for (const name of skip) {
    const ws = wb.getWorksheet(name);
    if (ws !== undefined) wb.removeWorksheet(ws.id);
  }
  spec.mutate?.(wb);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** Libro sintético o bytes inservibles, según `layout`. */
export async function buildWorkbook(spec: WorkbookSpec): Promise<Buffer> {
  switch (spec.layout) {
    case 'empty':
      return Buffer.alloc(0);
    case 'other':
      return Buffer.from('Esto es texto plano, no un libro de Excel.\r\nid,nombre\r\n1,algo\r\n', 'utf8');
    case 'broken': {
      // Un libro válido cortado a la mitad: empieza como zip y no se puede leer.
      const good = await buildWorkbook({ ...spec, layout: 'original' });
      return good.subarray(0, Math.floor(good.length / 2));
    }
    case 'app':
      return reserialize(await writeApp(spec), spec);
    case 'original': {
      const wb = new ExcelJS.Workbook();
      writeOriginal(spec, wb);
      spec.mutate?.(wb);
      return Buffer.from(await wb.xlsx.writeBuffer());
    }
  }
}

/** Contenedor OLE (firma `D0 CF 11 E0 A1 B1 1A E1`): así se guarda un .xlsx con contraseña. */
export const encryptedWorkbook = (): Buffer =>
  Buffer.concat([Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]), Buffer.alloc(504)]);

/** Zip válido con una parte de `megabytes` MB de ceros: pesa muy poco comprimido y mucho al descomprimir. */
export async function zipBomb(megabytes: number): Promise<Buffer> {
  const zip = new JSZip();
  zip.file('xl/sharedStrings.xml', Buffer.alloc(megabytes * 1024 * 1024));
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 9 } });
}

/** Libro válido sin ninguna hoja. */
export async function workbookWithoutSheets(): Promise<Buffer> {
  return Buffer.from(await new ExcelJS.Workbook().xlsx.writeBuffer());
}

/** Libro válido con hojas de nombre dado (vacías): para «sin hoja Proyectos». */
export async function workbookWithSheets(...names: string[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  for (const name of names) wb.addWorksheet(name).getCell(1, 1).value = 'x';
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** Una hoja con encabezado válido y `rows` filas de relleno, para los topes de filas y de proyectos. */
export async function bigSheetWorkbook(rows: number): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Proyectos');
  ws.getCell(1, 1).value = 'ID proyecto';
  ws.getCell(1, 2).value = 'Proyecto';
  for (let i = 0; i < rows; i++) {
    ws.getCell(i + 2, 1).value = `P-${String(i + 1).padStart(4, '0')}`;
    ws.getCell(i + 2, 2).value = `Proyecto ${String(i + 1)}`;
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}

// ------------------------------------------------------------------------------------- zips hostiles (H1/H2)

/** Parte de un zip armado a mano: o bien datos (se comprimen), o bien bytes ya comprimidos con tamaño declarado. */
export interface RawPart {
  name: string;
  data?: Buffer;
  /** Bytes ya comprimidos (deflate crudo); con `declared`, el tamaño que dirá el zip aunque mienta. */
  deflated?: Buffer;
  declared?: number;
}

/** Zip escrito a mano: permite declarar en los dos directorios (local y central) un tamaño distinto del real. */
export function rawZip(parts: RawPart[]): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const part of parts) {
    const name = Buffer.from(part.name);
    const body = part.deflated ?? deflateRawSync(part.data ?? Buffer.alloc(0));
    const size = part.declared ?? part.data?.length ?? 0;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt32LE(0, 14); // crc (jszip no lo comprueba por defecto)
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(size, 22);
    local.writeUInt16LE(name.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(body.length, 20);
    central.writeUInt32LE(size, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, name, body);
    centrals.push(central, name);
    offset += local.length + name.length + body.length;
  }
  const directory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(parts.length, 8);
  end.writeUInt16LE(parts.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

/** `megabytes` MiB de ceros comprimidos en flujo (sin reservar los ceros enteros): pesa unos KB. */
export async function deflatedZeros(megabytes: number): Promise<Buffer> {
  const deflate = createDeflateRaw({ level: 9 });
  const chunks: Buffer[] = [];
  deflate.on('data', (c: Buffer) => chunks.push(c));
  const done = new Promise<void>((resolve) => deflate.on('end', resolve));
  const zeros = Buffer.alloc(1024 * 1024);
  for (let i = 0; i < megabytes; i++) {
    if (!deflate.write(zeros)) await new Promise((r) => deflate.once('drain', r));
  }
  deflate.end();
  await done;
  return Buffer.concat(chunks);
}

// ------------------------------------------------------------------------------- libros de importación (T204)

/** Un libro con su nombre de archivo: la extensión decide `.xlsm`/`.xls` en el lector. */
export interface ImportBook {
  name: string;
  bytes: Buffer;
}

export type ImportBookName =
  | 'severalProjects'
  | 'repeatedAndBlankIds'
  | 'sameNameBenefits'
  | 'suggestedApprovers'
  | 'customParams'
  | 'xlsm'
  | 'xls'
  | 'damaged'
  | 'tooBig'
  | 'invalidProjectId'
  | 'noProjects'
  | 'unclassifiedNoDates';

/** Pesos del Anexo A con 3 puntos pasados de Presupuesto a Impacto al negocio (siguen sumando 100). */
const IMPORT_CUSTOM_PARAMS: TeamParams = {
  weights: { ...ANNEX_A_PARAMS.weights, businessImpact: 18, budget: 9 },
  budgetRanges: [100_000, 200_000, 300_000, 400_000],
  durationRanges: [1, 2, 3, 4],
};

/** Los pesos de `customParams` como los entrega el lector: fracción, en el orden del Anexo B. */
export const IMPORT_CUSTOM_WEIGHTS: number[] = WEIGHTED_FACTORS.map(
  (f) => IMPORT_CUSTOM_PARAMS.weights[f] / 100,
);

const original =
  (projects: readonly SyntheticProject[], name = 'PULSE_Importacion.xlsx') =>
  async (): Promise<ImportBook> => ({
    name,
    bytes: await buildWorkbook({ layout: 'original', projects, author: 'Responsable Uno', idRange: [1, 99] }),
  });

const base = sampleProject('P-001');
const firstMilestone = base.milestones[0];
const secondMilestone = base.milestones[1];
const firstRaid = base.raid[0];
const firstTest = base.tests[0];
const firstBenefit = base.benefits[0];
if (!firstMilestone || !secondMilestone || !firstRaid || !firstTest || !firstBenefit) {
  throw new Error('sampleProject cambió: faltan elementos de ejemplo');
}

const controlPoint = (
  n: SyntheticProject['controlPoints'][number]['n'],
  over: Partial<SyntheticProject['controlPoints'][number]>,
): SyntheticProject['controlPoints'][number] => ({
  n,
  plannedDate: null,
  actualDate: null,
  decision: 'Pendiente',
  approver: null,
  cyberOtConformity: 'No aplica',
  notes: null,
  ...over,
});

/** Libros sintéticos para la importación (T204). Todo inventado; cada uno lo relee `readWorkbook`. */
export const importBooks: Record<ImportBookName, () => Promise<ImportBook>> = {
  severalProjects: original([
    sampleProject('P-010'),
    sampleProject('P-011', { general: { ...base.general, name: 'Proyecto cerrado', status: 'Cerrado' } }),
    sampleProject('P-012', { general: { ...base.general, name: 'Proyecto en pausa', status: 'En pausa' } }),
  ]),

  repeatedAndBlankIds: original([
    sampleProject('P-001', {
      milestones: [
        firstMilestone,
        { ...firstMilestone, name: 'Arranque repetido' },
        { ...firstMilestone, milestoneId: null, name: 'Hito sin ID' },
        secondMilestone,
      ],
      raid: [
        firstRaid,
        { ...firstRaid, description: 'Riesgo repetido' },
        { ...firstRaid, itemId: null, description: 'Riesgo sin ID' },
      ],
      tests: [
        firstTest,
        { ...firstTest, name: 'Prueba repetida' },
        { ...firstTest, testId: null, name: 'Prueba sin ID' },
      ],
    }),
  ]),

  sameNameBenefits: original([
    sampleProject('P-001', {
      benefits: [
        { ...firstBenefit, name: 'Ahorro de energía' },
        { ...firstBenefit, name: 'ahorro de energia.', target: 30 },
      ],
    }),
  ]),

  suggestedApprovers: original([
    sampleProject('P-001', {
      // Anclas en 5: con Estándar, la app sugiere « + Comité Directivo» en PC3 y PC5.
      classification: { ...base.classification, anchors: { cyber: 5, ot: 1, regulatory: 1, continuity: 1 } },
      controlPoints: [
        controlPoint(1, {
          plannedDate: '2027-01-04',
          actualDate: '2027-01-05',
          decision: 'Aprobar',
          approver: 'Patrocinador + TI',
        }),
        controlPoint(3, {
          plannedDate: '2027-02-01',
          actualDate: '2027-02-03',
          decision: 'Aprobar',
          approver: 'Patrocinador + Comité Directivo',
        }),
        // PC parcial: solo la fecha planificada.
        controlPoint(4, { plannedDate: '2027-03-01' }),
        controlPoint(5, {
          plannedDate: '2027-04-01',
          approver: 'Operaciones + Patrocinador + Comité Directivo',
        }),
      ],
    }),
  ]),

  customParams: original([sampleProject('P-001', { params: IMPORT_CUSTOM_PARAMS })]),

  xlsm: original([sampleProject('P-001')], 'PULSE_Importacion.xlsm'),
  xls: original([sampleProject('P-001')], 'PULSE_Importacion.xls'),

  damaged: async () => ({
    name: 'PULSE_Importacion.xlsx',
    bytes: await buildWorkbook({ layout: 'broken', projects: [sampleProject('P-001')] }),
  }),

  /** Un byte más que el tope de 10 MB, con la firma de un zip para que el motivo sea el tamaño. */
  tooBig: () => {
    const bytes = Buffer.alloc(10 * 1024 * 1024 + 1);
    bytes.set([0x50, 0x4b, 0x03, 0x04]);
    return Promise.resolve({ name: 'PULSE_Importacion.xlsx', bytes });
  },

  invalidProjectId: original([
    sampleProject('P-020', { general: { ...base.general, name: 'Proyecto válido' } }),
    sampleProject('PROY-7', { general: { ...base.general, name: 'Proyecto con ID inválido' } }),
  ]),

  noProjects: original([]),

  unclassifiedNoDates: original([
    sampleProject('P-030', {
      general: { ...base.general, startDate: null, plannedEndDate: null },
      classification: {
        factors: {
          businessImpact: null,
          techComplexity: null,
          implementationComplexity: null,
          dependencies: null,
          operationalCriticality: null,
          areasInvolved: null,
          vendorCount: null,
          residualRisk: null,
        },
        techChecklist: null,
        techForced: false,
        anchors: { cyber: null, ot: null, regulatory: null, continuity: null },
      },
    }),
  ]),
};

/** Las partes de un libro válido, para armar variantes hostiles. */
export async function workbookParts(): Promise<RawPart[]> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Proyectos');
  ws.addRow(['ID proyecto', 'Proyecto']);
  ws.addRow(['P-1', 'x']);
  const zip = await JSZip.loadAsync(Buffer.from(await wb.xlsx.writeBuffer()));
  const parts: RawPart[] = [];
  for (const [name, entry] of Object.entries(zip.files)) {
    if (!entry.dir) parts.push({ name, data: Buffer.from(await entry.async('nodebuffer')) });
  }
  return parts;
}
