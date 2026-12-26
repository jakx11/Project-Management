import { describe, expect, it } from 'vitest';
import type { BookTaskRow, ScheduleBookRead, ScheduleBookResult } from './book-types';
import { readScheduleBook } from './read-book';
import {
  buildScheduleBook,
  SAMPLE_PROJECT,
  scheduleBook,
  type ScheduleBookName,
  type ScheduleBookSpec,
} from './test-book';

// T342: pruebas de `readScheduleBook` (formato-libro-cronograma §9, casos 1 a 13). Los textos esperados son los
// literales de la página (§8.1 y §8.3), escritos aquí a mano: si el lector cambia una palabra, la prueba lo ve.

async function readNamed(name: ScheduleBookName): Promise<ScheduleBookResult> {
  const { bytes, fileName } = await scheduleBook(name);
  return readScheduleBook(new Uint8Array(bytes), fileName);
}

async function readSpec(spec: ScheduleBookSpec): Promise<ScheduleBookResult> {
  return readScheduleBook(new Uint8Array(await buildScheduleBook(spec)), 'cronograma.xlsx');
}

function ok(result: ScheduleBookResult): ScheduleBookRead {
  if ('unreadable' in result) throw new Error(`se esperaba un libro legible: ${result.unreadable}`);
  return result;
}

const readOk = async (name: ScheduleBookName): Promise<ScheduleBookRead> => ok(await readNamed(name));

const rowOf = (book: ScheduleBookRead, row: number): BookTaskRow => {
  const found = book.rows.find((r) => r.row === row);
  if (found === undefined) throw new Error(`no se leyó la fila ${String(row)}`);
  return found;
};

describe('readScheduleBook, caso 1: libro 25 con seis hojas y encabezado en la fila 5', () => {
  it('lee las tareas con su número de fila del Excel y todos sus campos', async () => {
    const book = await readOk('full');
    expect(book.rows.map((r) => [r.row, r.id])).toEqual([
      [6, '1'],
      [7, '2'],
      [8, '3'],
      [9, '4'],
    ]);
    expect(rowOf(book, 6)).toMatchObject({
      phase: 1,
      activity: 'Definir alcance',
      owner: 'PMO',
      front: 'Alcance',
      isMilestone: false,
      dependsOn: null,
      durationDays: 5,
      plannedStart: '2027-01-04',
      plannedEnd: '2027-01-08',
      actualStart: '2027-01-04',
      actualEnd: '2027-01-08',
      progressPct: 100,
      baselineStart: '2027-01-04',
      baselineEnd: '2027-01-08',
      notes: 'Sin novedad',
      acceptanceCriteria: null,
    });
    expect(rowOf(book, 7)).toMatchObject({ dependsOn: '1', progressPct: 50, front: null });
    expect(rowOf(book, 8)).toMatchObject({
      isMilestone: true,
      durationDays: 0,
      acceptanceCriteria: 'Acta firmada',
    });
  });

  it('lee las fechas clave, la fecha de corte y la línea base', async () => {
    const book = await readOk('full');
    expect(book.keyDateRows).toEqual([
      { row: 6, name: 'Comité de arranque', plannedDate: '2027-01-11', actualDate: null, linkedTaskId: '1' },
      {
        row: 7,
        name: 'Cierre del contrato',
        plannedDate: '2027-03-01',
        actualDate: '2027-03-02',
        linkedTaskId: '3',
      },
    ]);
    expect(book.project).toMatchObject({
      present: true,
      cutoffDate: '2027-02-01',
      baselineVersion: 'v1',
      baselineDate: '2027-01-05',
      bookProjectId: 'P-001',
    });
    expect(book.meta).toBeNull();
    expect(book.warnings).toEqual([]);
  });

  it('leer el mismo libro dos veces da lo mismo (CR-42, sin estado oculto)', async () => {
    expect(await readNamed('full')).toEqual(await readNamed('full'));
  });
});

describe('readScheduleBook, caso 2: columnas en otro orden, con y sin paréntesis, en mayúsculas', () => {
  it.each(['reordered', 'plainHeaders', 'upperHeaders', 'reorderedPlainUpper'] as const)(
    'el libro %s da el mismo resultado que el libro de referencia',
    async (name) => {
      expect(await readNamed(name)).toEqual(await readNamed('full'));
    },
  );
});

describe('readScheduleBook, caso 3: fila del encabezado', () => {
  it('con el encabezado en la fila 1 lee las tareas desde la fila 2', async () => {
    const book = await readOk('header1');
    expect(book.rows.map((r) => r.row)).toEqual([2, 3, 4, 5]);
    expect(book.rows[0]?.activity).toBe('Definir alcance');
  });

  it('con el encabezado en la fila 20 lo encuentra', async () => {
    const book = await readOk('header20');
    expect(book.rows.map((r) => r.row)).toEqual([21, 22, 23, 24]);
  });

  it('con el encabezado en la fila 21 no lo encuentra: «falta la fila de encabezados»', async () => {
    expect(await readNamed('header21')).toEqual({
      unreadable:
        'No es un libro de cronograma: en la hoja «Cronograma» falta la fila de encabezados (debe tener las columnas «ID» y «Actividad»).',
    });
  });
});

describe('readScheduleBook, caso 4: qué libro es', () => {
  it('sin hoja Cronograma: motivo del lector, sin código', async () => {
    expect(await readNamed('noScheduleSheet')).toEqual({
      unreadable: 'No es un libro de cronograma: no tiene la hoja «Cronograma».',
    });
  });

  it('libro de portafolio (tiene Proyectos y no Cronograma): código ProjectsBook', async () => {
    expect(await readNamed('portfolioBook')).toEqual({
      unreadable:
        'Este es un libro de proyectos, no de cronograma. Impórtelo desde Mis proyectos con «Importar desde Excel».',
      code: 'ProjectsBook',
    });
  });

  it('con Cronograma y también Proyectos se lee como libro de cronograma', async () => {
    expect((await readOk('scheduleAndProjects')).rows).toHaveLength(4);
  });

  it('_meta pmo-cronograma de versión futura: código NewerScheduleBook', async () => {
    expect(await readNamed('futureMeta')).toEqual({
      unreadable:
        'Este libro de cronograma es de una versión más nueva de PULSE PMO. Actualice la app para importarlo.',
      code: 'NewerScheduleBook',
    });
  });

  it('_meta pmo-cronograma versión 1: se lee y se devuelve', async () => {
    const book = await readOk('currentMeta');
    expect(book.meta).toEqual({ type: 'pmo-cronograma', schemaVersion: '1', projectId: 'P-001' });
    expect(book.warnings).toEqual([]);
  });

  it('_meta de otro tipo (pmo-proyecto) con hoja Cronograma: se lee como libro heredado y _meta se ignora', async () => {
    const book = await readOk('otherMeta');
    expect(book.meta).toBeNull();
    expect(book.rows).toHaveLength(4);
  });

  it('_meta y hoja Proyecto con distinto ID: gana la hoja y se avisa', async () => {
    const book = await readOk('metaProjectMismatch');
    expect(book.project.bookProjectId).toBe('P-001');
    expect(book.warnings).toContain(
      'La hoja «_meta» indica el proyecto P-009, pero la hoja «Proyecto» trae otro; se usa el de la hoja.',
    );
  });
});

describe('readScheduleBook, caso 5 (CR-41): filas vacías con calculadas guardadas', () => {
  it('CR-41: hasta la fila 255 con «No iniciada» y 1 guardados no son tareas', async () => {
    const book = await readOk('calculatedRows');
    expect(book.rows).toHaveLength(4);
    expect(book.warnings).toEqual([]);
  });

  it('CR-41: lo calculado nunca se lee, aunque el valor guardado difiera (Estado, Peso, Avance efectivo)', async () => {
    const book = await readOk('full');
    const row = rowOf(book, 6);
    expect(JSON.stringify(row)).not.toContain('Atrasada');
    expect(JSON.stringify(row)).not.toContain('99');
    expect(JSON.stringify(row)).not.toContain('Nombre calculado');
  });
});

describe('readScheduleBook, caso 6: los casos de CR-37 y CR-38', () => {
  it('CR-37: un ID repetido llega con todas sus filas (el plan las rechaza)', async () => {
    const book = await readOk('cr37');
    expect(book.rows.filter((r) => r.id === '7').map((r) => r.row)).toEqual([6, 7]);
  });

  it('CR-37: fase 9, sin fase y sin actividad llegan marcadas', async () => {
    const book = await readOk('cr37');
    expect(rowOf(book, 8)).toMatchObject({ phase: null, phaseRaw: '9' });
    expect(rowOf(book, 16)).toMatchObject({ phase: null, phaseRaw: null });
    expect(rowOf(book, 17).activity).toBeNull();
  });

  it('CR-37: fechas invertidas llegan tal cual (el plan decide)', async () => {
    const book = await readOk('cr37');
    expect(rowOf(book, 9)).toMatchObject({ plannedStart: '2027-03-10', plannedEnd: '2027-03-01' });
    expect(rowOf(book, 10)).toMatchObject({ actualStart: '2027-03-10', actualEnd: '2027-03-01' });
  });

  it('CR-37: % 120 entra con 100 marcado «clamped» y con lo que traía', async () => {
    const row = rowOf(await readOk('cr37'), 11);
    expect(row).toMatchObject({ progressPct: 100, progressMark: 'clamped', progressOriginal: 120 });
  });

  it('CR-37: duración 2,5 entra como 3 marcada «rounded»; negativa, vacía con marca «invalid»', async () => {
    const book = await readOk('cr37');
    expect(rowOf(book, 12)).toMatchObject({ durationDays: 3, durationMark: 'rounded', durationRaw: '2.5' });
    expect(rowOf(book, 18)).toMatchObject({
      id: '18',
      durationDays: null,
      durationMark: 'invalid',
      durationRaw: '-3',
    });
  });

  it('CR-37: Hito vacío entra como No marcado «empty»; «x» entra como No marcado «unrecognized»', async () => {
    const book = await readOk('cr37');
    expect(rowOf(book, 13)).toMatchObject({ isMilestone: false, milestoneMark: 'empty', milestoneRaw: null });
    expect(rowOf(book, 15)).toMatchObject({
      isMilestone: false,
      milestoneMark: 'unrecognized',
      milestoneRaw: 'x',
    });
  });

  it('CR-37: una dependencia inexistente y una fila sin ID llegan tal cual', async () => {
    const book = await readOk('cr37');
    expect(rowOf(book, 14).dependsOn).toBe('X-99');
    expect(rowOf(book, 19)).toMatchObject({ id: null, activity: 'Sin ID' });
  });

  it('CR-38: la dependencia a la tarea 1 llega con el ID y la actividad de cada fila', async () => {
    const book = await readOk('cr38');
    expect(rowOf(book, 7)).toMatchObject({ id: '5', dependsOn: '1' });
    expect(rowOf(book, 6)).toMatchObject({ id: '1', activity: 'Definir alcance' });
  });
});

describe('readScheduleBook, caso 7: % de avance', () => {
  it('CR-37: 0,5 con formato %, 1,2 con formato % (→ 100), 30 sin formato, «50 %», −0,1, «50,5 %», texto y 0', async () => {
    const book = await readOk('percents');
    expect(book.rows.map((r) => r.progressPct)).toEqual([50, 100, 30, 50, null, 50.5, null, 0]);
    expect(book.rows.map((r) => r.progressMark)).toEqual([
      undefined,
      'clamped',
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
    expect(rowOf(book, 7).progressOriginal).toBe(120);
  });

  it('CR-37: un % negativo o no numérico queda vacío con un aviso agrupado', async () => {
    expect((await readOk('percents')).warnings).toEqual([
      'En la hoja «Cronograma», 2 filas tienen un «% avance» que no se reconoce; se leen como vacías.',
    ]);
  });
});

describe('readScheduleBook, caso 8: el Resumen falso', () => {
  it('CR-41: el Resumen dice 10 % y la tarea 89 %: se lee el 89 y nada del Resumen', async () => {
    const book = await readOk('fakeSummary');
    expect(book.rows).toHaveLength(1);
    expect(book.rows[0]?.progressPct).toBe(89);
    expect(book.project.cutoffDate).toBe('2027-02-01');
    expect(JSON.stringify(book)).not.toContain('"progressPct":10');
  });
});

describe('readScheduleBook, caso 9: hoja Proyecto', () => {
  it('lee los datos del proyecto y el ID que trae el libro cuando difieren de la app (CR-40)', async () => {
    const { project } = await readOk('projectDiffers');
    expect(project).toMatchObject({
      name: 'Otro nombre',
      bookProjectId: 'P-777',
      sponsor: 'Otro patrocinador',
      businessOwner: 'Área Uno',
      itBusinessPartner: 'Socio Uno',
      projectManager: 'Gerente Uno',
      governanceLevel: 'Estándar',
      startDate: '2027-01-04',
    });
  });

  it('formulario «Dato | Valor» y tabla de una fila dan los mismos datos', async () => {
    const form = (await readOk('projectForm')).project;
    const table = (await readOk('projectTable')).project;
    expect(table).toEqual(form);
    expect(form).toMatchObject({
      cutoffDate: '2027-02-01',
      baselineVersion: 'v1',
      name: 'Proyecto de ejemplo P-001',
    });
  });

  it.each(['form', 'table'] as const)(
    'en %s, un valor vacío no toma el rótulo ni el valor vecino',
    async (projectLayout) => {
      const { project } = ok(
        await readSpec({ projectLayout, project: { ...SAMPLE_PROJECT, cutoffDate: null } }),
      );
      expect(project.cutoffDate).toBeNull();
      expect(project.baselineVersion).toBe('v1');
      expect(project.startDate).toBe('2027-01-04');
    },
  );

  it('sin hoja Proyecto: aviso y se importa el resto', async () => {
    const book = await readOk('noProjectSheet');
    expect(book.project).toMatchObject({
      present: false,
      cutoffDate: null,
      baselineVersion: null,
      bookProjectId: null,
    });
    expect(book.warnings).toEqual([
      'El libro no trae la hoja «Proyecto»: no se importan la fecha de corte ni la versión de la línea base.',
    ]);
    expect(book.rows).toHaveLength(4);
  });

  it('sin hoja Fechas clave: aviso y se importan las tareas', async () => {
    const book = await readOk('noKeyDatesSheet');
    expect(book.keyDateRows).toEqual([]);
    expect(book.warnings).toEqual(['El libro no trae la hoja «Fechas clave»; se importan solo las tareas.']);
    expect(book.rows).toHaveLength(4);
  });
});

describe('readScheduleBook, caso 10: línea base (§5.3)', () => {
  it('libro con versión v1: versión, fecha y fechas base de las tareas', async () => {
    const book = await readOk('baselineV1');
    expect(book.project).toMatchObject({ baselineVersion: 'v1', baselineDate: '2027-01-05' });
    expect(rowOf(book, 6)).toMatchObject({ baselineStart: '2027-01-04', baselineEnd: '2027-01-08' });
  });

  it('libro con otra versión (v2)', async () => {
    expect((await readOk('baselineV2')).project).toMatchObject({
      baselineVersion: 'v2',
      baselineDate: '2027-02-02',
    });
  });

  it('fechas base sin versión: la versión llega vacía y las fechas base de las tareas están', async () => {
    const book = await readOk('baselineNoVersion');
    expect(book.project).toMatchObject({ baselineVersion: null, baselineDate: null });
    expect(rowOf(book, 6).baselineStart).toBe('2027-01-04');
  });

  it('sin versión ni fechas base: todo vacío', async () => {
    const book = await readOk('baselineNone');
    expect(book.project).toMatchObject({ baselineVersion: null, baselineDate: null });
    expect(book.rows.every((r) => r.baselineStart === null && r.baselineEnd === null)).toBe(true);
  });
});

describe('readScheduleBook, caso 11: topes (CR-36)', () => {
  it('CR-36: entrega las 200 tareas y las 60 de otro libro sin recortar (el tope de 250 lo aplica el plan)', async () => {
    expect((await readOk('tasks200')).rows).toHaveLength(200);
    expect((await readOk('tasks60')).rows).toHaveLength(60);
  });

  it('CR-36: entrega las 12 fechas clave y la 1 de otro libro', async () => {
    expect((await readOk('keyDates12')).keyDateRows).toHaveLength(12);
    expect((await readOk('keyDates1')).keyDateRows).toHaveLength(1);
  });
});

describe('readScheduleBook, caso 12: el mismo libro dos veces', () => {
  it('CR-42: dos lecturas del mismo archivo son idénticas, incluidos los números de fila', async () => {
    const { bytes, fileName } = await scheduleBook('cr37');
    const first = await readScheduleBook(new Uint8Array(bytes), fileName);
    const second = await readScheduleBook(new Uint8Array(bytes), fileName);
    expect(second).toEqual(first);
  });
});

describe('readScheduleBook, caso 13: errores del libro no confiable (CR-35)', () => {
  const FILE_ERRORS: [ScheduleBookName, string][] = [
    ['xlsm', 'Este formato (.xlsm, con macros) no se admite. Guarde el libro como .xlsx.'],
    ['xls', 'Este formato (.xls, Excel antiguo) no se admite. Guarde el libro como .xlsx.'],
    ['damaged', 'El archivo está dañado y no se puede abrir como libro de Excel (.xlsx).'],
    ['encrypted', 'El archivo está protegido con contraseña y no se puede leer. Guárdelo sin contraseña.'],
    ['over10MB', 'El archivo es demasiado grande para ser un libro PULSE (más de 10 MB).'],
    ['zipBomb', 'El libro es demasiado grande una vez abierto para ser un libro PULSE.'],
    [
      'embeddedImage',
      'El libro contiene elementos que un libro PULSE no lleva (imágenes, macros u otros archivos incrustados). Guárdelo sin ellos.',
    ],
    ['tooManyRows', 'Una hoja tiene demasiadas filas para ser un libro PULSE (más de 2 000).'],
  ];

  it.each(FILE_ERRORS)(
    'CR-35: %s se rechaza con el motivo aprobado y sin ruta técnica',
    async (name, reason) => {
      const result = await readNamed(name);
      expect(result).toEqual({ unreadable: reason });
      expect(reason).not.toMatch(/[\\/]|\.xml|Error|undefined/);
    },
  );

  it('CR-35: nunca lanza ante bytes cualquiera', async () => {
    for (const bytes of [
      new Uint8Array(0),
      new Uint8Array([1, 2, 3]),
      new Uint8Array([0x50, 0x4b, 0x03, 0x04]),
    ]) {
      const result = await readScheduleBook(bytes, 'x.xlsx');
      expect('unreadable' in result).toBe(true);
    }
  });

  it('CR-35: sin columna obligatoria (Fase) se rechaza el libro entero con la columna nombrada', async () => {
    expect(await readNamed('missingRequiredColumn')).toEqual({
      unreadable: 'No es un libro de cronograma: la hoja «Cronograma» no tiene la columna «Fase».',
    });
  });

  it('CR-35: una extensión rara se rechaza por su nombre, no por su contenido', async () => {
    const { bytes } = await scheduleBook('full');
    expect(await readScheduleBook(new Uint8Array(bytes), 'cronograma.csv')).toEqual({
      unreadable: 'Solo se leen libros .xlsx; la extensión «.csv» no se admite.',
    });
  });
});

describe('readScheduleBook: columnas, valores y entrada no confiable', () => {
  it('avisa de las columnas que el libro 25 trae y faltan, y no avisa de las calculadas', async () => {
    const book = await readOk('missingColumns');
    expect(book.warnings).toEqual([
      'La hoja «Cronograma» no tiene la columna «Frente».',
      'La hoja «Cronograma» no tiene la columna «Notas».',
    ]);
    expect(rowOf(book, 6)).toMatchObject({ front: null, notes: null });
  });

  it('con una columna repetida gana la primera y se avisa', async () => {
    const book = await readOk('repeatedColumn');
    expect(book.warnings).toEqual(['La hoja «Cronograma» tiene dos columnas «Notas»; se usa la primera.']);
    expect(rowOf(book, 6).notes).toBe('Sin novedad');
  });

  it('tipos: fase como texto, fecha dd/mm/aaaa, serie, «SI», responsable sugerido, duración como texto, ID numérico', async () => {
    const book = await readOk('weirdValues');
    expect(rowOf(book, 6)).toMatchObject({
      phase: 3,
      plannedStart: null,
      actualStart: '2027-03-15',
      plannedEnd: '2023-03-15',
    });
    expect(rowOf(book, 7)).toMatchObject({
      phase: 3,
      isMilestone: true,
      owner: 'Gerente de proyecto',
      durationDays: 7,
    });
    expect(rowOf(book, 8)).toMatchObject({ phase: null, phaseRaw: '8', isMilestone: true });
    expect(rowOf(book, 9)).toMatchObject({
      id: '3',
      isMilestone: false,
      durationDays: 1,
      durationMark: 'rounded',
    });
    expect(book.warnings).toEqual([
      'En la hoja «Cronograma», 1 fila tiene un «Inicio planificado» que no se reconoce; se lee como vacía.',
    ]);
  });

  it('fórmulas: solo el resultado guardado; sin resultado, vacío', async () => {
    const book = await readOk('formulasAndText');
    expect(rowOf(book, 6).activity).toBe('Resultado guardado');
    expect(rowOf(book, 7)).toMatchObject({ activity: 'Con fórmula sin resultado', front: null });
  });

  it('un texto que empieza con =, +, - o @ se conserva como texto', async () => {
    const book = await readOk('formulasAndText');
    expect(rowOf(book, 8)).toMatchObject({ activity: '=SUM(A1:A2)', notes: '+cmd|calc' });
    expect(rowOf(book, 9)).toMatchObject({ activity: '-1+2', notes: '@SUM(A1)' });
  });

  it('un texto de más de 5 000 caracteres se recorta con aviso', async () => {
    const book = await readOk('longText');
    expect(book.rows[0]?.notes).toHaveLength(5000);
    expect(book.warnings).toEqual(['En la hoja «Cronograma», 1 texto era demasiado largo y se recortó.']);
  });

  it('no lee más de 2 000 filas por hoja: una hoja con 2 001 se rechaza', async () => {
    const result = await readNamed('tooManyRows');
    expect('unreadable' in result).toBe(true);
  });
});
