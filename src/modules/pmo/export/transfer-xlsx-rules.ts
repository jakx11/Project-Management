import type ExcelJS from 'exceljs';
import {
  ACCEPTANCES,
  CONTRACT_TYPES,
  MONITORED_VALUES,
  PHASE_STATUSES,
  SERVICE_CLASSES,
  SEVERITIES,
  PUNCH_STATUSES,
} from '../transfer/types';
import { COLORS, VALIDATION_ERROR_TITLE } from './style';
import { argb } from './style-apply';
import { extras } from './ws-extras';

// Listas, validaciones y formato condicional del libro 27 (formato-excel-transferencia §4). Siempre cubren todas
// las filas escritas: el que llama pasa la última fila de cada hoja.

export const CHECK_VALUES = ['☐', '☑'] as const;
export const POINT_VALUES = ['☐', '☑', 'N/A'] as const;
export const YES_NO = ['Sí', 'No'] as const;

export const TINTS = {
  capture: 'FFF6D9',
  calculated: 'D5EDB0',
  done: 'E6F4D0',
  notApplicable: 'ECEBE9',
  alert: 'FADBD8',
} as const;

/** 2000-01-01 como número de serie de Excel. */
const SERIAL_2000 = 36526;
const FIRST = 6;

const inline = (values: readonly string[]): string => `"${values.join(',')}"`;
const common = { allowBlank: true, showErrorMessage: true, errorTitle: VALIDATION_ERROR_TITLE } as const;

function list(ws: ExcelJS.Worksheet, ref: string, source: string, error: string): void {
  extras(ws).dataValidations.add(ref, { ...common, type: 'list', formulae: [source], error });
}

function dates(ws: ExcelJS.Worksheet, columns: string[], last: number): void {
  for (const c of columns)
    extras(ws).dataValidations.add(`${c}${String(FIRST)}:${c}${String(last)}`, {
      ...common,
      type: 'date',
      operator: 'greaterThan',
      formulae: [SERIAL_2000],
      error: 'Escribir una fecha (dd/mm/aaaa).',
    });
}

const col = (c: string, last: number): string => `${c}${String(FIRST)}:${c}${String(last)}`;
const fill = (rgb: string): ExcelJS.Fill => ({
  type: 'pattern',
  pattern: 'solid',
  fgColor: argb(rgb),
  bgColor: argb(rgb),
});
const expression = (priority: number, test: string, style: Partial<ExcelJS.Style>) => ({
  type: 'expression' as const,
  priority,
  formulae: [test],
  style,
});

export interface Extent {
  /** Última fila (inclusive) de cada hoja de tabla. */
  phases: number;
  groups: number;
  package: number;
  punch: number;
  contracts: number;
  lessons: number;
}

export function addPhaseRules(ws: ExcelJS.Worksheet, e: Extent): void {
  list(ws, col('F', e.phases), inline(PHASE_STATUSES), 'Elige un estado de la lista.');
  list(ws, col('G', e.phases), inline(CHECK_VALUES), 'Elige ☐ o ☑.');
  list(ws, col('I', e.phases), inline(ACCEPTANCES), 'Elige una opción de la lista.');
  list(ws, col('J', e.phases), inline(CHECK_VALUES), 'Elige ☐ o ☑.');
  dates(ws, ['D', 'E', 'H', 'K'], e.phases);
}

export function addPackageRules(ws: ExcelJS.Worksheet, e: Extent): void {
  const last = e.package;
  list(
    ws,
    col('B', last),
    `Listas!$A$${String(FIRST)}:$A$${String(e.groups)}`,
    'Elige un grupo de la lista.',
  );
  list(ws, col('D', last), inline(YES_NO), 'Elige Sí o No.');
  list(ws, col('F', last), `Fases!$B$${String(FIRST)}:$B$${String(e.phases)}`, 'Elige una fase de la lista.');
  list(ws, col('G', last), inline(POINT_VALUES), 'Elige ☐, ☑ o N/A.');
  dates(ws, ['H'], last);
  ws.addConditionalFormatting({
    ref: `A${String(FIRST)}:K${String(last)}`,
    rules: [
      expression(1, `$G${String(FIRST)}="☑"`, { fill: fill(TINTS.done) }),
      expression(2, `$G${String(FIRST)}="N/A"`, { fill: fill(TINTS.notApplicable) }),
    ],
  });
  ws.addConditionalFormatting({
    ref: col('D', last),
    rules: [
      expression(3, `AND($D${String(FIRST)}="Sí",$G${String(FIRST)}="☐")`, {
        font: { bold: true, color: argb(COLORS.red) },
      }),
    ],
  });
}

export function addPunchRules(ws: ExcelJS.Worksheet, e: Extent): void {
  const last = e.punch;
  list(ws, col('C', last), inline(SEVERITIES), 'Elige Alta, Media o Baja.');
  list(ws, col('D', last), `Fases!$B$${String(FIRST)}:$B$${String(e.phases)}`, 'Elige una fase de la lista.');
  list(ws, col('H', last), inline(PUNCH_STATUSES), 'Elige un estado de la lista.');
  dates(ws, ['F', 'I'], last);
  ws.addConditionalFormatting({
    ref: `A${String(FIRST)}:J${String(last)}`,
    rules: [expression(1, `$H${String(FIRST)}="Cerrado"`, { fill: fill(TINTS.notApplicable) })],
  });
  ws.addConditionalFormatting({
    ref: col('C', last),
    rules: [expression(2, `$C${String(FIRST)}="Alta"`, { font: { bold: true, color: argb(COLORS.red) } })],
  });
}

export function addContractRules(ws: ExcelJS.Worksheet, e: Extent): void {
  const last = e.contracts;
  list(ws, col('B', last), inline(CONTRACT_TYPES), 'Elige un tipo de la lista.');
  list(ws, col('I', last), inline(SERVICE_CLASSES), 'Elige una clase de la lista.');
  list(ws, col('L', last), inline(MONITORED_VALUES), 'Elige Sí, No o N/A.');
  dates(ws, ['E', 'F', 'K', 'M'], last);
  ws.addConditionalFormatting({
    ref: col('L', last),
    rules: [
      expression(
        1,
        `AND($B${String(FIRST)}="Servicio con monitoreo",$K${String(FIRST)}<>"",$L${String(FIRST)}<>"Sí",$L${String(FIRST)}<>"N/A")`,
        { fill: fill(TINTS.alert) },
      ),
    ],
  });
}

export function addDeliveryRules(ws: ExcelJS.Worksheet): void {
  list(ws, 'B8', 'Listas!$B$6:$B$17', 'Elige un tipo de proyecto de la lista.');
  list(ws, 'B10', inline(['Parcial (por fases o módulos)', 'Definitiva (one-shot)']), 'Elige una modalidad.');
  extras(ws).dataValidations.add('B11', {
    ...common,
    type: 'date',
    operator: 'greaterThan',
    formulae: [SERIAL_2000],
    error: 'Escribir una fecha (dd/mm/aaaa).',
  });
}

export function addCloseRules(ws: ExcelJS.Worksheet, e: Extent): void {
  for (const c of ['B6', 'B8', 'B9'])
    extras(ws).dataValidations.add(c, {
      ...common,
      type: 'decimal',
      operator: 'between',
      formulae: [0, 1],
      error: 'Escribe un porcentaje entre 0% y 100%.',
    });
  extras(ws).dataValidations.add('B7', {
    ...common,
    type: 'whole',
    operator: 'greaterThanOrEqual',
    formulae: [0],
    error: 'Escribe un número entero, 0 o más.',
  });
  list(ws, 'D16:D21', inline(CHECK_VALUES), 'Elige ☐ o ☑.');
  extras(ws).dataValidations.add('C16:C21', {
    ...common,
    type: 'date',
    operator: 'greaterThan',
    formulae: [SERIAL_2000],
    error: 'Escribir una fecha (dd/mm/aaaa).',
  });
  extras(ws).dataValidations.add(`D25:D${String(e.lessons)}`, {
    ...common,
    type: 'date',
    operator: 'greaterThan',
    formulae: [SERIAL_2000],
    error: 'Escribir una fecha (dd/mm/aaaa).',
  });
}

export function addSummaryRules(ws: ExcelJS.Worksheet): void {
  ws.addConditionalFormatting({
    ref: 'B26:B27',
    rules: [expression(1, 'LEFT(B26,2)="NO"', { fill: fill(TINTS.alert) })],
  });
}
