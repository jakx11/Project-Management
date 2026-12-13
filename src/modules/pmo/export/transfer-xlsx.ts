import ExcelJS from 'exceljs';
import type { Project } from '../model';
import { summarize, DUE_SOON_DAYS } from '../transfer/summary';
import type { IsoDay, TransferData, TransferSummary } from '../transfer/types';
import { COLORS, FONTS, ROW_HEIGHTS } from './style';
import { argb, border, columnLetter, fillOf, fontOf, headerCell } from './style-apply';
import {
  TINTS,
  addCloseRules,
  addContractRules,
  addDeliveryRules,
  addPackageRules,
  addPhaseRules,
  addPunchRules,
  addSummaryRules,
  type Extent,
} from './transfer-xlsx-rules';

// Libro 27 exportado (T424; `02-DOCS/wiki/pmo/formato-excel-transferencia.md`, pmo-transferencia v1): un libro
// aparte por proyecto, solo valores. Lo calculado sale de `summarize`; el libro no se importa de vuelta.

export interface TransferExportContext {
  /** «Hoy» (fecha local, reloj inyectado): el corte de los vencimientos. */
  today: IsoDay;
  author: string;
  /** Fecha y hora ISO de la exportación. */
  now: string;
}

const META_TYPE = 'pmo-transferencia';
const SCHEMA_VERSION = '1';
const HEADER_ROW = 5;
const FIRST_ROW = 6;
/** Filas con que viene el libro 27: validaciones y formato cubren al menos estas. */
const MIN_ROWS = { package: 85, punch: 65, contracts: 65, phases: 17, groups: 17 } as const;
const BAR_LENGTH = 20;
const TYPES = [
  'Analítica',
  'Redes OT',
  'Tecnología e innovación',
  'Aplicaciones',
  'Telecomunicaciones',
  'Oficina de proyectos',
  'Infraestructura',
  'Servicios TI',
  'Ciberseguridad',
  'Presupuesto',
  'Gerencia de sistemas',
  'Otros',
] as const;

type Value =
  null | string | number | { date: IsoDay } | { pct: number } | { usd: number } | { change: number };
type Row = Value[];
type Kind = 'capture' | 'fixed' | 'calc';

interface Column {
  header: string;
  width: number;
  kind: Kind;
  wrap?: boolean;
}
const col = (header: string, width: number, kind: Kind = 'capture', wrap = false): Column => ({
  header,
  width,
  kind,
  wrap,
});

const FORMATS = {
  date: 'dd/mm/yyyy',
  pct: '0 %',
  usd: '#,##0.00',
  change: '+0.0 %;-0.0 %;0.0 %',
} as const;

const TAB = { orange: 'FF8800', purple: '7030A0', navy: '002060' } as const;

const date = (d: IsoDay | null): Value => (d === null ? null : { date: d });
const pct = (n: number | null): Value => (n === null ? null : { pct: n / 100 });
const mark = (on: boolean): string => (on ? '☑' : '☐');
const yesNo = (on: boolean): string => (on ? 'Sí' : 'No');

const PHASE_COLUMNS: Column[] = [
  col('#', 6, 'fixed'),
  col('Fase o módulo', 28, 'capture', true),
  col('Alcance', 40, 'capture', true),
  col('Fecha de transferencia', 14),
  col('Fecha Go-Live', 14),
  col('Estado', 17),
  col('Acta de Transferencia firmada', 14),
  col('Fecha del acta', 14),
  col('Aceptación', 24),
  col('Acta de Aceptación Final firmada', 14),
  col('Fecha FAC', 14),
];
const POINT_COLUMNS: Column[] = [
  col('ID', 8, 'fixed'),
  col('Grupo', 28),
  col('Punto de verificación', 60, 'fixed', true),
  col('Crítico', 9),
  col('Responsable', 24),
  col('Fase o módulo', 22),
  col('Estado', 9),
  col('Fecha', 13),
  col('Evidencia (documento o ubicación)', 34, 'capture', true),
  col('Notas', 34, 'capture', true),
  col('Carpeta sugerida', 44, 'fixed'),
];
const PUNCH_COLUMNS: Column[] = [
  col('ID', 8, 'fixed'),
  col('Descripción del pendiente', 50, 'capture', true),
  col('Severidad', 11),
  col('Fase o módulo', 22),
  col('Responsable', 22),
  col('Fecha compromiso', 14),
  col('Impacto en la operación', 34, 'capture', true),
  col('Estado', 13),
  col('Fecha de cierre', 14),
  col('Notas', 34, 'capture', true),
];
const CONTRACT_COLUMNS: Column[] = [
  col('ID', 8, 'fixed'),
  col('Tipo', 30),
  col('Proveedor', 24),
  col('Equipo o servicio', 36, 'capture', true),
  col('Inicio', 13),
  col('Fin', 13),
  col('SLA', 22),
  col('Contacto de escalamiento 24/7', 28),
  col('Clase de servicio', 14),
  col('Capacidad (Mbps, usuarios u otra)', 20),
  col('Fecha de entrega del servicio', 14),
  col('¿En monitoreo?', 12),
  col('Fecha de alta en monitoreo', 14),
  col('Notas', 34, 'capture', true),
];
const THREE: Column[] = [
  col('Indicador', 52, 'fixed', true),
  col('Valor', 24, 'calc'),
  col('Detalle', 56, 'fixed', true),
];
const ENTREGA_COLUMNS: Column[] = [
  col('Campo', 48, 'fixed', true),
  col('Valor', 40),
  col('Ayuda', 56, 'fixed', true),
];
const CLOSE_COLUMNS: Column[] = [
  col('Indicador', 52, 'fixed', true),
  col('Valor', 24),
  col('Ayuda', 56, 'fixed', true),
];
const SIGN_COLUMNS: Column[] = [
  col('Rol', 52, 'fixed', true),
  col('Nombre', 30),
  col('Fecha de firma', 16),
  col('Firmado', 12),
];
const LESSON_COLUMNS: Column[] = [
  col('Paso (o tema)', 52, 'capture', true),
  col('Lección aprendida', 50, 'capture', true),
  col('Responsable de actualizar', 28),
  col('Fecha', 14),
];

const INSTRUCTIONS = [
  'PULSE — Libro de transferencia y cierre',
  'Fase 5 (Despliegue, PC5) y Fase 6 (Cierre, PC6) del proyecto. Generado desde la app.',
  '',
  'Qué es este libro: una copia de la transferencia del proyecto, con las hojas del libro 27. La app es la fuente de la información y este libro no se importa de vuelta: los cambios se hacen en la app.',
  '',
  'Colores: amarillo, dato capturado en la app; gris, texto fijo; verde, valor calculado por la app al exportar. Todos los valores se escriben como valores: el libro no lleva fórmulas ni macros.',
  '',
  'Hojas: Resumen (indicadores y los dos veredictos), Entrega (datos de la entrega), Fases (fases o módulos), Paquete (puntos de verificación), Pendientes (punch list), Contratos y servicios (garantías, soporte y servicios con monitoreo), Cierre y firmas (indicadores, firmas y lecciones aprendidas) y Listas (grupos y tipos de proyecto).',
];

// -------------------------------------------------------------------------------------------------- contenido

const barOf = (value: number): string => {
  const filled = Math.round((value / 100) * BAR_LENGTH);
  return '█'.repeat(filled) + '░'.repeat(BAR_LENGTH - filled);
};

function summaryRows(t: TransferData, s: TransferSummary, ctx: TransferExportContext): Row[] {
  const rows: Row[] = [
    [
      'Puntos del paquete activos',
      s.activePoints,
      `de ${String(t.points.length)} en total · ${String(t.points.length - s.activePoints)} no aplican`,
    ],
    ['Puntos cumplidos', s.donePoints, null],
    ['Avance del paquete', pct(s.packagePct), null],
    ['Puntos críticos activos', s.critical.active, null],
    ['Puntos críticos cumplidos', s.critical.done, null],
    ['Puntos críticos pendientes', s.critical.pending, 'Deben quedar en 0 para firmar'],
    ['Pendientes abiertos (punch list)', s.open.total, null],
    ['Pendientes abiertos de severidad Alta', s.open.high, 'Bloquean la firma del acta'],
    ['Pendientes abiertos de severidad Media', s.open.medium, null],
    ['Pendientes abiertos de severidad Baja', s.open.low, null],
    ['Pendientes cerrados', s.closedPunch, null],
    ['Contratos, garantías y servicios registrados', s.contracts.total, null],
    [`Por vencer en los próximos ${String(DUE_SOON_DAYS)} días`, s.contracts.dueSoon, null],
    ['Vencidos', s.contracts.expired, null],
    ['Servicios con monitoreo entregados', s.services.delivered, null],
    ['Servicios entregados en la plataforma de monitoreo', s.services.monitored, null],
    [
      'Servicios entregados sin monitoreo',
      s.services.unmonitored,
      'Deben estar en 0: el monitoreo empieza el día de la entrega',
    ],
    ['Fases o módulos de entrega', s.phases, s.modalityLabel],
    ['Actas de Transferencia firmadas', s.phasesSigned, `de ${String(s.phases)} fase(s) o módulo(s)`],
    ['Firmas recogidas', s.signaturesDone, `de ${String(t.signatures.length)} firmas`],
    ['¿Se puede firmar el acta?', s.verdictTransfer.text, null],
    ['¿Se puede firmar el Acta de Aceptación Final?', s.verdictFinal.text, null],
    [
      'Fecha de corte usada',
      date(ctx.today),
      'Fecha de la exportación: los vencimientos se cuentan desde ella.',
    ],
  ];
  return rows;
}

function deliveryRows(project: Project, t: TransferData): Row[] {
  const g = project.general;
  const d = t.delivery;
  const modality =
    d.modality === 'Parcial'
      ? 'Parcial (por fases o módulos)'
      : d.modality === 'Definitiva'
        ? 'Definitiva (one-shot)'
        : null;
  return [
    ['Proyecto', `${project.id} · ${g.name}`, 'Sale del proyecto.'],
    ['Sistema, servicio o activo entregado', d.system, null],
    ['Tipo de proyecto', g.projectType, 'Sale del proyecto.'],
    ['Ubicación o ámbito (sitio, área o unidad)', g.location, 'Sale del proyecto.'],
    ['Modalidad de entrega', modality, null],
    ['Fecha de entrada en operación (Go-Live)', date(d.goLive), null],
    ['Entrega · Gerente de proyecto', g.projectManager, 'Sale del proyecto.'],
    ['Entrega · Líder técnico (TI/OT)', d.deliveredBy.techLead, null],
    ['Entrega · Líder de Ciberseguridad', d.deliveredBy.cyberLead, null],
    ['Recibe · Dueño del servicio (Operaciones)', d.receivedBy.serviceOwner, null],
    ['Recibe · Responsable de soporte y mantenimiento', d.receivedBy.supportOwner, null],
    ['Recibe · Responsable técnico de operación (TI/OT)', d.receivedBy.opsTechOwner, null],
    ['Sponsor Ejecutivo', g.sponsor, 'Sale del proyecto.'],
    ['Versión y fecha del documento', d.documentVersion, null],
  ];
}

function phaseRows(t: TransferData): Row[] {
  return t.phases.map((f, i) => [
    i + 1,
    f.name,
    f.scope,
    date(f.transferDate),
    date(f.goLiveDate),
    f.status,
    mark(f.transferActSigned),
    date(f.transferActDate),
    f.acceptance,
    mark(f.finalActSigned),
    date(f.finalActDate),
  ]);
}

function pointRows(t: TransferData): Row[] {
  const groups = new Map(t.groups.map((g) => [g.groupId, g.name]));
  const phases = new Map(t.phases.map((f) => [f.phaseId, f.name]));
  return t.points.map((p) => [
    p.pointId,
    groups.get(p.groupId) ?? null,
    p.text,
    yesNo(p.critical),
    p.owner,
    p.phaseId === null ? null : (phases.get(p.phaseId) ?? null),
    p.status === 'cumplido' ? '☑' : p.status === 'na' ? 'N/A' : '☐',
    date(p.date),
    p.evidence,
    p.notes,
    p.suggestedFolder,
  ]);
}

function punchRows(t: TransferData): Row[] {
  const phases = new Map(t.phases.map((f) => [f.phaseId, f.name]));
  return t.punchList.map((i) => [
    i.itemId,
    i.description,
    i.severity,
    i.phaseId === null ? null : (phases.get(i.phaseId) ?? null),
    i.owner,
    date(i.commitDate),
    i.impact,
    i.status,
    date(i.closeDate),
    i.notes,
  ]);
}

function contractRows(t: TransferData): Row[] {
  return t.contracts.map((c) => [
    c.contractId,
    c.type,
    c.vendor,
    c.item,
    date(c.start),
    date(c.end),
    c.sla,
    c.contact247,
    c.serviceClass,
    c.capacity,
    date(c.deliveryDate),
    c.monitored,
    date(c.monitoringDate),
    c.notes,
  ]);
}

// ------------------------------------------------------------------------------------------------------ estilo

function writeValue(cell: ExcelJS.Cell, value: Value): void {
  if (value === null || typeof value === 'string' || typeof value === 'number') {
    cell.value = value;
  } else if ('date' in value) {
    cell.value = new Date(`${value.date}T00:00:00.000Z`);
    cell.numFmt = FORMATS.date;
  } else if ('pct' in value) {
    cell.value = value.pct;
    cell.numFmt = FORMATS.pct;
  } else if ('usd' in value) {
    cell.value = value.usd;
    cell.numFmt = FORMATS.usd;
  } else {
    cell.value = value.change;
    cell.numFmt = FORMATS.change;
  }
}

const tint = (kind: Kind): string =>
  kind === 'capture' ? TINTS.capture : kind === 'calc' ? TINTS.calculated : COLORS.calc;

/** Escribe `rows` desde `firstRow` y da el estilo de cada columna a las filas `firstRow..lastRow`. */
function block(
  ws: ExcelJS.Worksheet,
  columns: readonly Column[],
  headerRow: number,
  rows: readonly Row[],
  lastRow: number,
  perCell?: (r: number, c: number) => Kind,
): void {
  columns.forEach((c, i) => {
    headerCell(ws.getCell(headerRow, i + 1));
    ws.getCell(headerRow, i + 1).value = c.header;
  });
  ws.getRow(headerRow).height = ROW_HEIGHTS.header;
  const first = headerRow + 1;
  rows.forEach((row, r) => {
    row.forEach((v, c) => {
      writeValue(ws.getCell(first + r, c + 1), v);
    });
  });
  for (let r = first; r <= lastRow; r++)
    columns.forEach((c, i) => {
      const kind = perCell?.(r, i) ?? c.kind;
      const cell = ws.getCell(r, i + 1);
      cell.font = fontOf(FONTS.data, kind === 'capture' ? COLORS.data : COLORS.calcText);
      cell.fill = fillOf(tint(kind));
      cell.alignment = { vertical: 'top', ...(c.wrap === true ? { wrapText: true } : {}) };
      cell.border = border();
    });
}

function frame(
  ws: ExcelJS.Worksheet,
  title: string,
  subtitle: string,
  columns: readonly Column[],
  tab: string,
  freezeColumns = 0,
): void {
  ws.getCell('A1').value = title;
  ws.getCell('A2').value = subtitle;
  ws.getCell('A1').font = fontOf(FONTS.title, COLORS.title);
  ws.getRow(1).height = ROW_HEIGHTS.title;
  ws.getCell('A2').font = fontOf(FONTS.subtitle, COLORS.subtitle);
  ws.getRow(2).height = ROW_HEIGHTS.subtitle;
  ws.properties.tabColor = argb(tab);
  ws.properties.defaultColWidth = 9;
  columns.forEach((c, i) => {
    ws.getColumn(i + 1).width = c.width;
  });
  ws.views = [
    {
      state: 'frozen',
      xSplit: freezeColumns,
      ySplit: HEADER_ROW,
      topLeftCell: `${columnLetter(freezeColumns + 1)}${String(HEADER_ROW + 1)}`,
      showGridLines: true,
    },
  ];
}

const lastOf = (min: number, count: number): number => HEADER_ROW + Math.max(min, count);

function sectionTitle(ws: ExcelJS.Worksheet, row: number, text: string): void {
  const cell = ws.getCell(row, 1);
  cell.value = text;
  cell.font = fontOf(FONTS.band, COLORS.title);
}

// ------------------------------------------------------------------------------------------------------ libro

export async function buildTransferWorkbook(
  project: Project,
  transfer: TransferData,
  ctx: TransferExportContext,
): Promise<Uint8Array> {
  const s = summarize(transfer, {
    today: ctx.today,
    approvedBudgetUsd: project.general.approvedBudgetUsd,
    schedule: project.schedule,
  });
  const wb = new ExcelJS.Workbook();
  wb.creator = 'PULSE PMO';
  wb.created = new Date(ctx.now);
  wb.modified = wb.created;

  const extent: Extent = {
    phases: lastOf(MIN_ROWS.phases, transfer.phases.length),
    groups: lastOf(MIN_ROWS.groups, transfer.groups.length),
    package: lastOf(MIN_ROWS.package, transfer.points.length),
    punch: lastOf(MIN_ROWS.punch, transfer.punchList.length),
    contracts: lastOf(MIN_ROWS.contracts, transfer.contracts.length),
    lessons: Math.max(25, 24 + transfer.lessons.length),
  };

  instructions(wb);
  summary(wb, transfer, s, ctx);
  delivery(wb, project, transfer);

  const phases = wb.addWorksheet('Fases');
  frame(
    phases,
    'PULSE — Fases o módulos de entrega',
    'Una fila por fase o módulo.',
    PHASE_COLUMNS,
    TAB.orange,
    2,
  );
  block(phases, PHASE_COLUMNS, HEADER_ROW, phaseRows(transfer), extent.phases);
  addPhaseRules(phases, extent);

  const pkg = wb.addWorksheet('Paquete');
  frame(
    pkg,
    'PULSE — Paquete de transferencia',
    'Una fila por punto de verificación.',
    POINT_COLUMNS,
    TAB.orange,
    3,
  );
  block(pkg, POINT_COLUMNS, HEADER_ROW, pointRows(transfer), extent.package);
  pkg.autoFilter = `A${String(HEADER_ROW)}:${columnLetter(POINT_COLUMNS.length)}${String(extent.package)}`;
  addPackageRules(pkg, extent);

  const punch = wb.addWorksheet('Pendientes');
  frame(punch, 'PULSE — Pendientes (punch list)', 'Una fila por pendiente.', PUNCH_COLUMNS, TAB.orange, 2);
  block(punch, PUNCH_COLUMNS, HEADER_ROW, punchRows(transfer), extent.punch);
  punch.autoFilter = `A${String(HEADER_ROW)}:${columnLetter(PUNCH_COLUMNS.length)}${String(extent.punch)}`;
  addPunchRules(punch, extent);

  const contracts = wb.addWorksheet('Contratos y servicios');
  frame(
    contracts,
    'PULSE — Contratos, garantías y servicios',
    'Una fila por contrato, garantía o servicio.',
    CONTRACT_COLUMNS,
    TAB.orange,
    4,
  );
  block(contracts, CONTRACT_COLUMNS, HEADER_ROW, contractRows(transfer), extent.contracts);
  contracts.autoFilter = `A${String(HEADER_ROW)}:${columnLetter(CONTRACT_COLUMNS.length)}${String(extent.contracts)}`;
  addContractRules(contracts, extent);

  closing(wb, project, transfer, s, extent);
  lists(wb, transfer, extent);
  meta(wb, project, ctx);

  const buffer = await wb.xlsx.writeBuffer();
  return new Uint8Array(buffer);
}

function instructions(wb: ExcelJS.Workbook): void {
  const ws = wb.addWorksheet('Instrucciones');
  ws.properties.tabColor = argb(TAB.purple);
  ws.getColumn(1).width = 120;
  INSTRUCTIONS.forEach((line, i) => {
    const cell = ws.getCell(i + 1, 1);
    cell.value = line === '' ? null : line;
    cell.alignment = { wrapText: true, vertical: 'top' };
  });
  ws.getCell('A1').font = fontOf(FONTS.title, COLORS.title);
  ws.getRow(1).height = ROW_HEIGHTS.title;
  ws.getCell('A2').font = fontOf(FONTS.subtitle, COLORS.subtitle);
  for (let r = 4; r <= INSTRUCTIONS.length; r++) ws.getCell(r, 1).font = fontOf(FONTS.data, COLORS.data);
}

function summary(
  wb: ExcelJS.Workbook,
  t: TransferData,
  s: TransferSummary,
  ctx: TransferExportContext,
): void {
  const ws = wb.addWorksheet('Resumen');
  frame(
    ws,
    'PULSE — Resumen de la transferencia',
    'Indicadores calculados por la app al exportar.',
    THREE,
    TAB.purple,
  );
  const rows = summaryRows(t, s, ctx);
  block(ws, THREE, HEADER_ROW, rows, HEADER_ROW + rows.length, (_r, c) => (c === 1 ? 'calc' : 'fixed'));
  ws.views = [{ state: 'frozen', xSplit: 0, ySplit: HEADER_ROW, topLeftCell: 'A6', showGridLines: false }];
  addSummaryRules(ws);

  const groupsTitle = HEADER_ROW + rows.length + 2;
  sectionTitle(ws, groupsTitle, 'Avance del paquete por grupo');
  const groupColumns: Column[] = [
    col('Grupo', 52, 'fixed'),
    col('Cumplidos / activos', 24, 'calc'),
    col('Barra de avance', 56, 'calc'),
    col('% cumplido', 14, 'calc'),
  ];
  const groupRows: Row[] = s.byGroup.map((g) => [
    g.name,
    `${String(g.done)} / ${String(g.active)}`,
    barOf(g.pct),
    pct(g.pct),
  ]);
  block(ws, groupColumns, groupsTitle + 1, groupRows, groupsTitle + 1 + groupRows.length);

  const phasesTitle = groupsTitle + 3 + groupRows.length;
  sectionTitle(ws, phasesTitle, 'Avance por fase o módulo de entrega');
  const phaseColumns: Column[] = [
    col('Fase o módulo', 52, 'fixed'),
    col('Estado', 24, 'calc'),
    col('Fecha de transferencia', 56, 'calc'),
    col('Pendientes abiertos', 14, 'calc'),
    col('Acta firmada', 14, 'calc'),
  ];
  const phaseRowsOut: Row[] = t.phases.map((f) => [
    f.name,
    f.status,
    date(f.transferDate),
    t.punchList.filter((i) => i.phaseId === f.phaseId && i.status !== 'Cerrado').length,
    mark(f.transferActSigned),
  ]);
  block(ws, phaseColumns, phasesTitle + 1, phaseRowsOut, phasesTitle + 1 + phaseRowsOut.length);
}

function delivery(wb: ExcelJS.Workbook, project: Project, t: TransferData): void {
  const ws = wb.addWorksheet('Entrega');
  frame(ws, 'PULSE — Entrega', 'Datos clave de la entrega.', ENTREGA_COLUMNS, TAB.orange);
  const rows = deliveryRows(project, t);
  const fromProject = new Set([0, 2, 3, 6, 12]);
  block(ws, ENTREGA_COLUMNS, HEADER_ROW, rows, HEADER_ROW + rows.length, (r, c) =>
    c === 1 ? (fromProject.has(r - FIRST_ROW) ? 'calc' : 'capture') : 'fixed',
  );
  addDeliveryRules(ws);
}

function closing(
  wb: ExcelJS.Workbook,
  project: Project,
  t: TransferData,
  s: TransferSummary,
  extent: Extent,
): void {
  const ws = wb.addWorksheet('Cierre y firmas');
  frame(
    ws,
    'PULSE — Cierre y firmas',
    'Indicadores al cierre, firmas y lecciones aprendidas.',
    CLOSE_COLUMNS,
    TAB.orange,
  );
  const i = t.indicators;
  const computed = s.scheduleCompliance.source === 'cronograma';
  const schedulePct = computed ? s.scheduleCompliance.pct : i.scheduleCompliancePct;
  const budget = project.general.approvedBudgetUsd;
  const rows: Row[] = [
    ['Disponibilidad del sistema durante el periodo de estabilización (%)', pct(i.availabilityPct), null],
    ['Incidentes de ciberseguridad durante el proyecto (n.º)', i.cyberIncidents, null],
    [
      'Cumplimiento del cronograma (real contra planeado, %)',
      pct(schedulePct),
      computed
        ? 'Calculado con la línea base del cronograma del proyecto.'
        : 'Capturado a mano: el proyecto no tiene línea base en su cronograma.',
    ],
    ['Cumplimiento del presupuesto (real contra planeado, %)', pct(i.budgetCompliancePct), null],
    ['Presupuesto aprobado', budget === null ? null : { usd: budget }, 'Sale del proyecto.'],
    ['Costo real', i.actualCost === null ? null : { usd: i.actualCost }, null],
    [
      'Variación del costo (automática)',
      s.costVariationPct === null ? null : { change: s.costVariationPct / 100 },
      'Costo real contra presupuesto aprobado; vacía si falta alguno o el presupuesto es 0.',
    ],
  ];
  block(ws, CLOSE_COLUMNS, HEADER_ROW, rows, HEADER_ROW + rows.length, (r, c) => {
    if (c !== 1) return 'fixed';
    const row = r - FIRST_ROW;
    return row === 2 ? (computed ? 'calc' : 'capture') : row >= 4 && row !== 5 ? 'calc' : 'capture';
  });

  sectionTitle(ws, 14, 'Firmas');
  const signatures: Row[] = t.signatures.map((f) => [f.role, f.name, date(f.date), mark(f.signed)]);
  block(ws, SIGN_COLUMNS, 15, signatures, 21, (_r, c) => (c === 0 ? 'fixed' : 'capture'));
  sectionTitle(ws, 23, 'Lecciones aprendidas');
  const lessons: Row[] = t.lessons.map((l) => [l.topic, l.lesson, l.owner, date(l.date)]);
  block(ws, LESSON_COLUMNS, 24, lessons, extent.lessons);
  addCloseRules(ws, extent);
}

function lists(wb: ExcelJS.Workbook, t: TransferData, extent: Extent): void {
  const ws = wb.addWorksheet('Listas');
  const columns: Column[] = [col('Grupos del paquete', 36, 'fixed'), col('Tipos de proyecto', 30, 'fixed')];
  frame(ws, 'PULSE — Listas', 'Grupos de la transferencia y tipos de proyecto.', columns, TAB.navy);
  const height = Math.max(t.groups.length, TYPES.length);
  const rows: Row[] = Array.from({ length: height }, (_, i) => [t.groups[i]?.name ?? null, TYPES[i] ?? null]);
  block(ws, columns, HEADER_ROW, rows, Math.max(HEADER_ROW + height, extent.groups));
}

function meta(wb: ExcelJS.Workbook, project: Project, ctx: TransferExportContext): void {
  const ws = wb.addWorksheet('_meta', { state: 'hidden' });
  const rows: [string, string][] = [
    ['clave', 'valor'],
    ['schemaVersion', SCHEMA_VERSION],
    ['type', META_TYPE],
    ['projectId', project.id],
    ['author', ctx.author],
    ['generatedAt', ctx.now],
  ];
  rows.forEach(([k, v], r) => {
    ws.getCell(r + 1, 1).value = k;
    ws.getCell(r + 1, 2).value = v;
  });
  ws.getRow(1).font = { bold: true };
  ws.columns = [{ width: 16 }, { width: 30 }];
}
