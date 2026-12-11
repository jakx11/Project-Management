import type ExcelJS from 'exceljs';

// exceljs 4.4 usa `dataValidations` y `conditionalFormattings` pero sus tipos no los declaran.
export interface ReadRule {
  type: string;
  operator?: string;
  formulae?: string[];
  style?: { font?: { bold?: boolean; color?: { argb?: string } } };
}
export interface WorksheetExtras {
  dataValidations: {
    add(ref: string, validation: ExcelJS.DataValidation): void;
    model: Record<string, unknown>;
  };
  conditionalFormattings: { ref: string; rules: ReadRule[] }[];
}

export const extras = (ws: ExcelJS.Worksheet): ExcelJS.Worksheet & WorksheetExtras =>
  ws as ExcelJS.Worksheet & WorksheetExtras;
