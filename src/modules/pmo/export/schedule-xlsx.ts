import ExcelJS from 'exceljs';
import { renameSync, rmSync, writeFileSync } from 'node:fs';
import { classify } from '../domain/classify';
import type { Project } from '../model';
import { computeSchedule, cutoffOf, OWNERS, PHASE_NAMES } from '../schedule/compute';
import { leavesOf, levelsOf, rootPhases } from '../schedule/tree';
import type { ScheduleData } from '../schedule/types';
import {
  KEY_DATE_STATUSES,
  PHASE_NUMBERS,
  TASK_STATUSES,
  type IsoDay,
  type PhaseNumber,
} from '../schedule/types';
import { COLORS, COLOR_OF, FONTS, ROW_HEIGHTS, VALIDATION_ERROR_TITLE } from './style';
import { argb, border, columnLetter, fillOf, fontOf, headerCell } from './style-apply';
import type { Cell, ExportContext } from './sheets';
import { extras } from './ws-extras';
import { writeCell, type ExportResult } from './xlsx';

// Excel exportado del cronograma (T349; CR-30): un libro aparte por proyecto, con el formato de
// `02-DOCS/wiki/pmo/formato-excel-cronograma.md` (v1). Solo valores, sin fórmulas; lo calculado sale del dominio del
// cronograma con la fecha de corte del cronograma o, si está vacía, la de la exportación. La base no se toca.

export interface ScheduleExportContext extends ExportContext {
  /** «Hoy» (fecha local, reloj inyectado): el corte cuando el cronograma no lo tiene. */
  today: IsoDay;
}

const SCHEMA_VERSION = '1';
const META_TYPE = 'pmo-cronograma';
/** Capacidad del libro 25 (250 tareas, 12 fechas clave) más las 5 filas de cabecera. */
const LAST_TASK_ROW = 255;
const LAST_KEY_DATE_ROW = 17;
const FIRST_ROW = 6;
const HEADER_ROW = 5;
const UNCLASSIFIED = 'Sin clasificar';
const EXPORT_CUTOFF_NOTE = 'Vacía en el cronograma: se usó la fecha de exportación.';

const date = (d: IsoDay | null): Cell => (d === null ? null : { date: d });
const fraction = (pct: number | null): Cell => (pct === null ? null : { fraction: pct / 100 });

interface Column {
  header: string;
  width: number;
  calc?: boolean;
  wrap?: boolean;
}
const col = (header: string, width: number, flags: Partial<Column> = {}): Column => ({
  header,
  width,
  ...flags,
});

const TASK_COLUMNS: readonly Column[] = [
  col('ID', 8),
  col('Fase', 8),
  col('Actividad', 42, { wrap: true }),
  col('Responsable', 20),
  col('Frente', 20),
  col('Hito', 8),
  col('Dependencia', 13),
  col('Duración (días)', 11),
  col('Inicio planificado', 13),
  col('Fin planificado', 13),
  col('Inicio real', 13),
  col('Fin real', 13),
  col('% avance', 12),
  col('Inicio de línea base', 13),
  col('Fin de línea base', 13),
  col('Notas', 46, { wrap: true }),
  col('Nombre de la fase', 22, { calc: true }),
  col('Estado', 13, { calc: true }),
  col('Peso', 8, { calc: true }),
  col('Avance efectivo', 12, { calc: true }),
  col('Criterio de aceptación', 46, { wrap: true }),
];
const KEY_DATE_COLUMNS: readonly Column[] = [
  col('Fecha clave', 34, { wrap: true }),
  col('Fecha planificada', 13),
  col('Fecha real', 13),
  col('Actividad ligada', 14),
  col('Fase de la tarea', 22, { calc: true }),
  col('Fin planificado de la actividad', 13, { calc: true }),
  col('Margen (días)', 11, { calc: true }),
  col('Estado', 20, { calc: true }),
];
const PROJECT_COLUMNS: readonly Column[] = [col('Dato', 26), col('Valor', 34)];
const SUMMARY_COLUMNS: readonly Column[] = [
  col('Indicador', 38),
  col('Valor', 16),
  col('Nota', 52, { wrap: true }),
];
const UPCOMING_COLUMNS = ['ID', 'Hito', 'Responsable', 'Fin planificado', 'Estado'] as const;

interface SheetLook {
  tab: string;
  freezeColumns: number;
  freezeRows: number;
  gridlines: boolean;
}
const LOOK = {
  Proyecto: { tab: 'FF8800', freezeColumns: 0, freezeRows: 5, gridlines: false },
  Cronograma: { tab: 'FF8800', freezeColumns: 3, freezeRows: 5, gridlines: true },
  'Fechas clave': { tab: 'FF8800', freezeColumns: 1, freezeRows: 5, gridlines: true },
  Resumen: { tab: '7030A0', freezeColumns: 0, freezeRows: 5, gridlines: false },
  Listas: { tab: '002060', freezeColumns: 0, freezeRows: 0, gridlines: true },
} as const satisfies Record<string, SheetLook>;
type SheetName = keyof typeof LOOK;

const TITLES: Record<Exclude<SheetName, 'Listas'>, [string, string]> = {
  Proyecto: [
    'PULSE — Cronograma del proyecto',
    'Datos del proyecto, fecha de corte y línea base. Los datos del proyecto se cambian en la app.',
  ],
  Cronograma: [
    'PULSE — Cronograma',
    'Una fila por tarea, en las 7 fases. Las celdas grises se calculan solas.',
  ],
  'Fechas clave': ['PULSE — Fechas clave', 'Hasta 12 fechas clave ligadas a una actividad del cronograma.'],
  Resumen: [
    'PULSE — Resumen del cronograma',
    'Indicadores calculados por la app con la fecha de corte indicada.',
  ],
};

/** Listas desplegables del libro: una columna por lista, título en A1, encabezados en la fila 3, valores desde la 4. */
const LISTS: readonly { header: string; values: readonly (string | number)[] }[] = [
  { header: 'Fase', values: PHASE_NUMBERS },
  { header: 'Nombre de la fase', values: PHASE_NUMBERS.map((n) => PHASE_NAMES[n]) },
  { header: 'Responsables sugeridos', values: OWNERS },
  { header: 'Hito', values: ['Sí', 'No'] },
  {
    header: 'Estado de la actividad',
    values: ['Completada', 'Atrasada', 'En riesgo', 'En curso', 'No iniciada'],
  },
  { header: 'Estado de la fecha clave', values: KEY_DATE_STATUSES },
];

type Rows = Cell[][];

/** Filas completas de una hoja de tabla: título, subtítulo, dos filas libres, encabezado y datos. */
function tableRows(name: Exclude<SheetName, 'Listas'>, columns: readonly Column[], data: Rows): Rows {
  const [title, subtitle] = TITLES[name];
  return [[title], [subtitle], [], [], columns.map((c) => c.header), ...data];
}

function projectRows(project: Project, context: ScheduleExportContext): Rows {
  const { general: g, classification: c, schedule: s } = project;
  const result = classify(
    {
      factors: c.factors,
      techChecklist: c.techChecklist,
      techForced: c.techForced,
      anchors: c.anchors,
      approvedBudgetUsd: g.approvedBudgetUsd,
      startDate: g.startDate,
      plannedEndDate: g.plannedEndDate,
    },
    project.paramsSnapshot ?? context.currentParams,
  );
  return tableRows('Proyecto', PROJECT_COLUMNS, [
    ['Proyecto', g.name],
    ['ID en el portafolio', project.id],
    ['Dueño del Negocio', g.businessOwner],
    ['Socio de Negocio de TI', g.itBusinessPartner],
    ['Gerente de proyecto', g.projectManager],
    ['Patrocinador', g.sponsor],
    ['Nivel de gobierno', result.kind === 'classified' ? result.level : UNCLASSIFIED],
    ['Inicio planificado del proyecto', date(g.startDate)],
    // Vacía si está vacía: así la ida y vuelta conserva «vacía = hoy».
    ['Fecha de corte', date(s.cutoffDate)],
    ['Versión de la línea base', s.baseline?.version ?? null],
    ['Fecha de la línea base', date(s.baseline?.date ?? null)],
  ]);
}

/**
 * Por fase (1 a 7) y, dentro de cada fase, en el orden de la tabla de la app (el orden es estable). Una subtarea va
 * en la fase de su tarea principal, para no separarse de ella.
 */
function taskOrder(tasks: ScheduleData['tasks']): number[] {
  const phases = rootPhases(tasks);
  return tasks.map((_, i) => i).sort((a, b) => (phases[a] ?? 0) - (phases[b] ?? 0));
}

function taskRows(project: Project, cutoff: IsoDay): Rows {
  const s = project.schedule;
  const computed = computeSchedule(s, cutoff);
  const order = taskOrder(s.tasks);
  const data = order.flatMap((i): Rows => {
    const t = s.tasks[i];
    const k = computed.tasks[i];
    if (t === undefined || k === undefined) return [];
    return [
      [
        t.id,
        t.phase,
        t.activity,
        t.owner,
        t.front,
        t.isMilestone ? 'Sí' : 'No',
        t.dependsOn,
        t.durationDays,
        date(t.plannedStart),
        date(t.plannedEnd),
        date(t.actualStart),
        date(t.actualEnd),
        fraction(t.progressPct),
        date(t.baselineStart),
        date(t.baselineEnd),
        t.notes,
        k.phaseName,
        k.status,
        k.weight,
        fraction(k.effectivePct),
        t.isMilestone ? t.acceptanceCriteria : null,
      ],
    ];
  });
  return tableRows('Cronograma', TASK_COLUMNS, data);
}

function keyDateRows(project: Project, cutoff: IsoDay): Rows {
  const s = project.schedule;
  const computed = computeSchedule(s, cutoff);
  const data = s.keyDates.map((k, i): Cell[] => {
    const c = computed.keyDates[i];
    return [
      k.name,
      date(k.plannedDate),
      date(k.actualDate),
      k.linkedTaskId,
      c?.phaseName ?? null,
      date(c?.activityEnd ?? null),
      c?.marginDays ?? null,
      c?.status ?? null,
    ];
  });
  return tableRows('Fechas clave', KEY_DATE_COLUMNS, data);
}

function summaryRows(project: Project, cutoff: IsoDay): Rows {
  const s = project.schedule;
  const k = computeSchedule(s, cutoff);
  const usedExportDate = s.cutoffDate === null;
  const deviationNote =
    k.deviationReason === 'sinLineaBase'
      ? 'Sin línea base.'
      : k.deviationReason === 'sinFin'
        ? 'Sin fin del proyecto.'
        : null;
  const data: Rows = [
    ['Fecha de corte usada', date(cutoff), usedExportDate ? EXPORT_CUTOFF_NOTE : null],
    ['Avance global', fraction(k.globalPct), k.globalPct === null ? 'Sin tareas.' : null],
    ...PHASE_NUMBERS.map((n: PhaseNumber): Cell[] => {
      const pct = k.phasePct[n];
      return [`Avance · ${PHASE_NAMES[n]}`, fraction(pct), pct === null ? 'Sin tareas en esta fase.' : null];
    }),
    [
      'Fin del proyecto',
      date(k.projectEnd),
      k.projectEnd === null ? 'Ninguna tarea tiene fin planificado.' : null,
    ],
    ['Fin de línea base', date(k.baselineEnd), k.baselineEnd === null ? 'Sin línea base.' : null],
    ['Desviación (días)', k.deviationDays, deviationNote],
    ['Tareas', leavesOf(s.tasks).length, null],
    ...TASK_STATUSES.map((st): Cell[] => [`Tareas · ${st}`, k.counts[st], null]),
    [
      'Próxima fecha clave',
      date(k.nextKeyDate?.plannedDate ?? null),
      k.nextKeyDate?.name ?? 'Ninguna fecha clave en o después de la fecha de corte.',
    ],
    ['Hitos pendientes próximos (14 días)', k.upcomingMilestones.length, null],
    [],
    [...UPCOMING_COLUMNS],
    ...k.upcomingMilestones.map((m): Cell[] => [m.id, m.activity, m.owner, date(m.plannedEnd), m.status]),
  ];
  return tableRows('Resumen', SUMMARY_COLUMNS, data);
}

function listRows(): Rows {
  const height = Math.max(...LISTS.map((l) => l.values.length));
  const rows: Rows = [['PULSE — Listas'], [], LISTS.map((l) => l.header)];
  for (let i = 0; i < height; i++) rows.push(LISTS.map((l) => l.values[i] ?? null));
  return rows;
}

function metaRows(project: Project, context: ScheduleExportContext): Rows {
  return [
    ['clave', 'valor'],
    ['schemaVersion', SCHEMA_VERSION],
    ['type', META_TYPE],
    ['projectId', project.id],
    ['author', context.author],
    ['generatedAt', context.generatedAt],
  ];
}

// --------------------------------------------------------------------------------------------------- estilo

function look(ws: ExcelJS.Worksheet, name: SheetName): void {
  const l: SheetLook = LOOK[name];
  ws.properties.tabColor = argb(l.tab);
  ws.views =
    l.freezeColumns + l.freezeRows > 0
      ? [
          {
            state: 'frozen',
            xSplit: l.freezeColumns,
            ySplit: l.freezeRows,
            topLeftCell: `${columnLetter(l.freezeColumns + 1)}${String(l.freezeRows + 1)}`,
            showGridLines: l.gridlines,
          },
        ]
      : [{ state: 'normal', showGridLines: l.gridlines }];
}

function styleTable(
  ws: ExcelJS.Worksheet,
  name: Exclude<SheetName, 'Listas'>,
  columns: readonly Column[],
): void {
  look(ws, name);
  ws.properties.defaultColWidth = 9;
  ws.getCell('A1').font = fontOf(FONTS.title, COLORS.title);
  ws.getRow(1).height = ROW_HEIGHTS.title;
  ws.getCell('A2').font = fontOf(FONTS.subtitle, COLORS.subtitle);
  ws.getRow(2).height = ROW_HEIGHTS.subtitle;
  columns.forEach((c, i) => {
    ws.getColumn(i + 1).width = c.width;
    headerCell(ws.getCell(HEADER_ROW, i + 1));
  });
  ws.getRow(HEADER_ROW).height = ROW_HEIGHTS.header;
  for (let r = FIRST_ROW; r <= ws.rowCount; r++)
    columns.forEach((c, i) => {
      const cell = ws.getCell(r, i + 1);
      cell.font = fontOf(FONTS.data, c.calc === true ? COLORS.calcText : COLORS.data);
      if (c.calc === true) cell.fill = fillOf(COLORS.calc);
      cell.alignment = { vertical: 'top', ...(c.wrap === true ? { wrapText: true } : {}) };
      cell.border = border();
    });
}

type ColorKey = keyof typeof COLOR_OF;
function colorize(ws: ExcelJS.Worksheet, column: string, last: number, rules: [string, ColorKey][]): void {
  ws.addConditionalFormatting({
    ref: `${column}${String(FIRST_ROW)}:${column}${String(last)}`,
    rules: rules.map(([text, color], i) => ({
      type: 'cellIs',
      operator: 'equal',
      priority: i + 1,
      formulae: [`"${text}"`],
      style: { font: { bold: true, color: argb(COLOR_OF[color]) } },
    })),
  });
}

function validations(ws: ExcelJS.Worksheet): void {
  const letter = (header: string): string =>
    columnLetter(TASK_COLUMNS.findIndex((c) => c.header === header) + 1);
  const common = { allowBlank: true, showErrorMessage: true, errorTitle: VALIDATION_ERROR_TITLE };
  const range = (header: string): string =>
    `${letter(header)}${String(FIRST_ROW)}:${letter(header)}${String(LAST_TASK_ROW)}`;
  const add = (header: string, v: ExcelJS.DataValidation): void => {
    extras(ws).dataValidations.add(range(header), { ...common, ...v });
  };
  add('Fase', {
    type: 'whole',
    operator: 'between',
    formulae: [1, 7],
    error: 'Escribe un número entero del 1 al 7.',
  });
  add('Responsable', {
    type: 'list',
    formulae: ['Listas!$C$4:$C$20'],
    errorStyle: 'information',
    error: 'Elige un responsable de la lista o escribe otro.',
  });
  add('Hito', { type: 'list', formulae: ['Listas!$D$4:$D$5'], error: 'Elige Sí o No.' });
  add('Duración (días)', {
    type: 'whole',
    operator: 'greaterThanOrEqual',
    formulae: [0],
    error: 'Escribe un número entero de días, 0 o más.',
  });
  for (const h of [
    'Inicio planificado',
    'Fin planificado',
    'Inicio real',
    'Fin real',
    'Inicio de línea base',
    'Fin de línea base',
  ])
    add(h, { type: 'date', operator: 'greaterThan', formulae: [0], error: 'Escribe una fecha.' });
  add('% avance', {
    type: 'decimal',
    operator: 'between',
    formulae: [0, 1],
    error: 'Escribe un porcentaje entre 0% y 100%.',
  });
}

function styleLists(ws: ExcelJS.Worksheet): void {
  look(ws, 'Listas');
  ws.getCell('A1').font = fontOf(FONTS.listsTitle, COLORS.title);
  LISTS.forEach((list, i) => {
    ws.getColumn(i + 1).width = 26;
    const head = ws.getCell(3, i + 1);
    head.fill = fillOf(COLORS.header);
    head.font = fontOf(FONTS.header, COLORS.headerText);
    head.border = border();
    list.values.forEach((_, j) => {
      const cell = ws.getCell(4 + j, i + 1);
      cell.font = fontOf(FONTS.data);
      cell.border = border();
    });
  });
}

function styleSummary(ws: ExcelJS.Worksheet, upcoming: number): void {
  styleTable(ws, 'Resumen', SUMMARY_COLUMNS);
  // La tabla de hitos próximos (encabezado en la fila 27) usa el estilo de encabezado.
  UPCOMING_COLUMNS.forEach((_, i) => {
    headerCell(ws.getCell(27, i + 1));
  });
  for (let r = 28; r < 28 + upcoming; r++)
    UPCOMING_COLUMNS.forEach((_, i) => {
      const cell = ws.getCell(r, i + 1);
      cell.font = fontOf(FONTS.data, COLORS.data);
      cell.border = border();
    });
  ws.addConditionalFormatting({
    ref: 'B17',
    rules: [
      {
        type: 'cellIs',
        operator: 'greaterThan',
        priority: 1,
        formulae: ['0'],
        style: { font: { bold: true, color: argb(COLORS.red) } },
      },
    ],
  });
}

function buildWorkbook(project: Project, context: ScheduleExportContext): ExcelJS.Workbook {
  const cutoff = cutoffOf(project.schedule, context.today);
  const wb = new ExcelJS.Workbook();
  wb.creator = 'PULSE PMO';
  wb.created = new Date(context.generatedAt);
  wb.modified = wb.created;

  const put = (name: string, rows: Rows, hidden = false): ExcelJS.Worksheet => {
    const ws = wb.addWorksheet(name, { state: hidden ? 'hidden' : 'visible' });
    rows.forEach((row, r) => {
      row.forEach((value, c) => {
        writeCell(ws.getCell(r + 1, c + 1), value);
      });
    });
    return ws;
  };

  styleTable(put('Proyecto', projectRows(project, context)), 'Proyecto', PROJECT_COLUMNS);

  const tasks = put('Cronograma', taskRows(project, cutoff));
  styleTable(tasks, 'Cronograma', TASK_COLUMNS);
  const lastCol = columnLetter(TASK_COLUMNS.length);
  tasks.autoFilter = `A${String(HEADER_ROW)}:${lastCol}${String(Math.max(FIRST_ROW, tasks.rowCount))}`;
  const stateColumn = columnLetter(TASK_COLUMNS.findIndex((c) => c.header === 'Estado') + 1);
  colorize(tasks, stateColumn, LAST_TASK_ROW, [
    ['Atrasada', 'rojo'],
    ['En riesgo', 'naranja'],
    ['En curso', 'verde'],
    ['No iniciada', 'gris'],
    ['Completada', 'gris'],
  ]);
  validations(tasks);
  // Las subtareas, sangradas bajo su tarea (solo estilo: el nombre no cambia).
  const levels = levelsOf(project.schedule.tasks);
  const activity = TASK_COLUMNS.findIndex((c) => c.header === 'Actividad') + 1;
  taskOrder(project.schedule.tasks).forEach((i, row) => {
    const level = levels[i] as number;
    if (level === 1) return;
    const cell = tasks.getCell(FIRST_ROW + row, activity);
    cell.alignment = { ...cell.alignment, indent: level - 1 };
  });

  const dates = put('Fechas clave', keyDateRows(project, cutoff));
  styleTable(dates, 'Fechas clave', KEY_DATE_COLUMNS);
  dates.autoFilter = `A${String(HEADER_ROW)}:${columnLetter(KEY_DATE_COLUMNS.length)}${String(Math.max(FIRST_ROW, dates.rowCount))}`;
  colorize(dates, 'H', LAST_KEY_DATE_ROW, [
    ['Choque', 'rojo'],
    ['Sin actividad ligada', 'ámbar'],
    ['Sin fecha', 'ámbar'],
    ['En fecha', 'verde'],
  ]);
  const dateRule = { ...{ allowBlank: true, showErrorMessage: true, errorTitle: VALIDATION_ERROR_TITLE } };
  for (const c of ['B', 'C'])
    extras(dates).dataValidations.add(`${c}${String(FIRST_ROW)}:${c}${String(LAST_KEY_DATE_ROW)}`, {
      ...dateRule,
      type: 'date',
      operator: 'greaterThan',
      formulae: [0],
      error: 'Escribe una fecha.',
    });

  styleSummary(
    put('Resumen', summaryRows(project, cutoff)),
    computeSchedule(project.schedule, cutoff).upcomingMilestones.length,
  );
  styleLists(put('Listas', listRows()));

  const meta = put('_meta', metaRows(project, context), true);
  meta.getRow(1).font = { bold: true };
  meta.columns = [{ width: 16 }, { width: 30 }];
  wb.views = [
    { x: 0, y: 0, width: 19420, height: 10300, firstSheet: 0, activeTab: 1, visibility: 'visible' },
  ];
  return wb;
}

/** Arma el libro del cronograma y lo guarda en `destPath` de forma atómica. Nunca rechaza; la base no se toca. */
export async function exportScheduleToXlsx(
  project: Project,
  context: ScheduleExportContext,
  destPath: string,
): Promise<ExportResult> {
  const temp = `${destPath}.${String(process.pid)}.tmp`;
  try {
    const buffer = await buildWorkbook(project, context).xlsx.writeBuffer();
    writeFileSync(temp, Buffer.from(buffer));
    renameSync(temp, destPath);
    return { ok: true, value: destPath };
  } catch {
    rmSync(temp, { force: true });
    return { ok: false, code: 'CannotWrite' };
  }
}
