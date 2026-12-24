import type ExcelJS from 'exceljs';
import JSZip from 'jszip';

// Los rodeos a exceljs 4.4 que hacen falta para devolver la plantilla sin que Excel la dé por dañada (los mismos del
// dashboard de referencia: `dvCollapse`, `dnFix`, `cleanFx`, `applyProt` y `lockWb`).

/** Relleno de las celdas de captura de la plantilla: las únicas que quedan editables. */
const CAPTURE_FILL = 'FFFFF6D9';

type Validations = Record<string, unknown>;
type WithValidations = ExcelJS.Worksheet & { dataValidations?: { model: Validations } };

const columnName = (n: number): string =>
  n <= 0 ? '' : columnName(Math.floor((n - 1) / 26)) + String.fromCharCode(65 + ((n - 1) % 26));

const columnNumber = (name: string): number => [...name].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);

interface Run {
  c: number;
  a: number;
  b: number;
}

/** exceljs guarda una validación por celda y al escribir arma rangos que se pisan: se arman aquí. */
function collapse(model: Validations): Validations {
  const out: Validations = {};
  const groups = new Map<string, { rule: unknown; columns: Map<number, number[]> }>();
  for (const [key, rule] of Object.entries(model)) {
    const cell = /^([A-Z]+)(\d+)$/.exec(key);
    if (cell === null) {
      out[key] = rule;
      continue;
    }
    const signature = JSON.stringify(rule);
    const group = groups.get(signature) ?? { rule, columns: new Map<number, number[]>() };
    groups.set(signature, group);
    const column = columnNumber(cell[1] ?? '');
    const list = group.columns.get(column) ?? [];
    group.columns.set(column, list);
    list.push(Number(cell[2]));
  }
  for (const { rule, columns } of groups.values()) {
    const runs: Run[] = [];
    for (const [c, rows] of [...columns].sort(([x], [y]) => x - y)) {
      rows.sort((x, y) => x - y);
      let a = rows[0] ?? 0;
      let b = a;
      for (const row of rows.slice(1)) {
        if (row === b + 1) {
          b = row;
          continue;
        }
        runs.push({ c, a, b });
        a = b = row;
      }
      runs.push({ c, a, b });
    }
    const used = new Set<Run>();
    for (const run of runs) {
      if (used.has(run)) continue;
      used.add(run);
      let last = run.c;
      for (;;) {
        const next = runs.find((q) => q.c === last + 1 && q.a === run.a && q.b === run.b && !used.has(q));
        if (next === undefined) break;
        used.add(next);
        last = next.c;
      }
      const from = `${columnName(run.c)}${String(run.a)}`;
      const single = run.a === run.b && last === run.c;
      out[single ? from : `${from}:${columnName(last)}${String(run.b)}`] = rule;
    }
  }
  return out;
}

async function protect(wb: ExcelJS.Workbook): Promise<void> {
  for (const ws of wb.worksheets) {
    if (ws.name !== 'Instrucciones')
      ws.eachRow({ includeEmpty: true }, (row) => {
        row.eachCell({ includeEmpty: true }, (cell) => {
          const fill = cell.fill as ExcelJS.FillPattern | undefined;
          if (fill?.fgColor?.argb === CAPTURE_FILL) cell.protection = { locked: false };
        });
      });
    // Como la plantilla: sin clave y dejando ajustar anchos y altos (`true` = permitido).
    await ws.protect('', { formatColumns: true, formatRows: true });
  }
}

/** Un resultado de fórmula guardado que no es una fecha o un número válidos deja el libro ilegible. */
function cleanResults(wb: ExcelJS.Workbook): void {
  wb.eachSheet((ws) => {
    ws.eachRow((row) => {
      row.eachCell((cell) => {
        if (cell.type !== 6 /* Formula */) return;
        const value = cell.value as { formula?: string; sharedFormula?: string; result?: unknown };
        const { result } = value;
        if (
          (result instanceof Date && Number.isNaN(result.getTime())) ||
          (typeof result === 'number' && !Number.isFinite(result))
        )
          cell.value = (
            value.formula !== undefined ? { formula: value.formula } : { sharedFormula: value.sharedFormula }
          ) as ExcelJS.CellValue;
      });
    });
  });
}

/** exceljs escribe `outlinePr` en un orden que Excel rechaza, y duplica `_FilterDatabase`. */
function cleanNames(wb: ExcelJS.Workbook): void {
  wb.eachSheet((ws) => {
    delete (ws.properties as { outlineProperties?: unknown }).outlineProperties;
  });
  const names = wb.definedNames as unknown as { model: { name: string }[] };
  names.model = names.model.filter((n) => !n.name.endsWith('_FilterDatabase'));
}

/** exceljs no conserva `workbookProtection`: se vuelve a poner sobre el archivo ya escrito. */
async function lockStructure(bytes: ArrayBuffer): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(bytes);
  const xml = await zip.file('xl/workbook.xml')?.async('string');
  if (xml === undefined) throw new Error('El libro no tiene xl/workbook.xml.');
  zip.file('xl/workbook.xml', xml.replace('<bookViews', '<workbookProtection lockStructure="1"/><bookViews'));
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

/** Protege, sanea y escribe el libro ya llenado. */
export async function writeProtected(wb: ExcelJS.Workbook): Promise<Uint8Array> {
  await protect(wb);
  wb.eachSheet((ws) => {
    const validations = (ws as WithValidations).dataValidations;
    if (validations) validations.model = collapse(validations.model);
  });
  cleanResults(wb);
  cleanNames(wb);
  wb.calcProperties = { fullCalcOnLoad: true };
  return lockStructure(await wb.xlsx.writeBuffer());
}
