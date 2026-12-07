import { readFileSync } from 'node:fs';
import path from 'node:path';
import { SECTIONS } from '../model';
import {
  bookText,
  diffText,
  ERROR_TEXTS,
  errorText,
  failedNotAllowed,
  FAILED_WRITE,
  FIELD_LABELS,
  FILE_UNREADABLE,
  formatValue,
  GROUP_LABELS,
  invalidReason,
  notAppliedSummary,
  NOTHING_TO_IMPORT,
  noticeDraft,
  noticeDroppedItem,
  noticeDroppedSection,
  noticeIdsCreated,
  noticeIdsSkipped,
  noticeRanges,
  noticeRepeated,
  noticeRepeatedBenefit,
  noticeUnnamedBenefits,
  noticeWeights,
  SECTION_LABELS,
  STATE_LABELS,
} from './reasons';
import type { ImportErrorCode } from './types';

// T207 — textos en español de la importación y `formatValue` (página importacion-excel.md §5 y §6; plan §3.2).
// AC8, AC10, AC11, AC12: motivos claros, sin ruta ni error crudo.

const PAGE = readFileSync(path.join(process.cwd(), '02-DOCS/wiki/pmo/importacion-excel.md'), 'utf8');

/** El texto entre el primer «« » y el último «» » de una celda de la página. */
const quoted = (cell: string): string => cell.slice(cell.indexOf('«') + 1, cell.lastIndexOf('»'));

/** Filas `| `código` | «texto» |` de la tabla de errores de la página. */
function pageErrors(): Map<string, string> {
  const rows = new Map<string, string>();
  const table = PAGE.slice(PAGE.indexOf('**Errores de la operación:**'), PAGE.indexOf('**Avisos'));
  for (const line of table.split('\n')) {
    const match = /^\| `(\w+)` \| («.*») \|$/.exec(line.trim());
    if (match?.[1] !== undefined && match[2] !== undefined) rows.set(match[1], quoted(match[2]));
  }
  return rows;
}

/** Sustituye los `{marcadores}` de un texto de la página por valores de ejemplo. */
const fill = (text: string, values: Record<string, string>): string =>
  text.replace(/\{([^}]+)\}/g, (whole, name: string) => values[name] ?? whole);

/** La página con los saltos de línea de párrafo unidos: un texto puede partirse en dos líneas. */
const FLAT = PAGE.replace(/[ \t]*\r?\n[ \t]*/g, ' ');

const pageHas = (rendered: string, values: Record<string, string>): string =>
  FLAT.includes(`«${rendered}»`) ||
  [...FLAT.matchAll(/«((?:[^«»]|«[^«»]*»)*)»/g)].some((m) => fill(m[1] ?? '', values) === rendered)
    ? 'en la página'
    : `no está en la página: ${rendered}`;

const CODES: ImportErrorCode[] = [
  'NoTeamFolder',
  'NotXlsx',
  'FileTooBig',
  'Unreadable',
  'NoProjects',
  'TargetNotInBook',
  'PreviewExpired',
  'PreviewStale',
  'InvalidSelection',
  'NothingToUndo',
  'UndoStale',
  'CannotUnpublish',
  'Unexpected',
];
/** Códigos que añadió el servicio y que la página G1 todavía no recoge (pendiente del responsable). */
const SERVICE_CODES: ImportErrorCode[] = ['TargetNotInApp'];

/** Todos los textos que la importación puede mostrar, con valores de ejemplo. */
function allTexts(): string[] {
  return [
    ...[...CODES, ...SERVICE_CODES].map((code) =>
      errorText(code, { id: 'P-007', reason: 'sin hoja Proyectos' }),
    ),
    notAppliedSummary(1),
    notAppliedSummary(2),
    invalidReason({ kind: 'idFormat', id: 'PROY-7' }),
    invalidReason({ kind: 'noName' }),
    invalidReason({ kind: 'noIdsLeft' }),
    noticeIdsCreated('milestones', 2, 'H-03', 'H-04'),
    noticeIdsCreated('raid', 1, 'R-02', 'R-02'),
    noticeIdsSkipped('tests', 3),
    noticeIdsSkipped('milestones', 1),
    noticeRepeated('H-01'),
    noticeRepeatedBenefit('Ahorro de energía'),
    noticeUnnamedBenefits(1),
    noticeUnnamedBenefits(2),
    noticeDroppedItem('Fecha fin planificada', 'no puede ser anterior a la fecha de inicio'),
    noticeDroppedSection('milestones', 'hay un ID repetido'),
    noticeDraft('milestones'),
    noticeWeights(),
    noticeRanges(),
    NOTHING_TO_IMPORT,
    diffText('Activo', 'Cerrado'),
    ...Object.values(SECTION_LABELS),
    ...Object.values(STATE_LABELS),
    ...Object.values(GROUP_LABELS),
    ...Object.values(FIELD_LABELS),
  ];
}

describe('AC11 — textos sin ruta, sin error crudo y en español', () => {
  it('ningún texto contiene ruta, «Error:», «undefined» ni HTML', () => {
    for (const text of allTexts()) {
      expect(text, text).not.toMatch(/[A-Za-z]:\\|\\\\|\/[\w.-]+\/|Error:|undefined|null|NaN|<\/?[a-z]/i);
      expect(text.trim(), 'texto vacío').not.toBe('');
    }
  });

  it('todos los mensajes están en español', () => {
    const sentences = allTexts().filter((t) => t.endsWith('.'));
    expect(sentences.length).toBeGreaterThan(20);
    for (const text of sentences)
      expect(text, text).toMatch(
        /[áéíóúñ¿¡«]|\b(el|la|los|las|de|del|no|se|en|un|una|y|que|con|sin|por|para)\b/i,
      );
  });

  it('cada sección tiene su etiqueta', () => {
    for (const section of SECTIONS) expect(SECTION_LABELS[section]).toBeTruthy();
  });
});

describe('AC8, AC11, AC12 — los textos coinciden con la página aprobada', () => {
  it('cada código de error dice lo mismo que la tabla de la página', () => {
    const rows = pageErrors();
    expect([...rows.keys()].sort()).toEqual([...CODES].sort());
    expect(Object.keys(ERROR_TEXTS).sort()).toEqual([...CODES, ...SERVICE_CODES].sort());
    for (const code of CODES) expect(ERROR_TEXTS[code], code).toBe(rows.get(code));
  });

  it('los marcadores se sustituyen y el motivo del lector no duplica el punto final', () => {
    expect(errorText('TargetNotInBook', { id: 'P-007' })).toBe('El libro no trae el proyecto P-007.');
    expect(errorText('Unreadable', { reason: 'Falta la hoja Proyectos.' })).toBe(
      'No se pudo leer el libro: Falta la hoja Proyectos.',
    );
    expect(errorText('CannotUnpublish', { id: 'P-014' })).toContain('P-014');
  });

  it('motivos de «No se puede importar»', () => {
    expect(pageHas(invalidReason({ kind: 'idFormat', id: 'PROY-7' }), { id: 'PROY-7' })).toBe('en la página');
    expect(pageHas(invalidReason({ kind: 'noName' }), {})).toBe('en la página');
    expect(pageHas(invalidReason({ kind: 'noIdsLeft' }), {})).toBe('en la página');
  });

  it('avisos (Notice) como en la página', () => {
    expect(
      pageHas(noticeIdsCreated('milestones', 2, 'H-03', 'H-04'), {
        n: '2',
        primero: 'H-03',
        último: 'H-04',
      }),
    ).toBe('en la página');
    expect(noticeIdsCreated('raid', 2, 'R-03', 'R-04')).toBe(
      '2 elementos RAID sin ID recibieron uno nuevo (R-03 a R-04).',
    );
    expect(noticeIdsCreated('tests', 2, 'PR-03', 'PR-04')).toBe(
      '2 pruebas sin ID recibieron uno nuevo (PR-03 a PR-04).',
    );
    expect(pageHas(noticeIdsSkipped('milestones', 3), { n: '3' })).toBe('en la página');
    expect(pageHas(noticeRepeated('H-01'), { id: 'H-01' })).toBe('en la página');
    expect(pageHas(noticeRepeatedBenefit('Ahorro'), { nombre: 'Ahorro' })).toBe('en la página');
    expect(pageHas(noticeUnnamedBenefits(1), {})).toBe('en la página');
    expect(
      pageHas(noticeDroppedItem('Fecha real', 'no es una fecha válida'), {
        'campo o elemento': 'Fecha real',
        motivo: 'no es una fecha válida',
      }),
    ).toBe('en la página');
    expect(
      pageHas(noticeDroppedSection('raid', 'hay un ID repetido'), {
        sección: 'RAID',
        motivo: 'hay un ID repetido',
      }),
    ).toBe('en la página');
    expect(pageHas(noticeDraft('milestones'), { sección: 'Hitos' })).toBe('en la página');
    expect(pageHas(noticeWeights(), {})).toBe('en la página');
    expect(pageHas(noticeRanges(), {})).toBe('en la página');
    expect(pageHas(NOTHING_TO_IMPORT, {})).toBe('en la página');
    expect(pageHas(diffText('7', '7'), { valor: '7' })).toBe('en la página');
    expect(diffText('Activo', 'Cerrado')).toBe('En la app: Activo · En el Excel: Cerrado');
  });

  it('el singular se escribe en singular', () => {
    expect(noticeIdsCreated('milestones', 1, 'H-03', 'H-03')).toBe('1 hito sin ID recibió uno nuevo (H-03).');
    expect(noticeIdsSkipped('raid', 1)).toBe(
      '1 elemento RAID del Excel no tiene ID y no se importó: no se puede comparar con los que ya hay.',
    );
    expect(noticeUnnamedBenefits(3)).toBe('3 beneficios sin nombre no se importaron.');
  });

  it('etiquetas de estado de la página §5', () => {
    expect(STATE_LABELS).toEqual({
      new: 'Nuevo',
      exists: 'Ya existe en la app',
      conflict: 'ID ocupado por otra persona',
      invalid: 'No se puede importar',
      upToDate: 'Sin cambios',
    });
    expect(GROUP_LABELS).toEqual({
      fills: 'Se llenará',
      adds: 'Se agregará',
      differs: 'Distinto en el Excel',
      notices: 'Avisos',
    });
  });
});

describe('§6 — bookText: texto del libro para etiquetas, nombres, motivos y avisos', () => {
  it('sin caracteres de control, recortado en los bordes y a 200 caracteres con «…»', () => {
    expect(bookText('  H-01 ')).toBe('H-01');
    expect(bookText('a\u0000\u0007b\nc')).toBe('a b c');
    expect(bookText('a'.repeat(200))).toBe('a'.repeat(200));
    const long = bookText(`\u0001${'x'.repeat(400)}`);
    expect([...long]).toHaveLength(200);
    expect(long).toBe(`${'x'.repeat(199)}…`);
  });
});

describe('AC10 — formatValue (§3.2)', () => {
  it('un texto de 250 caracteres queda en 200 terminados en «…»', () => {
    const out = formatValue('a'.repeat(250));
    expect([...out]).toHaveLength(200);
    expect(out.endsWith('…')).toBe(true);
    expect(formatValue('a'.repeat(200))).toBe('a'.repeat(200));
  });

  it('números con miles con punto y decimales con coma', () => {
    expect(formatValue(420_000)).toBe('420.000');
    expect(formatValue(3.37)).toBe('3,37');
    expect(formatValue(126_000.5)).toBe('126.000,5');
    expect(formatValue(0)).toBe('0');
    expect(formatValue(30, '%')).toBe('30 %');
  });

  it('fechas AAAA-MM-DD; booleanos, listas y vacíos como texto', () => {
    expect(formatValue('2027-01-04')).toBe('2027-01-04');
    expect(formatValue(new Date('2027-01-04T00:00:00.000Z'))).toBe('2027-01-04');
    expect(formatValue(true)).toBe('Sí');
    expect(formatValue([true, false])).toBe('Sí, No');
    expect(formatValue(null)).toBe('');
  });

  it('el texto del libro queda en una línea de texto plano', () => {
    expect(formatValue('uno\ndos\tTres')).toBe('uno dos Tres');
    expect(formatValue('<b>x</b>')).toBe('<b>x</b>');
  });
});

describe('AC11, AC12 — motivos del servicio (T217, T219)', () => {
  it('el archivo que no se pudo abrir da un motivo sin ruta, y errorText lo encaja en Unreadable', () => {
    expect(errorText('Unreadable', { reason: FILE_UNREADABLE })).toBe(
      'No se pudo leer el libro: El archivo no se pudo abrir.',
    );
  });

  it('un proyecto que no admite la acción dice por qué con la etiqueta de su estado, nunca el código', () => {
    expect(failedNotAllowed('conflict')).toBe(
      'Este proyecto no admite esa acción: ID ocupado por otra persona.',
    );
    expect(failedNotAllowed('upToDate')).toBe('Este proyecto no admite esa acción: Sin cambios.');
    expect(failedNotAllowed('new')).toBe('Este proyecto no admite esa acción: Nuevo.');
    expect(failedNotAllowed('new')).not.toMatch(/\bnew\b/);
  });

  it('TargetNotInApp (no está en la página G1): nombra el proyecto que no está en la app', () => {
    expect(errorText('TargetNotInApp', { id: 'P-007' })).toBe('El proyecto P-007 no está en la app.');
  });

  it('resumen de notApplied: cuántos válidos quedaron sin escribir, en singular y en plural', () => {
    expect(notAppliedSummary(1)).toBe(
      '1 proyecto válido quedó sin importar: con un fallo no se escribe nada. Puedes importar los demás.',
    );
    expect(notAppliedSummary(3)).toBe(
      '3 proyectos válidos quedaron sin importar: con un fallo no se escribe nada. Puedes importar los demás.',
    );
  });

  it('un fallo al guardar un proyecto dice que no se escribió nada de él', () => {
    expect(FAILED_WRITE).toBe('No se pudo guardar este proyecto; no se escribió nada de él.');
    for (const text of [FAILED_WRITE, FILE_UNREADABLE, failedNotAllowed('exists')])
      expect(text).not.toMatch(/[\\/]|Error:|undefined|<|>/);
  });
});
