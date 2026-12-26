import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ERROR_TEXTS, FILE_UNREADABLE, GROUP_LABELS, NOTHING_TO_IMPORT } from '../import/reasons';
import {
  confirmProjectIdMismatch,
  confirmFirstTaskWithReference,
  FILL_CUTOFF_LABEL,
  GROUP_SKIPPED_LABEL,
  KEY_DATE_NO_NAME,
  READER_REASONS,
  SCHEDULE_ERROR_CODES,
  SCHEDULE_ERROR_TEXTS,
  SCHEDULE_NOTHING_TO_IMPORT,
  addKeyDateLabel,
  addTaskLabel,
  baselineFillLabel,
  fillKeyDateLabel,
  fillTaskLabel,
  noticeBaselineOtherVersion,
  noticeBaselineNoVersion,
  noticeBookProjectMismatch,
  noticeCycle,
  noticeDependencyOtherActivity,
  noticeDependencyToSelf,
  noticeDependencyMissing,
  noticeDurationCorrected,
  noticeDurationInvalid,
  noticeDuplicateColumn,
  noticeDuplicateKeyDate,
  noticeKeyDateLinkMissing,
  noticeMetaMismatch,
  noticeMilestoneEmpty,
  noticeMilestoneUnknown,
  noticeMissingColumn,
  noticeNoKeyDatesSheet,
  noticeNoProjectSheet,
  noticeNotMilestoneCriterion,
  noticePercentCorrected,
  noticeProjectDatumDiffers,
  noticeTextClipped,
  noticeUnexpectedType,
  scheduleErrorText,
  skipLine,
  skipReasonActualDates,
  skipReasonDuplicateId,
  skipReasonNoActivity,
  skipReasonNoId,
  skipReasonPhase,
  skipReasonPlanDates,
  skippedKeyDateLabel,
  skippedTaskLabel,
  tooManyKeyDates,
  tooManyTasks,
} from './reasons';

// T344 — textos del cronograma (página formato-libro-cronograma.md §8.1 a §8.4; D-10). Cada texto se compara con la
// página: si la página cambia, la prueba falla. CR-35 a CR-40: motivos claros, sin ruta ni error crudo.

const PAGE = readFileSync(path.join(process.cwd(), '02-DOCS/wiki/pmo/formato-libro-cronograma.md'), 'utf8');
const SECTION8 = PAGE.slice(PAGE.indexOf('## 8. Textos en español'), PAGE.indexOf('## 9. Casos de prueba'));

/** Todo lo que va entre «…» al nivel superior (admite «…» anidados) en una línea de la página. */
const topLevelQuotes = (line: string): string[] =>
  [...line.matchAll(/«((?:[^«»]|«[^«»]*»)*)»/g)].map((m) => m[1] ?? '');

const TEMPLATES = new Set(SECTION8.split('\n').flatMap((line) => topLevelQuotes(line)));

const fill = (text: string, values: Record<string, string>): string =>
  text.replace(/\{([^}]+)\}/g, (whole, name: string) => values[name] ?? whole);

/** ¿Está `rendered` en la página, con los `{marcadores}` sustituidos por `values`? */
function inPage(rendered: string, values: Record<string, string> = {}): boolean {
  return [...TEMPLATES].some((template) => fill(template, values) === rendered);
}

const expectInPage = (rendered: string, values: Record<string, string> = {}): void => {
  expect(inPage(rendered, values), `no está en la página: ${rendered}`).toBe(true);
};

describe('§8.1 rechazos: un texto literal por código', () => {
  it('lista los 15 códigos y cada uno tiene su texto', () => {
    expect([...SCHEDULE_ERROR_CODES].sort()).toEqual(
      [
        'ConfirmationRequired',
        'DraftPending',
        'FileTooBig',
        'NewerScheduleBook',
        'NothingToUndo',
        'NotXlsx',
        'PreviewExpired',
        'PreviewStale',
        'ProjectsBook',
        'TargetNotInApp',
        'TooManyKeyDates',
        'TooManyTasks',
        'UndoStale',
        'Unexpected',
        'Unreadable',
      ].sort(),
    );
    for (const code of SCHEDULE_ERROR_CODES) expect(SCHEDULE_ERROR_TEXTS[code].length).toBeGreaterThan(0);
  });

  it('NotXlsx', () => {
    expect(scheduleErrorText('NotXlsx')).toBe(
      'Solo se pueden importar libros .xlsx. Los archivos .xlsm y .xls no se aceptan.',
    );
    expectInPage(scheduleErrorText('NotXlsx'));
  });

  it('FileTooBig', () => {
    expect(scheduleErrorText('FileTooBig')).toBe('El archivo pesa más de 10 MB, el máximo que se acepta.');
    expectInPage(scheduleErrorText('FileTooBig'));
  });

  it('Unreadable lleva el motivo del lector, sin punto doble', () => {
    expect(scheduleErrorText('Unreadable', { reason: 'No es un libro de cronograma: falta algo.' })).toBe(
      'No se pudo leer el libro: No es un libro de cronograma: falta algo.',
    );
    expectInPage(scheduleErrorText('Unreadable', { reason: 'X' }), { 'motivo del lector': 'X' });
  });

  it('Unreadable con el archivo que desapareció', () => {
    expect(scheduleErrorText('Unreadable', { reason: FILE_UNREADABLE })).toBe(
      'No se pudo leer el libro: El archivo no se pudo abrir.',
    );
    expectInPage(scheduleErrorText('Unreadable', { reason: FILE_UNREADABLE }));
  });

  it('ProjectsBook', () => {
    expect(scheduleErrorText('ProjectsBook')).toBe(
      'Este es un libro de proyectos, no de cronograma. Impórtalo desde Mis proyectos con «Importar desde Excel».',
    );
    expectInPage(scheduleErrorText('ProjectsBook'));
  });

  it('NewerScheduleBook', () => {
    expect(scheduleErrorText('NewerScheduleBook')).toBe(
      'Este libro de cronograma es de una versión más nueva de PULSE PMO. Actualiza la app para importarlo.',
    );
    expectInPage(scheduleErrorText('NewerScheduleBook'));
  });

  it('TooManyTasks(200, 60): tope 250, con cifras', () => {
    expect(tooManyTasks(200, 60)).toBe(
      'No se puede importar: el proyecto tiene 200 tareas y el libro trae 60 nuevas; el tope es 250 por cronograma. No cambió nada.',
    );
    expectInPage(tooManyTasks(200, 60), { n: '200', m: '60' });
    expect(scheduleErrorText('TooManyTasks', { have: 200, adds: 60 })).toBe(tooManyTasks(200, 60));
  });

  it('TooManyKeyDates(12, 1): tope 12, con cifras', () => {
    expect(tooManyKeyDates(12, 1)).toBe(
      'No se puede importar: el proyecto tiene 12 fechas clave y el libro trae 1 nuevas; el tope es 12 por cronograma. No cambió nada.',
    );
    expectInPage(tooManyKeyDates(12, 1), { n: '12', m: '1' });
    expectInPage(tooManyKeyDates(9, 5), { n: '9', m: '5' });
    expect(scheduleErrorText('TooManyKeyDates', { have: 9, adds: 5 })).toBe(tooManyKeyDates(9, 5));
  });

  it('TargetNotInApp', () => {
    expect(scheduleErrorText('TargetNotInApp', { id: 'P-007' })).toBe('El proyecto P-007 no está en la app.');
    expectInPage(scheduleErrorText('TargetNotInApp', { id: 'P-007' }), { id: 'P-007' });
  });

  it('DraftPending (D-10)', () => {
    expect(scheduleErrorText('DraftPending')).toBe(
      'Tienes cambios sin guardar en el cronograma. Guárdalos o descártalos y vuelve a importar.',
    );
    expectInPage(scheduleErrorText('DraftPending'));
  });

  it('ConfirmationRequired (D-10)', () => {
    expect(scheduleErrorText('ConfirmationRequired')).toBe('Confirma la importación para continuar.');
    expectInPage(scheduleErrorText('ConfirmationRequired'));
  });

  it('PreviewExpired y PreviewStale', () => {
    expect(scheduleErrorText('PreviewExpired')).toBe('La vista previa caducó. Vuelve a elegir el archivo.');
    expect(scheduleErrorText('PreviewStale')).toBe(
      'Los datos cambiaron desde la vista previa. Vuelve a elegir el archivo para verla actualizada.',
    );
    expectInPage(scheduleErrorText('PreviewExpired'));
    expectInPage(scheduleErrorText('PreviewStale'));
  });

  it('Unexpected, NothingToUndo y UndoStale', () => {
    expect(scheduleErrorText('Unexpected')).toBe('Algo falló y no se guardó nada. Vuelve a intentarlo.');
    expect(scheduleErrorText('NothingToUndo')).toBe('No hay ninguna importación que deshacer.');
    expect(scheduleErrorText('UndoStale')).toBe(
      'Ya no se puede deshacer: hubo otro cambio de datos después de importar.',
    );
    for (const code of ['Unexpected', 'NothingToUndo', 'UndoStale'] as const) {
      expectInPage(scheduleErrorText(code));
    }
  });

  it('los textos aprobados son los mismos que los de la importación de proyectos', () => {
    for (const code of [
      'NotXlsx',
      'FileTooBig',
      'Unreadable',
      'TargetNotInApp',
      'PreviewExpired',
      'PreviewStale',
      'Unexpected',
      'NothingToUndo',
      'UndoStale',
    ] as const) {
      expect(SCHEDULE_ERROR_TEXTS[code]).toBe(ERROR_TEXTS[code]);
    }
  });
});

describe('§8.1 motivos del lector nuevos (dentro de Unreadable)', () => {
  it('sin hoja Cronograma', () => {
    expect(READER_REASONS.noSheet).toBe('No es un libro de cronograma: no tiene la hoja «Cronograma».');
    expectInPage(READER_REASONS.noSheet);
  });

  it('sin fila de encabezados', () => {
    expect(READER_REASONS.noHeaderRow).toBe(
      'No es un libro de cronograma: en la hoja «Cronograma» falta la fila de encabezados (debe tener las columnas «ID» y «Actividad»).',
    );
    expectInPage(READER_REASONS.noHeaderRow);
  });

  it('falta una columna obligatoria', () => {
    expect(READER_REASONS.missingColumn('Fase')).toBe(
      'No es un libro de cronograma: la hoja «Cronograma» no tiene la columna «Fase».',
    );
    expectInPage(READER_REASONS.missingColumn('Fase'), { Fase: 'Fase' });
  });

  it('compuestos en Unreadable no duplican el punto', () => {
    expect(scheduleErrorText('Unreadable', { reason: READER_REASONS.noSheet })).toBe(
      'No se pudo leer el libro: No es un libro de cronograma: no tiene la hoja «Cronograma».',
    );
  });
});

describe('§8.2 grupos de la vista previa', () => {
  it('las etiquetas de grupo son las aprobadas y «No se importa» es nueva', () => {
    expect(GROUP_LABELS.adds).toBe('Se agregará');
    expect(GROUP_LABELS.fills).toBe('Se llenará');
    expect(GROUP_LABELS.differs).toBe('Distinto en el Excel');
    expect(GROUP_LABELS.notices).toBe('Avisos');
    expect(GROUP_SKIPPED_LABEL).toBe('No se importa');
    for (const label of ['Se agregará', 'Se llenará', 'Distinto en el Excel', 'No se importa', 'Avisos']) {
      expect(SECTION8).toContain(`«${label}»`);
    }
  });

  it('Se agregará', () => {
    expect(addTaskLabel('12', 'Pruebas de aceptación')).toBe('Tarea 12 · Pruebas de aceptación');
    expectInPage(addTaskLabel('12', 'Pruebas de aceptación'), {
      id: '12',
      actividad: 'Pruebas de aceptación',
    });
    expect(addKeyDateLabel('Salida a producción')).toBe('Fecha clave «Salida a producción»');
    expectInPage(addKeyDateLabel('Salida a producción'), { nombre: 'Salida a producción' });
  });

  it('Se llenará (tarea, fecha clave, fecha de corte, línea base)', () => {
    expect(fillTaskLabel('12', 'Inicio planificado')).toBe('Tarea 12 · Inicio planificado');
    expectInPage(fillTaskLabel('12', 'Inicio planificado'), { id: '12', campo: 'Inicio planificado' });
    expect(fillKeyDateLabel('Go live', 'Fecha')).toBe('Fecha clave «Go live» · Fecha');
    expectInPage(fillKeyDateLabel('Go live', 'Fecha'), { nombre: 'Go live', campo: 'Fecha' });
    expect(FILL_CUTOFF_LABEL).toBe('Fecha de corte');
    expectInPage(FILL_CUTOFF_LABEL);
    expect(baselineFillLabel('LB-2')).toBe('Línea base LB-2');
    expectInPage(baselineFillLabel('LB-2'), { versión: 'LB-2' });
  });

  it('No se importa (tarea y fecha clave)', () => {
    expect(skippedTaskLabel(7, '12')).toBe('Fila 7 del Excel · Tarea 12');
    expectInPage(skipLine(skippedTaskLabel(7, '12'), 'sin actividad.'), {
      n: '7',
      id: '12',
      motivo: 'sin actividad.',
    });
    expect(skippedKeyDateLabel(30, 'Go live')).toBe('Fila 30 del Excel · Fecha clave «Go live»');
    expectInPage(skipLine(skippedKeyDateLabel(30, 'Go live'), KEY_DATE_NO_NAME), {
      n: '30',
      nombre: 'Go live',
      motivo: KEY_DATE_NO_NAME,
    });
    expect(skipLine('Fila 7 del Excel · Tarea 12', 'sin actividad.')).toBe(
      'Fila 7 del Excel · Tarea 12: sin actividad.',
    );
  });

  it('«Nada que importar» es el aprobado', () => {
    expect(SCHEDULE_NOTHING_TO_IMPORT).toBe(NOTHING_TO_IMPORT);
    expectInPage(SCHEDULE_NOTHING_TO_IMPORT);
  });

  it('motivos de «No se importa»', () => {
    expect(skipReasonDuplicateId('7')).toBe(
      'el ID 7 está repetido en el libro; no se importa ninguna de sus filas.',
    );
    expectInPage(skipReasonDuplicateId('7'), { id: '7' });
    expect(skipReasonPhase('9')).toBe('la fase «9» no es un número del 1 al 7.');
    expectInPage(skipReasonPhase('9'), { valor: '9' });
    expect(skipReasonPhase('')).toBe('sin fase.');
    expectInPage(skipReasonPhase(''));
    expect(skipReasonNoActivity()).toBe('sin actividad.');
    expectInPage(skipReasonNoActivity());
    expect(skipReasonNoId()).toBe('sin ID: no se puede comparar con las tareas que ya hay.');
    expectInPage(skipReasonNoId());
    expect(skipReasonPlanDates('2026-01-05', '2026-02-01')).toBe(
      'el fin planificado (2026-01-05) es anterior al inicio planificado (2026-02-01).',
    );
    expectInPage(skipReasonPlanDates('2026-01-05', '2026-02-01'), {
      fin: '2026-01-05',
      inicio: '2026-02-01',
    });
    expect(skipReasonActualDates('2026-01-05', '2026-02-01')).toBe(
      'el fin real (2026-01-05) es anterior al inicio real (2026-02-01).',
    );
    expectInPage(skipReasonActualDates('2026-01-05', '2026-02-01'), {
      fin: '2026-01-05',
      inicio: '2026-02-01',
    });
    expect(KEY_DATE_NO_NAME).toBe('sin nombre.');
    expectInPage(KEY_DATE_NO_NAME);
  });
});

describe('§8.3 avisos', () => {
  it('corrección de % (formato es-ES)', () => {
    expect(noticePercentCorrected('12', 120)).toBe(
      'Tarea 12: el % de avance era 120 %; se importa como 100 %.',
    );
    expectInPage(noticePercentCorrected('12', 120), { id: '12', v: '120' });
    expect(noticePercentCorrected('12', 1234.5)).toContain('era 1.234,5 %');
  });

  it('corrección de duración', () => {
    expect(noticeDurationCorrected('12', 2.5, 3)).toBe(
      'Tarea 12: la duración era 2,5 días; se importa como 3 días.',
    );
    expectInPage(noticeDurationCorrected('12', 2.5, 3), { id: '12', v: '2,5', r: '3 días' });
    expect(noticeDurationCorrected('12', 2.5, 1)).toContain('se importa como 1 día.');
  });

  it('duración inválida', () => {
    expect(noticeDurationInvalid('12', 'abc')).toBe(
      'Tarea 12: la duración «abc» no es válida; se importa vacía.',
    );
    expectInPage(noticeDurationInvalid('12', 'abc'), { id: '12', v: 'abc' });
  });

  it('hito vacío, agrupado y con uno', () => {
    expect(noticeMilestoneEmpty(['3'])).toBe('La tarea 3 no tiene valor en «Hito»; se importa como No.');
    expect(noticeMilestoneEmpty(['3', '5', '9'])).toBe(
      '3 tareas sin valor en «Hito» se importan como No: 3, 5, 9.',
    );
    expectInPage(noticeMilestoneEmpty(['3']), { id: '3' });
    expect(TEMPLATES.has('{n} tareas sin valor en «Hito» se importan como No: {id}, {id}…')).toBe(true);
  });

  it('hito vacío: con muchos, lista los primeros 10 y termina en «…»', () => {
    const ids = Array.from({ length: 12 }, (_, i) => String(i + 1));
    expect(noticeMilestoneEmpty(ids)).toBe(
      '12 tareas sin valor en «Hito» se importan como No: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10…',
    );
  });

  it('hito no reconocido y criterio en tarea no hito', () => {
    expect(noticeMilestoneUnknown('12', 'quizá')).toBe('Tarea 12: «Hito» dice «quizá»; se importa como No.');
    expectInPage(noticeMilestoneUnknown('12', 'quizá'), { id: '12', v: 'quizá' });
    expect(noticeNotMilestoneCriterion('12')).toBe(
      'Tarea 12: el criterio de aceptación solo se guarda en tareas hito; no se importa.',
    );
    expectInPage(noticeNotMilestoneCriterion('12'), { id: '12' });
  });

  it('dependencias: inexistente, a sí misma, ciclo y a otra actividad (CR-38)', () => {
    expect(noticeDependencyMissing('12', '99')).toBe(
      'Tarea 12: depende de 99, que no existe; se importa sin dependencia.',
    );
    expectInPage(noticeDependencyMissing('12', '99'), { id: '12', dep: '99' });
    expect(noticeDependencyToSelf('12')).toBe('Tarea 12: depende de sí misma; se importa sin dependencia.');
    expectInPage(noticeDependencyToSelf('12'), { id: '12' });
    expect(noticeCycle('12', '12', '13')).toBe(
      'Tarea 12: su dependencia forma un ciclo (12 → 13 → 12); se importa sin dependencia.',
    );
    expectInPage(noticeCycle('12', '12', '13'), { id: '12', a: '12', b: '13' });
    expect(noticeDependencyOtherActivity('12', '5', 'Diseño', 'Pruebas')).toBe(
      'Tarea 12: depende de 5, que en el proyecto es «Diseño» y en el libro es «Pruebas». Revisa la dependencia.',
    );
    expectInPage(noticeDependencyOtherActivity('12', '5', 'Diseño', 'Pruebas'), {
      id: '12',
      dep: '5',
      'actividad en la app': 'Diseño',
      'actividad en el libro': 'Pruebas',
    });
  });

  it('fechas clave: actividad ligada y repetida', () => {
    expect(noticeKeyDateLinkMissing('Go live', '44')).toBe(
      'Fecha clave «Go live»: la actividad ligada 44 no existe; queda «Sin actividad ligada».',
    );
    expectInPage(noticeKeyDateLinkMissing('Go live', '44'), { nombre: 'Go live', id: '44' });
    expect(noticeDuplicateKeyDate('Go live')).toBe(
      'Fecha clave «Go live» repetida en el libro: se usa la primera.',
    );
    expectInPage(noticeDuplicateKeyDate('Go live'), { nombre: 'Go live' });
  });

  it('línea base (CR-39)', () => {
    expect(noticeBaselineOtherVersion('LB-2', 'LB-1')).toBe(
      'El libro trae la línea base «LB-2» y el proyecto tiene «LB-1»: no se importa ninguna fecha base.',
    );
    expectInPage(noticeBaselineOtherVersion('LB-2', 'LB-1'), {
      'versión libro': 'LB-2',
      'versión app': 'LB-1',
    });
    expect(noticeBaselineNoVersion()).toBe(
      'El libro trae fechas base sin versión de línea base: se importan y la versión queda vacía.',
    );
    expectInPage(noticeBaselineNoVersion());
  });

  it('datos del proyecto y ID del libro distinto (CR-40)', () => {
    expect(noticeProjectDatumDiffers('Nombre del proyecto')).toBe(
      'El dato «Nombre del proyecto» del proyecto es distinto en el libro y no se importa.',
    );
    expectInPage(noticeProjectDatumDiffers('Nombre del proyecto'), { rótulo: 'Nombre del proyecto' });
    expect(noticeBookProjectMismatch('P-002', 'P-001')).toBe(
      'Este libro es del proyecto P-002 y lo vas a importar en P-001.',
    );
    expectInPage(noticeBookProjectMismatch('P-002', 'P-001'), { 'id libro': 'P-002', 'id app': 'P-001' });
  });

  it('_meta distinto de la hoja Proyecto, hojas que faltan y columnas', () => {
    expect(noticeMetaMismatch('P-002')).toBe(
      'La hoja «_meta» indica el proyecto P-002, pero la hoja «Proyecto» trae otro; se usa el de la hoja.',
    );
    expectInPage(noticeMetaMismatch('P-002'), { id: 'P-002' });
    expect(noticeNoProjectSheet()).toBe(
      'El libro no trae la hoja «Proyecto»: no se importan la fecha de corte ni la versión de la línea base.',
    );
    expectInPage(noticeNoProjectSheet());
    expect(noticeNoKeyDatesSheet()).toBe(
      'El libro no trae la hoja «Fechas clave»; se importan solo las tareas.',
    );
    expectInPage(noticeNoKeyDatesSheet());
    expect(noticeMissingColumn('Notas')).toBe('La hoja «Cronograma» no tiene la columna «Notas».');
    expectInPage(noticeMissingColumn('Notas'), { Y: 'Notas' });
    expect(noticeDuplicateColumn('Notas')).toBe(
      'La hoja «Cronograma» tiene dos columnas «Notas»; se usa la primera.',
    );
    expectInPage(noticeDuplicateColumn('Notas'), { Y: 'Notas' });
  });

  it('valor de tipo inesperado y texto recortado', () => {
    expect(noticeUnexpectedType(3, 'Inicio planificado')).toBe(
      'En la hoja «Cronograma», 3 filas tienen un «Inicio planificado» que no se reconoce; se leen como vacías.',
    );
    expectInPage(noticeUnexpectedType(3, 'Inicio planificado'), { n: '3', Y: 'Inicio planificado' });
    expect(noticeUnexpectedType(1, 'Inicio planificado')).toBe(
      'En la hoja «Cronograma», 1 fila tiene un «Inicio planificado» que no se reconoce; se lee como vacía.',
    );
    expect(noticeTextClipped(1)).toBe('En la hoja «Cronograma», 1 texto era demasiado largo y se recortó.');
    expectInPage(noticeTextClipped(1));
    expect(noticeTextClipped(4)).toBe(
      'En la hoja «Cronograma», 4 textos eran demasiado largos y se recortaron.',
    );
  });
});

describe('§8.4 confirmaciones antes de aplicar', () => {
  it('ID del libro distinto', () => {
    const c = confirmProjectIdMismatch('P-002', 'P-001', 'Migración ERP');
    expect(c.text).toBe(
      'Este libro es del proyecto P-002 y lo vas a importar en P-001 · Migración ERP. ¿Importarlo de todos modos? Los datos del proyecto no cambian.',
    );
    expectInPage(c.text, { 'id libro': 'P-002', 'id app': 'P-001', nombre: 'Migración ERP' });
    expect(c.confirm).toBe('Importar en P-001');
    expectInPage(c.confirm, { 'id app': 'P-001' });
    expect(c.cancel).toBe('Cancelar');
    expectInPage(c.cancel);
  });

  it('primera tarea con valores de referencia (CR-19)', () => {
    const c = confirmFirstTaskWithReference();
    expect(c.text).toBe(
      'Este proyecto tiene hitos o % de avance capturados a mano. Al importar el cronograma, los hitos y el avance pasarán a calcularse del cronograma. Lo capturado se conserva como «Referencia (capturado a mano)» y deja de contar.',
    );
    expectInPage(c.text);
    expect(c.confirm).toBe('Importar el cronograma');
    expectInPage(c.confirm);
    expect(c.cancel).toBe('Cancelar');
  });
});

describe('formato de valores y ausencia de rutas', () => {
  it('el texto del libro se recorta a 200 caracteres con «…»', () => {
    const long = 'a'.repeat(250);
    const text = addTaskLabel('12', long);
    expect(text).toBe(`Tarea 12 · ${'a'.repeat(199)}…`);
    expect(skipReasonPhase(long)).toContain(`${'a'.repeat(199)}…`);
    expect(noticeMilestoneUnknown('1', long)).toContain(`${'a'.repeat(199)}…`);
  });

  it('quita caracteres de control del texto del libro', () => {
    expect(addKeyDateLabel('Go\nlive\t1')).toBe('Fecha clave «Go live 1»');
  });

  it('ninguna cadena incluye rutas ni extensiones técnicas', () => {
    const all = [
      ...SCHEDULE_ERROR_CODES.map((code) =>
        scheduleErrorText(code, { id: 'P-001', reason: 'x', have: 1, adds: 1 }),
      ),
      READER_REASONS.noSheet,
      READER_REASONS.noHeaderRow,
      READER_REASONS.missingColumn('ID'),
      noticeBaselineNoVersion(),
      noticeNoProjectSheet(),
      noticeNoKeyDatesSheet(),
      confirmFirstTaskWithReference().text,
      confirmProjectIdMismatch('P-2', 'P-1', 'N').text,
    ];
    for (const text of all) {
      expect(text).not.toMatch(/[A-Za-z]:\\|\\\\|\/Users\/|node_modules|\.ts\b|\bat \w+\.\w+ \(/);
    }
  });
});
