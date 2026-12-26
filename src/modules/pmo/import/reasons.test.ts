import { readFileSync } from 'node:fs';
import path from 'node:path';
import { BOOK_SECTIONS } from '../model';
import {
  ACTION_LABELS,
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
  NOTHING_TO_IMPORT_DRAFTS,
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
  UI_TEXTS,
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
  'ScheduleBook',
  'TransferBook',
  'TargetNotInBook',
  'TargetNotInApp',
  'PreviewExpired',
  'PreviewStale',
  'InvalidSelection',
  'NothingToUndo',
  'UndoStale',
  'CannotUnpublish',
  'Unexpected',
];

/** Todos los textos que la importación puede mostrar, con valores de ejemplo. */
function allTexts(): string[] {
  return [
    ...CODES.map((code) => errorText(code, { id: 'P-007', reason: 'sin hoja Proyectos' })),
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
    noticeDroppedItem('Fin planificado del proyecto', 'debe ser igual o posterior al inicio planificado'),
    noticeDroppedSection('milestones', 'hay un ID repetido'),
    noticeDraft('milestones'),
    noticeWeights(),
    noticeRanges(),
    NOTHING_TO_IMPORT,
    NOTHING_TO_IMPORT_DRAFTS,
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
    for (const section of BOOK_SECTIONS) expect(SECTION_LABELS[section]).toBeTruthy();
  });
});

describe('AC8, AC11, AC12 — los textos coinciden con la página aprobada', () => {
  it('cada código de error dice lo mismo que la tabla de la página', () => {
    const rows = pageErrors();
    // `ScheduleBook` viene de la página de cambios aprobada (pmo-cronograma §5); se fusiona aquí en T361.
    const merged = CODES.filter((c) => c !== 'ScheduleBook' && c !== 'TransferBook');
    expect([...rows.keys()].sort()).toEqual([...merged].sort());
    expect(Object.keys(ERROR_TEXTS).sort()).toEqual([...CODES].sort());
    for (const code of merged) expect(ERROR_TEXTS[code], code).toBe(rows.get(code));
  });

  it('T353: ScheduleBook dice lo mismo que la página de cambios aprobada (§5)', () => {
    const changes = readFileSync(
      path.join(process.cwd(), '02-DOCS/wiki/pmo/cambios-excel-proyecto-y-copia.md'),
      'utf8',
    );
    expect(changes).toContain(`«${ERROR_TEXTS.ScheduleBook}»`);
  });

  it('T440: TransferBook dice lo mismo que la página de cambios (§5, texto propuesto, Q-6)', () => {
    const changes = readFileSync(
      path.join(process.cwd(), '02-DOCS/wiki/pmo/cambios-copia-y-tablero-transferencia.md'),
      'utf8',
    ).replace(/\s*\r?\n\s*/g, ' ');
    expect(changes).toContain(`«${ERROR_TEXTS.TransferBook}»`);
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
    expect(pageHas(NOTHING_TO_IMPORT_DRAFTS, {})).toBe('en la página');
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
      conflict: 'ID ocupado en la carpeta del equipo',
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
      'Este proyecto no admite esa acción: ID ocupado en la carpeta del equipo.',
    );
    expect(failedNotAllowed('upToDate')).toBe('Este proyecto no admite esa acción: Sin cambios.');
    expect(failedNotAllowed('new')).toBe('Este proyecto no admite esa acción: Nuevo.');
    expect(failedNotAllowed('new')).not.toMatch(/\bnew\b/);
  });

  it('TargetNotInApp (añadido a la página G1 en G2): nombra el proyecto que no está en la app', () => {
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

describe('G2 (T229) — textos de la interfaz aprobados con el boceto', () => {
  const SKETCH = readFileSync(
    path.join(
      process.cwd(),
      '02-DOCS/wiki/sdd/progress/img/pmo-importacion-pantallas/pmo-importacion-boceto.html',
    ),
    'utf8',
  );

  /** Cada texto fijo, por clave: cambiar uno exige cambiar esta tabla (y volver a aprobarlo). */
  const FIXED: Record<string, string> = {
    importFromExcel: 'Importar desde Excel',
    completeFromExcel: 'Completar desde Excel',
    eyebrowCreate: 'Mis proyectos · Importación',
    eyebrowComplete: 'Proyecto · Importación',
    fromExcelPill: 'Desde Excel',
    alreadyInBook: '¿Ya lo tienes en un libro PULSE?',
    file: 'Archivo',
    chooseBook: 'Elegir el libro',
    step1Title: 'Elige el archivo',
    step1Create:
      'Un libro PULSE .xlsx: el original de un colaborador o uno exportado por la app. Si trae varios proyectos, eliges cuáles.',
    step2Title: 'Revisa la vista previa',
    step2Text: 'Ves qué se crea, qué se llena y qué es distinto. Todavía no se guarda nada.',
    step3Title: 'Importa',
    step3Text: 'Lo que la app ya tiene no se pisa. Puedes deshacer la última importación.',
    chooseFile: 'Elegir archivo .xlsx',
    windowsDialog: 'Se abre el cuadro de archivos de Windows. El Excel no se modifica.',
    chooseOtherFile: 'Elegir otro archivo',
    chooseTeamFolder: 'Elegir carpeta del equipo',
    loading: 'Leyendo el libro…',
    previewNote: 'Nada se guarda hasta que importes. Lo que la app ya tiene no se pisa y el Excel no cambia.',
    bookProjects: 'Proyectos del libro',
    filterLabel: 'Filtrar por estado',
    filterAll: 'Todos',
    doNotImport: 'No importar',
    chosen: 'Elegido',
    bringsThisData: 'Trae estos datos',
    newIdNote: 'Se crea un proyecto aparte con todo lo del libro.',
    differsIntro: 'No se aplica: la app conserva su valor.',
    summaryRegion: 'Resumen de la importación',
    noneMarked: 'Ningún proyecto marcado.',
    importing: 'Importando…',
    cancel: 'Cancelar',
    nothingToFillOrAdd: 'Nada que llenar ni agregar.',
    notOverwritten: 'Lo que la app ya tiene no se pisa.',
    closedProject: 'Proyecto cerrado: se completa sin reabrirlo.',
    applied: 'Importación aplicada',
    appliedPartly: 'Importación aplicada en parte',
    nothingImported: 'No se importó nada',
    resultColumn: 'Resultado',
    changesColumn: 'Cambios',
    reasonColumn: 'Motivo',
    created: 'Creado',
    completed: 'Completado',
    publishesLater: 'se publica al volver',
    waiting: 'En espera',
    notImportedPill: 'No se importó',
    importTheRest: 'Importar los demás',
    backToPreview: 'Volver a la vista previa',
    goToMyProjects: 'Ir a Mis proyectos',
    undoHint: 'Puedes deshacerla mientras no cambies otro dato ni cierres la app.',
    undoImport: 'Deshacer importación',
    undoConfirmTitle: '¿Deshacer la importación?',
    undoConfirmBody: 'La app vuelve a como estaba antes de importar y la carpeta del equipo se actualiza.',
    toRemove: 'Se quitan',
    createdOnImport: '(creados al importar)',
    toRestore: 'Vuelve a su estado anterior',
    removed: 'Se quitaron',
    restored: 'Volvió a su estado anterior',
    canUndo: 'Se puede deshacer',
    notUndone: 'No se deshizo',
    undone: 'Importación deshecha',
    retry: 'Reintentar',
    cannotRead: 'No se pudo leer',
    noFolder: 'Sin carpeta',
  };

  const fixedEntries: [string, string][] = Object.entries(UI_TEXTS).flatMap(([key, value]) =>
    typeof value === 'string' ? [[key, value] as [string, string]] : [],
  );

  it('cada texto fijo dice exactamente lo aprobado, por clave, y no sobra ni falta ninguno', () => {
    expect(Object.fromEntries(fixedEntries)).toEqual(FIXED);
  });

  /**
   * Los que el boceto arma en dos piezas o que G2 cambió: el fragmento que sí está literal en el boceto.
   * - completeFromExcel: el título se pinta «Completar desde » + «Excel» resaltado.
   * - newIdNote: con `summary` en «Ya existe» (G2, punto 4) la nota ya no dice «lo de abajo es lo que haría
   *   Completar el existente»; queda su primera frase.
   */
  const IN_SKETCH_AS: Record<string, string> = {
    completeFromExcel: 'Completar desde ',
    newIdNote: 'Se crea un proyecto aparte con todo lo del libro;',
  };

  it.each(Object.entries(FIXED))('«%s» sale tal cual en el boceto aprobado', (key, text) => {
    const literal = IN_SKETCH_AS[key] ?? text;
    expect(SKETCH.includes(literal), literal).toBe(true);
  });

  it('textos con valores: los del boceto, con singular y plural', () => {
    expect(UI_TEXTS.projectsInBook(6)).toBe('6 proyectos en el libro');
    expect(UI_TEXTS.projectsInBook(1)).toBe('1 proyecto en el libro');
    expect(UI_TEXTS.step1Complete('P-014')).toBe(
      'Se usa solo el proyecto del libro con el ID P-014. Se llenan los campos vacíos y se agregan los elementos nuevos.',
    );
    expect(UI_TEXTS.inBookCount(6)).toBe('6 en el libro');
    expect(UI_TEXTS.whatToDo('P-014')).toBe('Qué hacer con P-014');
    expect(UI_TEXTS.more(12)).toBe('y 12 más');
    expect(UI_TEXTS.willCreate(2)).toBe('Se crearán 2');
    expect(UI_TEXTS.willCreate(1)).toBe('Se creará 1');
    expect(UI_TEXTS.willComplete(1)).toBe('Se completará 1');
    expect(UI_TEXTS.willComplete(3)).toBe('Se completarán 3');
    expect(UI_TEXTS.notImported(3)).toBe('No se importan 3');
    expect(UI_TEXTS.notImported(1)).toBe('No se importa 1');
    expect(UI_TEXTS.importN(3)).toBe('Importar 3 proyectos');
    expect(UI_TEXTS.importN(1)).toBe('Importar 1 proyecto');
    expect(UI_TEXTS.importN(0)).toBe('Importar 0 proyectos');
    expect(UI_TEXTS.willFill(5)).toBe('Se llenarán 5');
    expect(UI_TEXTS.willFill(1)).toBe('Se llenará 1');
    expect(UI_TEXTS.willAdd(2)).toBe('Se agregarán 2');
    expect(UI_TEXTS.willAdd(1)).toBe('Se agregará 1');
    expect(UI_TEXTS.differsNotApplied(2)).toBe('2 distintos no se aplican');
    expect(UI_TEXTS.differsNotApplied(1)).toBe('1 distinto no se aplica');
    expect(UI_TEXTS.onlyThisProject(6, 'P-014')).toBe('El libro trae 6 proyectos; solo se usa P-014.');
    expect(UI_TEXTS.onlyThisProject(1, 'P-014')).toBe('El libro trae 1 proyecto; solo se usa P-014.');
    expect(UI_TEXTS.completeProject('P-014')).toBe('Completar P-014');
    expect(UI_TEXTS.inBook('P-014')).toBe('En el libro: P-014');
    expect(UI_TEXTS.changes(27, 7)).toBe('27 llenados · 7 agregados');
    expect(UI_TEXTS.changes(1, 1)).toBe('1 llenado · 1 agregado');
    // El boceto arma estos con plantillas; el que sale entero en una pantalla (11) se comprueba literal.
    expect(SKETCH.includes(UI_TEXTS.importN(0))).toBe(true);
  });

  it('la confirmación de deshacer avisa de los borradores de lo creado (reservas T238), en el boceto', () => {
    expect(UI_TEXTS.createdDraftsToo(2)).toBe('y los borradores que hayas empezado en ellos');
    expect(UI_TEXTS.createdDraftsToo(1)).toBe('y los borradores que hayas empezado en él');
    expect(SKETCH.includes(UI_TEXTS.createdDraftsToo(2))).toBe(true);
  });

  it('la oferta de deshacer nombra lo creado y lo completado', () => {
    expect(UI_TEXTS.undoOffer(['P-018', 'P-019'], ['P-014'])).toBe(
      'La última importación creó P-018 y P-019 y completó P-014. Se puede deshacer hasta que cambies otro dato o cierres la app.',
    );
    expect(UI_TEXTS.undoOffer(['P-018'], [])).toBe(
      'La última importación creó P-018. Se puede deshacer hasta que cambies otro dato o cierres la app.',
    );
    expect(UI_TEXTS.undoOffer([], ['P-014', 'P-015', 'P-016'])).toBe(
      'La última importación completó P-014, P-015 y P-016. Se puede deshacer hasta que cambies otro dato o cierres la app.',
    );
    expect(UI_TEXTS.undoOffer([], [])).toBe(
      'Se puede deshacer la última importación hasta que cambies otro dato o cierres la app.',
    );
  });

  it('acciones de cada proyecto: literales de la página G1 §5', () => {
    expect(ACTION_LABELS.create).toBe('Crear');
    expect(ACTION_LABELS.complete).toBe('Completar el existente');
    expect(ACTION_LABELS.newId('P-020')).toBe('Crear con ID nuevo (P-020)');
    expect(ACTION_LABELS.completeOnly).toBe('Completar');
    for (const text of [
      ACTION_LABELS.create,
      ACTION_LABELS.complete,
      ACTION_LABELS.newId('P-0NN'),
      ACTION_LABELS.completeOnly,
    ])
      expect(FLAT.includes(`«${text}»`), text).toBe(true);
  });

  it('ningún texto de la interfaz lleva ruta, error crudo ni HTML', () => {
    const texts = [
      ...fixedEntries.map(([, text]) => text),
      UI_TEXTS.undoOffer(['P-018'], ['P-014']),
      UI_TEXTS.changes(2, 3),
    ];
    for (const text of texts)
      expect(text, text).not.toMatch(/[A-Za-z]:\\|\\\\|\/[\w.-]+\/|Error:|undefined|null|NaN|<\/?[a-z]/i);
  });
});
