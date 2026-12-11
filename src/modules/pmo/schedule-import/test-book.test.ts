import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { precheck } from '../portfolio/read-workbook';
import { buildScheduleBook, scheduleBook, type ScheduleBookName } from './test-book';

// T341: cada libro sintético del constructor se abre con `exceljs` con las hojas y celdas que su caso de
// formato-libro-cronograma §9 necesita. Una afirmación principal por caso.

async function open(
  name: ScheduleBookName,
): Promise<{ wb: ExcelJS.Workbook; fileName: string; size: number }> {
  const { bytes, fileName } = await scheduleBook(name);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(bytes as never);
  return { wb, fileName, size: bytes.length };
}

const sheet = (wb: ExcelJS.Workbook, name: string): ExcelJS.Worksheet => {
  const ws = wb.getWorksheet(name);
  if (ws === undefined) throw new Error(`falta la hoja ${name}`);
  return ws;
};

/** Columna (1-based) del encabezado con ese texto exacto en esa fila. */
function columnOf(ws: ExcelJS.Worksheet, row: number, text: string): number {
  for (let c = 1; c <= ws.columnCount; c++) if (ws.getCell(row, c).value === text) return c;
  throw new Error(`falta la columna ${text}`);
}

const names = (wb: ExcelJS.Workbook): string[] => wb.worksheets.map((ws) => ws.name);

describe('constructor del libro 25 sintético (T341)', () => {
  it('§9.1 full: seis hojas, encabezado en la fila 5 y tareas desde la 6', async () => {
    const { wb } = await open('full');
    expect(names(wb)).toEqual([
      'Instrucciones',
      'Proyecto',
      'Cronograma',
      'Fechas clave',
      'Resumen',
      'Listas',
    ]);
    const ws = sheet(wb, 'Cronograma');
    expect(ws.getCell(5, 1).value).toBe('ID');
    expect(ws.getCell(5, 2).value).toBe('Fase (1 a 7)');
    expect(ws.getCell(6, 1).value).toBe('1');
    expect(ws.getCell(9, 4).value).toBe('Construir');
    expect(ws.getCell(10, 1).value).toBeNull();
  });

  it('§9.1 full: fechas como fecha de Excel, % con formato 0% y calculadas con valores falsos guardados', async () => {
    const ws = sheet((await open('full')).wb, 'Cronograma');
    expect(ws.getCell(6, columnOf(ws, 5, 'Inicio plan')).value).toEqual(new Date('2027-01-04T00:00:00.000Z'));
    const progress = ws.getCell(7, columnOf(ws, 5, '% avance'));
    expect(progress.value).toBe(0.5);
    expect(progress.numFmt).toBe('0%');
    expect(ws.getCell(6, columnOf(ws, 5, 'Estado')).value).toBe('Atrasada');
    expect(ws.getCell(6, columnOf(ws, 5, 'Peso')).value).toBe(99);
  });

  it('§9.1 full: Proyecto, Fechas clave y Resumen traen sus datos', async () => {
    const { wb } = await open('full');
    const project = sheet(wb, 'Proyecto');
    expect(project.getCell(5, 1).value).toBe('ID en el portafolio (opcional)');
    expect(project.getCell(5, 2).value).toBe('P-001');
    const keyDates = sheet(wb, 'Fechas clave');
    expect(keyDates.getCell(5, 1).value).toBe('Fecha clave');
    expect(keyDates.getCell(6, 1).value).toBe('Comité de arranque');
    expect(keyDates.getCell(6, 4).value).toBe('1');
  });

  it('§9.2 reordered: las mismas columnas en orden contrario', async () => {
    const ws = sheet((await open('reordered')).wb, 'Cronograma');
    expect(ws.getCell(5, 1).value).toBe('Criterio de aceptación');
    expect(ws.getCell(5, 21).value).toBe('ID');
    expect(ws.getCell(6, 21).value).toBe('1');
  });

  it('§9.2 plainHeaders: encabezados sin paréntesis', async () => {
    const ws = sheet((await open('plainHeaders')).wb, 'Cronograma');
    expect([
      ws.getCell(5, 2).value,
      ws.getCell(5, 6).value,
      ws.getCell(5, 7).value,
      ws.getCell(5, 9).value,
    ]).toEqual(['Fase', 'Frente', 'Hito', 'Duración']);
  });

  it('§9.2 upperHeaders: mayúsculas y sin tildes', async () => {
    const ws = sheet((await open('upperHeaders')).wb, 'Cronograma');
    expect(ws.getCell(5, 9).value).toBe('DURACION (DIAS)');
    expect(ws.getCell(5, 2).value).toBe('FASE (1 A 7)');
  });

  it('§9.2 reorderedPlainUpper: orden contrario y en mayúsculas a la vez', async () => {
    const ws = sheet((await open('reorderedPlainUpper')).wb, 'Cronograma');
    expect(ws.getCell(5, 21).value).toBe('ID');
    expect(ws.getCell(5, 1).value).toBe('CRITERIO DE ACEPTACION');
  });

  it('§9.3 header1: el encabezado está en la fila 1', async () => {
    const ws = sheet((await open('header1')).wb, 'Cronograma');
    expect(ws.getCell(1, 1).value).toBe('ID');
    expect(ws.getCell(2, 1).value).toBe('1');
  });

  it('§9.3 header20: el encabezado está en la fila 20', async () => {
    const ws = sheet((await open('header20')).wb, 'Cronograma');
    expect(ws.getCell(20, 1).value).toBe('ID');
    expect(ws.getCell(21, 1).value).toBe('1');
    expect(ws.getCell(5, 1).value).toBeNull();
  });

  it('§9.3 header21: el encabezado está en la fila 21, fuera de la búsqueda', async () => {
    const ws = sheet((await open('header21')).wb, 'Cronograma');
    expect(ws.getCell(21, 1).value).toBe('ID');
    for (let r = 1; r <= 20; r++) expect(ws.getCell(r, 2).value).not.toBe('Fase (1 a 7)');
  });

  it('§9.4 noScheduleSheet: no hay hoja Cronograma', async () => {
    expect(names((await open('noScheduleSheet')).wb)).not.toContain('Cronograma');
  });

  it('§9.4 portfolioBook: tiene Proyectos y no tiene Cronograma', async () => {
    const list = names((await open('portfolioBook')).wb);
    expect(list).toContain('Proyectos');
    expect(list).not.toContain('Cronograma');
  });

  it('§1 scheduleAndProjects: tiene Cronograma y también Proyectos', async () => {
    const list = names((await open('scheduleAndProjects')).wb);
    expect(list).toEqual(expect.arrayContaining(['Cronograma', 'Proyectos']));
  });

  it('§9.4 futureMeta: _meta oculta pmo-cronograma de versión 99', async () => {
    const meta = sheet((await open('futureMeta')).wb, '_meta');
    expect(meta.state).toBe('hidden');
    expect(meta.getCell(1, 2).value).toBe('99');
    expect(meta.getCell(2, 2).value).toBe('pmo-cronograma');
  });

  it('§1 currentMeta y otherMeta: _meta de versión 1, o de otro tipo', async () => {
    expect(sheet((await open('currentMeta')).wb, '_meta').getCell(1, 2).value).toBe('1');
    expect(sheet((await open('otherMeta')).wb, '_meta').getCell(2, 2).value).toBe('pmo-proyecto');
  });

  it('§1 metaProjectMismatch: _meta dice P-009 y la hoja Proyecto dice P-001', async () => {
    const { wb } = await open('metaProjectMismatch');
    expect(sheet(wb, '_meta').getCell(5, 2).value).toBe('P-009');
    expect(sheet(wb, 'Proyecto').getCell(5, 2).value).toBe('P-001');
  });

  it('§9.5 calculatedRows: filas vacías con calculadas guardadas hasta la fila 255', async () => {
    const ws = sheet((await open('calculatedRows')).wb, 'Cronograma');
    const status = columnOf(ws, 5, 'Estado');
    expect(ws.getCell(10, 1).value).toBeNull();
    expect(ws.getCell(10, status).value).toBe('No iniciada');
    expect(ws.getCell(255, status).value).toBe('No iniciada');
    expect(ws.getCell(256, status).value).toBeNull();
    expect(ws.getCell(255, columnOf(ws, 5, 'Peso')).value).toBe(1);
  });

  it('§9.6 cr37: ID 7 repetido, fase 9, fechas invertidas, % 120, duración 2,5, Hito vacío y dependencia inexistente', async () => {
    const ws = sheet((await open('cr37')).wb, 'Cronograma');
    const col = (h: string): number => columnOf(ws, 5, h);
    expect([ws.getCell(6, 1).value, ws.getCell(7, 1).value]).toEqual(['7', '7']);
    expect(ws.getCell(8, col('Fase (1 a 7)')).value).toBe(9);
    expect(ws.getCell(9, col('Fin plan')).value).toEqual(new Date('2027-03-01T00:00:00.000Z'));
    expect(ws.getCell(9, col('Inicio plan')).value).toEqual(new Date('2027-03-10T00:00:00.000Z'));
    expect(ws.getCell(10, col('Fin real')).value).toEqual(new Date('2027-03-01T00:00:00.000Z'));
    expect(ws.getCell(11, col('% avance')).value).toBe(1.2);
    expect(ws.getCell(12, col('Duración (días)')).value).toBe(2.5);
    expect(ws.getCell(13, col('Hito (Sí o No)')).value).toBeNull();
    expect(ws.getCell(14, col('Depende de (un solo ID)')).value).toBe('X-99');
    expect(ws.getCell(15, col('Hito (Sí o No)')).value).toBe('x');
    expect(ws.getCell(16, col('Fase (1 a 7)')).value).toBeNull();
    expect(ws.getCell(17, col('Actividad')).value).toBeNull();
    expect(ws.getCell(18, col('Duración (días)')).value).toBe(-3);
    expect(ws.getCell(19, 1).value).toBeNull();
    expect(ws.getCell(19, col('Actividad')).value).toBe('Sin ID');
  });

  it('§9.6 cr38: la tarea 5 depende de la 1', async () => {
    const ws = sheet((await open('cr38')).wb, 'Cronograma');
    expect(ws.getCell(7, 1).value).toBe('5');
    expect(ws.getCell(7, columnOf(ws, 5, 'Depende de (un solo ID)')).value).toBe('1');
    expect(ws.getCell(6, columnOf(ws, 5, 'Actividad')).value).toBe('Definir alcance');
  });

  it('§9.7 percents: 0,5 y 1,2 con formato %, 30 sin formato, «50 %», −0,1 y «50,5 %»', async () => {
    const ws = sheet((await open('percents')).wb, 'Cronograma');
    const c = columnOf(ws, 5, '% avance');
    const cells = [6, 7, 8, 9, 10, 11].map((r) => ws.getCell(r, c));
    expect(cells.map((x) => x.value)).toEqual([0.5, 1.2, 30, '50 %', -0.1, '50,5 %']);
    expect(cells.map((x) => x.numFmt === '0%')).toEqual([true, true, false, false, false, false]);
  });

  it('§9.8 fakeSummary: el Resumen dice 10 % y la tarea 89 %', async () => {
    const { wb } = await open('fakeSummary');
    expect(sheet(wb, 'Resumen').getCell(3, 2).value).toBe(0.1);
    const ws = sheet(wb, 'Cronograma');
    expect(ws.getCell(6, columnOf(ws, 5, '% avance')).value).toBe(0.89);
  });

  it('§9.9 projectDiffers: datos y ID distintos', async () => {
    const project = sheet((await open('projectDiffers')).wb, 'Proyecto');
    expect(project.getCell(4, 2).value).toBe('Otro nombre');
    expect(project.getCell(5, 2).value).toBe('P-777');
    expect(project.getCell(9, 2).value).toBe('Otro patrocinador');
  });

  it('§9.9 projectForm: formulario Dato | Valor con el rótulo a la izquierda', async () => {
    const project = sheet((await open('projectForm')).wb, 'Proyecto');
    expect(project.getCell(3, 1).value).toBe('Dato');
    expect(project.getCell(12, 1).value).toBe('Fecha de corte (opcional)');
    expect(project.getCell(12, 2).value).toEqual(new Date('2027-02-01T00:00:00.000Z'));
  });

  it('§9.9 projectTable: tabla de una fila con los rótulos arriba y los valores debajo', async () => {
    const project = sheet((await open('projectTable')).wb, 'Proyecto');
    expect(project.getCell(4, 1).value).toBe('Proyecto');
    expect(project.getCell(5, 1).value).toBe('Proyecto de ejemplo P-001');
    expect(project.getCell(4, 9).value).toBe('Fecha de corte (opcional)');
    expect(project.getCell(5, 9).value).toEqual(new Date('2027-02-01T00:00:00.000Z'));
  });

  it('§2 noProjectSheet y noKeyDatesSheet: faltan esas hojas', async () => {
    expect(names((await open('noProjectSheet')).wb)).not.toContain('Proyecto');
    expect(names((await open('noKeyDatesSheet')).wb)).not.toContain('Fechas clave');
  });

  it('§9.10 baselineV1, baselineV2, baselineNoVersion y baselineNone: versión y fechas base', async () => {
    const baseline = async (name: ScheduleBookName): Promise<unknown[]> => {
      const { wb } = await open(name);
      const project = sheet(wb, 'Proyecto');
      const ws = sheet(wb, 'Cronograma');
      return [
        project.getCell(13, 2).value,
        project.getCell(14, 2).value === null ? null : 'fecha',
        ws.getCell(6, columnOf(ws, 5, 'Inicio base')).value === null ? null : 'base',
      ];
    };
    expect(await baseline('baselineV1')).toEqual(['v1', 'fecha', 'base']);
    expect(await baseline('baselineV2')).toEqual(['v2', 'fecha', 'base']);
    expect(await baseline('baselineNoVersion')).toEqual([null, null, 'base']);
    expect(await baseline('baselineNone')).toEqual([null, null, null]);
  });

  it('§9.11 topes: 200 y 60 tareas, 12 y 1 fechas clave', async () => {
    const tasks = async (name: ScheduleBookName): Promise<number> => {
      const ws = sheet((await open(name)).wb, 'Cronograma');
      let n = 0;
      for (let r = 6; r <= ws.rowCount; r++) if (ws.getCell(r, 1).value !== null) n++;
      return n;
    };
    const keyDates = async (name: ScheduleBookName): Promise<number> => {
      const ws = sheet((await open(name)).wb, 'Fechas clave');
      let n = 0;
      for (let r = 6; r <= ws.rowCount; r++) if (ws.getCell(r, 1).value !== null) n++;
      return n;
    };
    expect([await tasks('tasks200'), await tasks('tasks60')]).toEqual([200, 60]);
    expect([await keyDates('keyDates12'), await keyDates('keyDates1')]).toEqual([12, 1]);
  });

  it('columnas: faltan Frente y Notas; falta Fase; Notas repetida', async () => {
    const missing = sheet((await open('missingColumns')).wb, 'Cronograma');
    const headers = (ws: ExcelJS.Worksheet): string[] =>
      Array.from({ length: ws.columnCount }, (_, i) => String(ws.getCell(5, i + 1).value));
    expect(headers(missing).filter((h) => h.startsWith('Frente') || h === 'Notas')).toEqual([]);
    expect(headers(sheet((await open('missingRequiredColumn')).wb, 'Cronograma'))).not.toContain(
      'Fase (1 a 7)',
    );
    expect(
      headers(sheet((await open('repeatedColumn')).wb, 'Cronograma')).filter((h) => h === 'Notas'),
    ).toHaveLength(2);
  });

  it('valores raros: fase como texto, fecha inválida, fecha dd/mm/aaaa, serie, ID numérico', async () => {
    const ws = sheet((await open('weirdValues')).wb, 'Cronograma');
    const col = (h: string): number => columnOf(ws, 5, h);
    expect(ws.getCell(6, col('Fase (1 a 7)')).value).toBe('3');
    expect(ws.getCell(6, col('Inicio plan')).value).toBe('no es fecha');
    expect(ws.getCell(6, col('Inicio real')).value).toBe('15/03/2027');
    expect(ws.getCell(6, col('Fin plan')).value).toBe(45_000);
    expect(ws.getCell(9, 1).value).toBe(3);
    expect(ws.getCell(7, col('Responsable')).value).toBe('gerente DE proyecto');
  });

  it('fórmulas y textos: una fórmula con resultado, una sin resultado y textos que empiezan con = + - @', async () => {
    const ws = sheet((await open('formulasAndText')).wb, 'Cronograma');
    const activity = ws.getCell(6, 4).value as ExcelJS.CellFormulaValue;
    expect(activity.formula).toBe('A1+1');
    expect(activity.result).toBe('Resultado guardado');
    expect((ws.getCell(7, 6).value as ExcelJS.CellFormulaValue).result).toBeUndefined();
    expect([ws.getCell(8, 4).value, ws.getCell(8, 21).value]).toEqual(['=SUM(A1:A2)', null]);
    expect(ws.getCell(8, 20).value).toBe('+cmd|calc');
    expect([ws.getCell(9, 4).value, ws.getCell(9, 20).value]).toEqual(['-1+2', '@SUM(A1)']);
  });

  it('texto largo: una nota de 6 000 caracteres', async () => {
    const ws = sheet((await open('longText')).wb, 'Cronograma');
    expect(String(ws.getCell(6, columnOf(ws, 5, 'Notas')).value)).toHaveLength(6000);
  });

  it('§9.13 xlsm y xls: el libro es válido pero el nombre del archivo es .xlsm o .xls', async () => {
    expect((await open('xlsm')).fileName).toBe('cronograma.xlsm');
    expect((await open('xls')).fileName).toBe('cronograma.xls');
  });

  it('§9.13 damaged, encrypted, over10MB y zipBomb: bytes que el examen previo rechaza', async () => {
    const refused = async (name: ScheduleBookName): Promise<string | null> => {
      const { bytes, fileName } = await scheduleBook(name);
      return precheck(bytes, fileName);
    };
    expect(await refused('damaged')).toContain('dañado');
    expect(await refused('encrypted')).toContain('contraseña');
    expect(await refused('over10MB')).toContain('10 MB');
    expect(await refused('zipBomb')).toContain('demasiado grande');
  });

  it('§9.13 embeddedImage: el libro lleva una imagen y el examen previo lo rechaza', async () => {
    const { bytes, fileName } = await scheduleBook('embeddedImage');
    expect(sheet((await open('embeddedImage')).wb, 'Instrucciones').getImages()).toHaveLength(1);
    expect(await precheck(bytes, fileName)).toContain('imágenes');
  });

  it('§9.13 tooManyRows: más de 2 000 filas en Cronograma y el examen previo lo rechaza', async () => {
    const { bytes, fileName } = await scheduleBook('tooManyRows');
    expect(await precheck(bytes, fileName)).toContain('demasiadas filas');
  });

  it('un libro válido pasa el examen previo', async () => {
    const { bytes, fileName } = await scheduleBook('full');
    expect(await precheck(bytes, fileName)).toBeNull();
  });

  it('buildScheduleBook sin argumentos arma el libro de ejemplo', async () => {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await buildScheduleBook()) as never);
    expect(names(wb)).toHaveLength(6);
  });
});
