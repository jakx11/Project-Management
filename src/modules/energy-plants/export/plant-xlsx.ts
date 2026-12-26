import ExcelJS from 'exceljs';
import type { PlantDocument } from '../../../shared/plant/types';
import { addMetaSheet } from '../../../shared/xlsx/meta';
import { CATALOG } from '../domain/catalog';
import { LIMITS } from '../domain/schema';
import type { Mark, PlantData } from '../domain/types';
import { writeProtected } from './excel-fixes';
import template from './plant-template.xlsx?base64';

// «Exportar a Excel» de una planta (CA-18): la plantilla oficial llenada celda a celda con la misma asignación del
// dashboard de referencia. Los textos se escriben siempre como texto, nunca como fórmula.

export const PLANT_META_TYPE = 'plantas-levantamiento';

/** Los datos generales del proyecto que la hoja «Proyecto» repite (un solo dato, CA-24). */
export interface PlantExportGeneral {
  name: string;
  location: string | null;
  startDate: string | null;
  projectManager: string | null;
  sponsor: string | null;
}

export interface PlantExportContext {
  projectId: string;
  author: string;
  now: string;
}

/** Primera fila de datos de cada hoja de la plantilla. */
const FIRST = 6;

type Value = string | number | Date | null | undefined;

const day = (iso: string | null | undefined): Value =>
  iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T00:00:00.000Z`) : iso;

const set = (ws: ExcelJS.Worksheet, row: number, column: number, value: Value): void => {
  const cell = ws.getCell(row, column);
  cell.value = value === '' || value === undefined ? null : value;
  // Una celda de captura sin formato de fecha mostraría el número de serie. El estilo se copia: es compartido.
  if (value instanceof Date && !/y/i.test(cell.numFmt ?? ''))
    cell.style = { ...cell.style, numFmt: 'yyyy-mm-dd' };
};

const fill = (ws: ExcelJS.Worksheet, row: number, from: number, values: readonly Value[]): void => {
  values.forEach((value, i) => {
    set(ws, row, from + i, value);
  });
};

const keyAt = (ws: ExcelJS.Worksheet, row: number): string => ws.getCell(row, 1).text.trim();

/** Filas cuya columna A es una clave conocida (hasta el final de la hoja). */
function byKey(ws: ExcelJS.Worksheet, write: (key: string, row: number) => void): void {
  for (let r = FIRST; r <= ws.rowCount; r++) {
    const key = keyAt(ws, r);
    if (key !== '') write(key, r);
  }
}

/** Una fila por elemento en las filas fijas de la plantilla; las que sobran se vacían. */
function list<T>(max: number, items: readonly T[], write: (item: T | undefined, row: number) => void): void {
  for (let i = 0; i < max; i++) write(items[i], FIRST + i);
}

const blanks = (n: number): null[] => Array.from<null>({ length: n }).fill(null);

function need(wb: ExcelJS.Workbook, name: string): ExcelJS.Worksheet {
  const ws = wb.getWorksheet(name);
  if (ws === undefined) throw new Error(`Falta la hoja «${name}» en la plantilla.`);
  return ws;
}

function fillProject(ws: ExcelJS.Worksheet, doc: PlantData, general: PlantExportGeneral): void {
  const { info } = doc;
  const values: Record<string, Value> = {
    'Proyecto / PID': [general.name, info.pid].filter(Boolean).join(' · '),
    Planta: info.plantName,
    'Capacidad (MW)': info.capacityMw,
    'Tipo de proyecto': info.types.join(' + '),
    'Modalidad de entrega': info.modality,
    'N.º de secciones (si la entrega es parcial)': info.sections,
    'Ubicación (país, departamento, municipio)': general.location,
    'Inicio planificado del proyecto': day(general.startDate),
    'Gerente de Proyecto de Tecnología': general.projectManager,
    'Sponsor Ejecutivo': general.sponsor,
    'Representante de Operaciones': info.opsRep,
    'Representante EPC': info.epcRep,
    'Versión y fecha': info.version,
  };
  byKey(ws, (label, r) => {
    if (label in values) set(ws, r, 2, values[label]);
  });
}

/** Preguntas que se escriben: las de «Proyecto» y los conteos son fórmulas de la plantilla. */
const questions = new Map(
  CATALOG.cuest
    .flatMap((block) => block.preguntas)
    .filter((q) => q.kind !== 'proy' && q.kind !== 'pers')
    .map((q) => [q.id, q.kind]),
);

function fillQuestions(ws: ExcelJS.Worksheet, doc: PlantData): void {
  byKey(ws, (id, r) => {
    const kind = questions.get(id);
    if (kind === undefined) return;
    const answer = doc.answers[id];
    // E3 son dos fechas (PMU y RTU).
    const read = kind === 'f2' ? day : (text: string | null | undefined): Value => text;
    fill(ws, r, 3, [read(answer?.answer), read(answer?.detail)]);
  });
}

function fillChecklist(ws: ExcelJS.Worksheet, doc: PlantData): void {
  byKey(ws, (id, r) => {
    const item = doc.checklist[id];
    if (item === undefined) return;
    fill(ws, r, 4, [item.role, item.name, day(item.due), day(item.done), item.mark, item.notes]);
  });
}

function fillLists(wb: ExcelJS.Workbook, doc: PlantData): void {
  const areas = need(wb, 'Listas');
  list(LIMITS.areas, doc.areas, (area, r) => {
    set(areas, r, 1, area);
  });

  const requirements = need(wb, 'Requerimientos');
  list(LIMITS.requirements, doc.requirements, (q, r) => {
    const trace: Mark[] = q?.trace ?? [];
    fill(
      requirements,
      r,
      1,
      q === undefined
        ? blanks(16)
        : [
            q.id,
            q.area,
            q.text,
            q.origin,
            q.priority,
            q.verification,
            q.status,
            q.owner,
            day(q.date),
            ...trace,
            q.evidence,
            q.notes,
          ],
    );
  });

  const equipment = need(wb, 'Equipos');
  list(LIMITS.equipment, doc.equipment, (e, r) => {
    fill(
      equipment,
      r,
      1,
      e === undefined
        ? blanks(15)
        : [
            e.id,
            e.type,
            e.location,
            e.quantity,
            e.capacity,
            e.brand,
            e.copperPorts,
            e.fiberPorts,
            e.poe,
            e.redundancy,
            e.shared,
            e.provider,
            e.status,
            e.description,
            e.notes,
          ],
    );
  });

  const people = need(wb, 'Personal y equipos');
  list(LIMITS.people, doc.people, (p, r) => {
    // La columna A es el número de fila de la plantilla.
    fill(
      people,
      r,
      2,
      p === undefined
        ? [...blanks(4), '☐', '☐', '☐', '☐', ...blanks(3)]
        : [
            p.name,
            p.role,
            p.origin,
            p.device,
            p.sap,
            p.prometheus,
            p.autodesk,
            p.office365,
            p.otherAccess,
            day(p.requiredDate),
            p.status,
          ],
    );
  });

  const tickets = need(wb, 'Tickets técnicos');
  list(LIMITS.tickets, doc.tickets, (t, r) => {
    fill(
      tickets,
      r,
      2,
      t === undefined
        ? blanks(11)
        : [
            t.esferaId,
            day(t.date),
            t.requester,
            t.reason,
            t.ipFrom,
            t.ipTo,
            t.network,
            t.ports,
            t.info,
            t.status,
            day(t.attendedOn),
          ],
    );
    // La columna M («¿Completo?») es fórmula.
    fill(tickets, r, 14, [t?.assignee, t?.assignee === 'Externo' ? t.vendor : null]);
  });

  const assumptions = need(wb, 'Supuestos');
  list(LIMITS.assumptions, doc.assumptions, (a, r) => {
    if (a?.id) set(assumptions, r, 1, a.id);
    fill(assumptions, r, 2, [a?.text, a?.owner, day(a?.reviewDate)]);
  });

  const approvals = need(wb, 'Aprobaciones');
  list(LIMITS.approvals, doc.approvals, (a, r) => {
    fill(approvals, r, 1, [a?.role, a?.name, day(a?.date), a?.signed]);
  });

  const changes = need(wb, 'Cambios');
  list(LIMITS.changes, doc.changes, (c, r) => {
    fill(changes, r, 1, [c?.version, day(c?.date), c?.description, c?.approvedBy]);
  });
}

export async function buildPlantWorkbook(
  document: PlantDocument,
  general: PlantExportGeneral,
  context: PlantExportContext,
): Promise<Uint8Array> {
  const doc = document as PlantData;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(Buffer.from(template, 'base64') as unknown as ExcelJS.Buffer);
  wb.modified = new Date(context.now);

  fillProject(need(wb, 'Proyecto'), doc, general);
  const dates = need(wb, 'Fechas');
  byKey(dates, (key, r) => {
    const entry = (doc.dates as Record<string, PlantData['dates']['cod'] | undefined>)[key];
    if (entry === undefined) return;
    set(dates, r, 3, day(entry.date));
    fill(dates, r, 7, [entry.deliveredBy, day(entry.receivedOn)]);
  });
  fillQuestions(need(wb, 'Cuestionario'), doc);
  fillChecklist(need(wb, 'Checklist'), doc);
  fillLists(wb, doc);

  addMetaSheet(wb, {
    schemaVersion: '1',
    type: PLANT_META_TYPE,
    projectId: context.projectId,
    author: context.author,
    generatedAt: context.now,
  });
  return writeProtected(wb);
}
