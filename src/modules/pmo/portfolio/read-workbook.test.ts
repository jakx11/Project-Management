import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ControlPointRecord } from '../model';
import { classify } from '../domain/classify';
import { ANNEX_A_PARAMS, WEIGHTED_FACTORS, type TeamParams } from '../domain/types';
import { buildScheduleBook } from '../schedule-import/test-book';
import { transferWorkbookBytes } from '../export/transfer-test-book';
import { readWorkbook, scanZip, type RawProject, type WorkbookRead } from './read-workbook';
import {
  bigSheetWorkbook,
  deflatedZeros,
  rawZip,
  workbookParts,
  buildWorkbook,
  encryptedWorkbook,
  sampleProject,
  workbookWithSheets,
  workbookWithoutSheets,
  zipBomb,
  type SyntheticProject,
} from './test-fixtures';

// Camino feliz del lector (T101/T102): casos 1 a 3 y 5 a 7 de la sección 12 de
// `02-DOCS/wiki/pmo/formato-lectura-portafolio.md`. Los libros son sintéticos.

async function read(bytes: Uint8Array, name = 'libro.xlsx'): Promise<WorkbookRead> {
  const result = await readWorkbook(bytes, name);
  if ('unreadable' in result) throw new Error(`no se pudo leer: ${result.unreadable}`);
  return result;
}

/** Los siete PC capturados (el exportador siempre escribe siete filas). */
const allPcs = (): ControlPointRecord[] =>
  ([1, 2, 3, 4, 5, 6, 7] as const).map((n) => ({
    n,
    plannedDate: `2027-0${String(n)}-10`,
    actualDate: n < 3 ? `2027-0${String(n)}-11` : null,
    decision: n < 3 ? 'Aprobar' : 'Pendiente',
    approver: `Aprobador ${String(n)}`,
    cyberOtConformity: n === 2 ? 'Conforme' : 'No aplica',
    notes: n === 3 ? 'Una observación' : null,
  }));

const commonProject = (id = 'P-001'): SyntheticProject => {
  const base = sampleProject(id);
  return {
    ...base,
    general: { ...base.general, sponsor: null, location: null },
    controlPoints: allPcs(),
    raid: base.raid.map((r) => ({ ...r, affectedAnchor: null })),
  };
};

describe('readWorkbook — libro original (caso 1)', () => {
  it('lee los proyectos con todos sus campos, el autor de «Archivo» B4 y el rango de IDs', async () => {
    const project = commonProject('P-700');
    const bytes = await buildWorkbook({
      layout: 'original',
      projects: [project, commonProject('P-701')],
      author: 'Nombre Apellido',
      idRange: [700, 799],
    });

    const result = await read(bytes, 'PULSE_Datos_de_Proyectos_Uno.xlsx');

    expect(result.author).toBe('Nombre Apellido');
    expect(result.idRange).toEqual(['P-700', 'P-799']);
    expect(result.projects.map((p) => p.sourceId)).toEqual(['P-700', 'P-701']);
    const first = result.projects[0];
    expect(first?.general).toEqual(project.general);
    expect(first?.classification).toEqual({
      factors: project.classification.factors,
      techChecklist: null,
      techForced: true,
      anchors: project.classification.anchors,
    });
    expect(first?.controlPoints).toEqual(project.controlPoints);
    expect(first?.milestones).toEqual(project.milestones);
    expect(first?.raid).toEqual(project.raid);
    expect(first?.tests).toEqual(project.tests);
    expect(first?.benefits).toEqual(project.benefits);
  });

  it('un libro original completo no da avisos de archivo', async () => {
    const bytes = await buildWorkbook({
      layout: 'original',
      projects: [commonProject()],
      author: 'Nombre Apellido',
      idRange: [1, 99],
    });
    expect((await read(bytes)).warnings).toEqual([]);
  });
});

describe('readWorkbook — libro exportado por la app (caso 2)', () => {
  it('lee el autor de _meta, sin rango, con Patrocinador, Ubicación, lista de complejidad y ancla afectada', async () => {
    const project = sampleProject('P-001', {
      classification: {
        ...sampleProject().classification,
        techChecklist: [true, false, true, false, false, false],
        techForced: false,
      },
    });
    const bytes = await buildWorkbook({ layout: 'app', projects: [project], author: 'ana.prueba' });

    const result = await read(bytes, 'P-001.xlsx');

    expect(result.author).toBe('ana.prueba');
    expect(result.idRange).toBeNull();
    const p = result.projects[0];
    expect(p?.general.sponsor).toBe('Patrocinador Uno');
    expect(p?.general.location).toBe('Sede Uno');
    expect(p?.classification.techChecklist).toEqual([true, false, true, false, false, false]);
    expect(p?.classification.techForced).toBe(false);
    expect(p?.raid[1]?.affectedAnchor).toBe('ot');
    expect(p?.general.name).toBe(project.general.name);
  });
});

describe('readWorkbook — equivalencia original ↔ exportado', () => {
  it('el mismo proyecto leído de un libro original y de uno exportado da los mismos proyectos', async () => {
    const project = commonProject('P-001');
    const original = await read(await buildWorkbook({ layout: 'original', projects: [project] }));
    const exported = await read(await buildWorkbook({ layout: 'app', projects: [project] }));

    expect(exported.projects).toEqual(original.projects);
  });
});

describe('readWorkbook — nombres tolerantes (casos 5 a 7)', () => {
  it('encuentra las hojas con mayúsculas, sin tildes y con espacios en los bordes', async () => {
    const bytes = await buildWorkbook({
      layout: 'original',
      projects: [commonProject()],
      mutate: (wb) => {
        const rename = (from: string, to: string) => {
          const ws = wb.getWorksheet(from);
          // exceljs compara los nombres sin mayúsculas, también contra la propia hoja: se renombra en dos pasos.
          if (ws === undefined) return;
          ws.name = `temporal ${from}`;
          ws.name = to;
        };
        rename('Clasificación', '  clasificacion ');
        rename('Puntos de Control', 'PUNTOS DE CONTROL');
        rename('Proyectos', 'PROYECTOS');
      },
    });
    const result = await read(bytes);
    expect(result.projects[0]?.classification.factors.businessImpact).toBe(4);
    expect(result.projects[0]?.controlPoints).toHaveLength(7);
  });

  it('lee por nombre aunque las columnas vengan en otro orden y con columnas extra intercaladas', async () => {
    const project = commonProject();
    const bytes = await buildWorkbook({
      layout: 'original',
      projects: [project],
      mutate: (wb) => {
        const ws = wb.getWorksheet('Hitos');
        if (ws === undefined) throw new Error('falta Hitos');
        // Columna extra desconocida al principio de los datos y al medio, y «Hito»/«Estado» intercambiadas.
        ws.spliceColumns(3, 0, ['x', 'x', 'x', 'Columna desconocida', 'a', 'b']);
        const header = ws.getRow(4);
        const hito = header.values as unknown[];
        const iHito = hito.indexOf('Hito');
        const iEstado = hito.indexOf('Estado');
        for (let r = 4; r <= ws.rowCount; r++) {
          const row = ws.getRow(r);
          const a = row.getCell(iHito).value;
          row.getCell(iHito).value = row.getCell(iEstado).value;
          row.getCell(iEstado).value = a;
        }
      },
    });
    const result = await read(bytes);
    expect(result.projects[0]?.milestones).toEqual(project.milestones);
  });

  it('acepta «Nivel de gobierno» y «Tipo de proyecto» intercambiadas (el original y la app las tienen al revés)', async () => {
    const project = commonProject();
    const original = await read(await buildWorkbook({ layout: 'original', projects: [project] }));
    expect(original.projects[0]?.general.projectType).toBe('Aplicaciones');
    const exported = await read(await buildWorkbook({ layout: 'app', projects: [project] }));
    expect(exported.projects[0]?.general.projectType).toBe('Aplicaciones');
  });

  it('acepta las anclas con y sin «Ancla: » y los PC con y sin raya, con el número por PCn', async () => {
    const project = commonProject();
    const bytes = await buildWorkbook({
      layout: 'original',
      projects: [project],
      mutate: (wb) => {
        const pcs = wb.getWorksheet('Puntos de Control');
        if (pcs === undefined) throw new Error('falta PC');
        pcs.getCell(5, 3).value = 'PC1 Listo para el kickoff'; // sin raya
        pcs.getCell(6, 3).value = 'PC2 – Listo para iniciar la planificación'; // con raya
        pcs.getCell(7, 3).value = 'PC3 listo para ejecutar'; // número con nombre distinto
        const cls = wb.getWorksheet('Clasificación');
        if (cls === undefined) throw new Error('falta Clasificación');
        cls.getCell(4, 13).value = 'Ciberseguridad'; // sin prefijo
      },
    });
    const result = await read(bytes);
    expect(result.projects[0]?.controlPoints.map((c) => c.n)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(result.projects[0]?.classification.anchors).toEqual(project.classification.anchors);
  });
});

// ---------------------------------------------------------------------------------------------------------
// Hojas, filas, autor y rango (casos 8 a 14 y 31 a 33)

const original = (projects = [commonProject()], extra: Partial<Parameters<typeof buildWorkbook>[0]> = {}) =>
  buildWorkbook({ layout: 'original', projects, author: 'Nombre Apellido', idRange: [1, 99], ...extra });

const sheetOf = (wb: ExcelJS.Workbook, name: string): ExcelJS.Worksheet => {
  const ws = wb.getWorksheet(name);
  if (ws === undefined) throw new Error(`falta la hoja ${name}`);
  return ws;
};

describe('readWorkbook — libro de cronograma (CR-31, T353; cambios-excel-proyecto-y-copia §4.1)', () => {
  it('exportado por la app (`_meta` pmo-cronograma): devuelve autor y fecha, sin rechazo', async () => {
    const bytes = await buildScheduleBook({ meta: { type: 'pmo-cronograma', schemaVersion: '1' } });
    expect(await readWorkbook(bytes, 'cronograma.xlsx')).toMatchObject({
      projects: [],
      warnings: [],
      scheduleBook: { author: 'Autor de prueba', generatedAt: '2027-03-02T09:30:00.000Z' },
    });
  });

  it('heredado (hoja «Cronograma», sin `_meta`): libro de cronograma con autor y fecha vacíos', async () => {
    const bytes = await buildScheduleBook();
    expect(await readWorkbook(bytes, 'cronograma.xlsx')).toMatchObject({
      projects: [],
      scheduleBook: { author: null, generatedAt: null },
    });
  });

  it('solo `_meta` pmo-cronograma, sin hoja «Cronograma»: también es libro de cronograma', async () => {
    const bytes = await buildScheduleBook({
      meta: { type: 'pmo-cronograma', schemaVersion: '1' },
      omitSheets: ['Cronograma'],
    });
    expect(await readWorkbook(bytes, 'c.xlsx')).toHaveProperty('scheduleBook');
  });

  it('con hoja «Proyectos» no es libro de cronograma: se lee como libro de proyectos', async () => {
    const bytes = await buildScheduleBook({ extraSheets: ['Proyectos'] });
    const result = await readWorkbook(bytes, 'c.xlsx');
    expect(result).not.toHaveProperty('scheduleBook');
    expect(result).toHaveProperty('projects');
  });

  it('los topes van antes: demasiadas filas en «Cronograma» sigue siendo rechazo', async () => {
    const bytes = await buildScheduleBook({
      tasks: Array.from({ length: 2100 }, (_, i) => ({ id: `T${String(i + 1)}`, phase: 1, activity: 'x' })),
    });
    expect(await readWorkbook(bytes, 'c.xlsx')).toEqual({
      unreadable: 'Una hoja tiene demasiadas filas para ser un libro PULSE (más de 2 000).',
    });
  });

  it('un libro sin «Proyectos» ni «Cronograma» sigue con el motivo de siempre', async () => {
    expect(await readWorkbook(await workbookWithSheets('Hitos'), 'x.xlsx')).toEqual({
      unreadable: 'No es un libro PULSE: no tiene la hoja «Proyectos».',
    });
  });
});

describe('readWorkbook — hojas obligatorias y opcionales (casos 8 a 10)', () => {
  it('sin la hoja Proyectos rechaza el libro con su motivo', async () => {
    const result = await readWorkbook(await workbookWithSheets('Hitos', 'Clasificación'), 'x.xlsx');
    expect(result).toEqual({ unreadable: 'No es un libro PULSE: no tiene la hoja «Proyectos».' });
  });

  it.each([
    ['Hitos', 'El archivo no trae la hoja «Hitos».'],
    ['RAID', 'El archivo no trae la hoja «RAID».'],
    ['Pruebas', 'El archivo no trae la hoja «Pruebas».'],
    ['Beneficios', 'El archivo no trae la hoja «Beneficios».'],
    [
      'Puntos de Control',
      'El archivo no trae la hoja «Puntos de Control»: no se muestran sus Puntos de Control.',
    ],
    [
      'Clasificación',
      'El archivo no trae la hoja «Clasificación»; los proyectos quedan sin clasificar y con los pesos estándar.',
    ],
    [
      'Parámetros',
      'El archivo no trae la hoja «Parámetros»; se usaron los rangos estándar de la metodología.',
    ],
  ])('si falta la hoja %s lee los proyectos y avisa', async (sheet, warning) => {
    const result = await read(await original([commonProject()], { omitSheets: [sheet] }));
    expect(result.projects).toHaveLength(1);
    expect(result.warnings).toContain(warning);
  });

  it('una hoja opcional sin la fila de encabezados se ignora con aviso', async () => {
    const bytes = await original([commonProject()], {
      mutate: (wb) => {
        sheetOf(wb, 'Hitos').getCell(4, 1).value = 'Otra cosa';
      },
    });
    const result = await read(bytes);
    expect(result.warnings).toContain('La hoja «Hitos» no tiene la fila de encabezados; se ignora.');
    expect(result.projects[0]?.milestones).toEqual([]);
  });

  it('avisa de la columna que falta y de la columna repetida (gana la primera)', async () => {
    const bytes = await original([commonProject()], {
      mutate: (wb) => {
        const projects = sheetOf(wb, 'Proyectos');
        for (let c = 1; c <= projects.columnCount; c++) {
          if (projects.getCell(4, c).value === 'Tipo de proyecto')
            projects.getCell(4, c).value = 'Otra columna';
        }
        const hitos = sheetOf(wb, 'Hitos');
        hitos.getCell(4, 9).value = 'Estado';
        hitos.getCell(5, 9).value = 'Crítico';
      },
    });
    const result = await read(bytes);
    expect(result.warnings).toContain('La hoja «Proyectos» no tiene la columna «Tipo de proyecto».');
    expect(result.warnings).toContain('La hoja «Hitos» tiene dos columnas «Estado»; se usa la primera.');
    expect(result.projects[0]?.milestones[0]?.status).toBe('Completado');
    expect(result.projects[0]?.general.projectType).toBeNull();
  });
});

describe('readWorkbook — filas (casos 11, 13 y 14)', () => {
  it('ignora sin aviso la fila sin ID de proyecto y las hijas que no cumplen el filtro', async () => {
    const bytes = await original([commonProject()], {
      mutate: (wb) => {
        const hitos = sheetOf(wb, 'Hitos');
        hitos.getCell(7, 4).value = 'Hito sin ID'; // datos, pero sin ID de proyecto
        hitos.getCell(8, 1).value = 'P-001'; // ID sin «Hito» ni «Fecha»
        sheetOf(wb, 'RAID').getCell(7, 1).value = 'P-001'; // sin descripción ni probabilidad
        sheetOf(wb, 'Pruebas').getCell(7, 1).value = 'P-001';
        sheetOf(wb, 'Beneficios').getCell(6, 1).value = 'P-001';
      },
    });
    const result = await read(bytes);
    expect(result.warnings).toEqual([]);
    expect(result.projects[0]?.milestones).toHaveLength(2);
    expect(result.projects[0]?.raid).toHaveLength(2);
    expect(result.projects[0]?.tests).toHaveLength(2);
    expect(result.projects[0]?.benefits).toHaveLength(1);
  });

  it('un ID repetido en Proyectos conserva la primera fila y avisa', async () => {
    const second = { ...commonProject(), general: { ...commonProject().general, name: 'Otro nombre' } };
    const bytes = await buildWorkbook({
      layout: 'original',
      projects: [commonProject(), second],
      author: 'Nombre Apellido',
      idRange: [1, 99],
    });
    const result = await read(bytes);
    expect(result.projects).toHaveLength(1);
    expect(result.projects[0]?.general.name).toBe('Proyecto de ejemplo P-001');
    expect(result.warnings).toContain(
      'IDs de proyecto repetidos en la hoja Proyectos: P-001; se usa la primera fila.',
    );
  });

  it('un PC repetido conserva la primera fila y avisa; un PC sin número se ignora con aviso', async () => {
    const bytes = await original([commonProject()], {
      mutate: (wb) => {
        const pcs = sheetOf(wb, 'Puntos de Control');
        pcs.getCell(12, 1).value = 'P-001';
        pcs.getCell(12, 3).value = 'PC3 – otra vez';
        pcs.getCell(12, 7).value = 'No aprobar';
        pcs.getCell(13, 1).value = 'P-001';
        pcs.getCell(13, 3).value = 'Kickoff sin número';
        pcs.getCell(13, 7).value = 'Aprobar';
      },
    });
    const result = await read(bytes);
    expect(result.warnings).toContain('El proyecto P-001 tiene el PC3 repetido; se usa la primera fila.');
    expect(result.warnings).toContain(
      'En «Puntos de Control», 1 fila no indica a qué Punto de Control corresponde (PC1 a PC7); se ignora.',
    );
    expect(result.projects[0]?.controlPoints).toHaveLength(7);
    expect(result.projects[0]?.controlPoints[2]?.decision).toBe('Pendiente');
  });

  it('una fila de PC sin fechas, decisión, conformidad ni notas no es un registro', async () => {
    const project = sampleProject('P-001');
    const bytes = await buildWorkbook({ layout: 'app', projects: [project] });
    // El exportador escribe siete filas por proyecto; solo las dos capturadas son registros.
    const result = await read(bytes);
    expect(result.projects[0]?.controlPoints.map((c) => c.n)).toEqual([1, 2]);
    const [first, second] = result.projects[0]?.controlPoints ?? [];
    expect(first).toEqual(project.controlPoints[0]);
    // Sin aprobador capturado el exportador escribe el del Anexo C y no se distingue (formato §4.3).
    expect(second).toEqual({ ...project.controlPoints[1], approver: expect.any(String) });
  });
});

describe('readWorkbook — autor, rango y _meta (casos 31 a 33)', () => {
  it('sin «Archivo» ni _meta el autor es null y avisa', async () => {
    const result = await read(await original([commonProject()], { omitSheets: ['Archivo'] }));
    expect(result.author).toBeNull();
    expect(result.idRange).toBeNull();
    expect(result.warnings).toContain(
      'No se pudo identificar al responsable del archivo (sin hoja «Archivo» ni «_meta»).',
    );
  });

  it('con «Archivo» y _meta a la vez gana _meta', async () => {
    const bytes = await buildWorkbook({
      layout: 'app',
      projects: [commonProject()],
      author: 'ana.prueba',
      mutate: (wb) => {
        const archive = wb.addWorksheet('Archivo');
        archive.getCell(4, 2).value = 'Otro Nombre';
      },
    });
    expect((await read(bytes)).author).toBe('ana.prueba');
  });

  it.each([
    [
      [700, 799],
      ['P-700', 'P-799'],
    ],
    [['abc', 799], null],
    [[0, 799], null],
    [[799, 700], null],
    [[1.5, 9], null],
    [[null, null], null],
  ])('el rango de IDs %j da %j', async (range, expectedRange) => {
    const bytes = await original([commonProject('P-700')], { idRange: range as [unknown, unknown] });
    expect((await read(bytes)).idRange).toEqual(expectedRange);
  });

  it('un ID fuera del rango del archivo avisa; en los exportados no hay aviso de «sin rango»', async () => {
    const result = await read(
      await original([commonProject('P-001'), commonProject('P-002'), commonProject('P-700')], {
        idRange: [700, 799],
      }),
    );
    expect(result.warnings).toContain(
      '2 proyectos tienen un ID fuera de su rango P-700 a P-799: P-001, P-002.',
    );
    const exported = await read(await buildWorkbook({ layout: 'app', projects: [commonProject()] }));
    expect(exported.warnings).toEqual([]);
  });

  // C-1 (pmo-cronograma, cambios-excel-proyecto-y-copia §4.2): `pmo-proyecto` con versión 1 o 2 no avisa.
  const withMeta = (type: string, version: number) =>
    buildWorkbook({
      layout: 'app',
      projects: [commonProject()],
      mutate: (wb) => {
        const meta = sheetOf(wb, '_meta');
        meta.getCell(2, 2).value = version; // schemaVersion
        meta.getCell(3, 2).value = type; // type
      },
    });
  const META_WARNING = 'La hoja «_meta» no es de este formato (versión o tipo distintos); se leyó igual.';

  it('_meta de tipo pmo-proyecto con versión 1 o 2 no avisa', async () => {
    for (const version of [1, 2]) {
      const result = await read(await withMeta('pmo-proyecto', version));
      expect(result.warnings).not.toContain(META_WARNING);
      expect(result.projects[0]?.sourceId).toBe('P-001');
    }
  });

  it('_meta de tipo pmo-proyecto con versión 3, o de otro tipo con versión 1 o 2, sigue avisando', async () => {
    for (const [type, version] of [
      ['pmo-proyecto', 3],
      ['pmo-proyecto', 0],
      ['otro', 1],
      ['otro', 2],
    ] as const) {
      const result = await read(await withMeta(type, version));
      expect(result.warnings).toContain(META_WARNING);
    }
  });

  it('_meta con otro tipo o versión avisa y se lee igual; un projectId distinto avisa y gana la hoja', async () => {
    const bytes = await buildWorkbook({
      layout: 'app',
      projects: [commonProject()],
      mutate: (wb) => {
        const meta = sheetOf(wb, '_meta');
        meta.getCell(2, 2).value = 3; // schemaVersion (la 2 ya es válida: C-1)
        meta.getCell(4, 2).value = 'P-999'; // projectId
      },
    });
    const result = await read(bytes);
    expect(result.projects[0]?.sourceId).toBe('P-001');
    expect(result.warnings).toContain(
      'La hoja «_meta» no es de este formato (versión o tipo distintos); se leyó igual.',
    );
    expect(result.warnings).toContain(
      'La hoja «_meta» indica el proyecto P-999, pero la hoja «Proyectos» trae otro; se usa el de la hoja.',
    );
  });
});

// ---------------------------------------------------------------------------------------------------------
// Tipos, valores inesperados y avisos agrupados (casos 12, 15 a 22), T103

/** Escribe un hito en la fila `row` de la hoja Hitos del proyecto P-001. */
const putMilestone = (
  wb: ExcelJS.Workbook,
  row: number,
  v: { name?: ExcelJS.CellValue; date?: ExcelJS.CellValue; status?: ExcelJS.CellValue; id?: string },
): void => {
  const ws = sheetOf(wb, 'Hitos');
  ws.getCell(row, 1).value = v.id ?? 'P-001';
  if (v.name !== undefined) ws.getCell(row, 4).value = v.name;
  if (v.date !== undefined) ws.getCell(row, 6).value = v.date;
  if (v.status !== undefined) ws.getCell(row, 8).value = v.status;
};

const readWith = async (mutate: (wb: ExcelJS.Workbook) => void) =>
  read(await original([commonProject()], { mutate }));

describe('readWorkbook — valores inesperados = campo vacío + aviso agrupado (casos 15 a 21)', () => {
  it('agrupa por hoja y columna: fechas que no se reconocen y estados desconocidos', async () => {
    const result = await readWith((wb) => {
      putMilestone(wb, 7, { name: 'a', date: 'pronto', status: 'Aprobado' });
      putMilestone(wb, 8, { name: 'b', date: 5, status: 'Terminado' });
      putMilestone(wb, 9, { name: 'c', date: '31/02/2026', status: 'Listo' });
      putMilestone(wb, 10, { name: 'd', date: '2027-05-06', status: 'Saludable' });
    });
    expect(result.warnings).toContain(
      'En la hoja «Hitos», 3 filas tienen un valor de «Fecha» que no se reconoce; se leen como vacías.',
    );
    expect(result.warnings).toContain(
      'En la hoja «Hitos», 3 filas tienen un «Estado» desconocido; se leen como sin dato.',
    );
    const milestones = result.projects[0]?.milestones ?? [];
    expect(milestones.slice(2, 5).map((m) => [m.date, m.status])).toEqual([
      [null, null],
      [null, null],
      [null, null],
    ]);
    expect(milestones[5]).toMatchObject({ date: '2027-05-06', status: 'Saludable' });
  });

  it('una sola fila afectada usa el singular', async () => {
    const result = await readWith((wb) => {
      putMilestone(wb, 7, { name: 'a', date: 'pronto' });
    });
    expect(result.warnings).toContain(
      'En la hoja «Hitos», 1 fila tiene un valor de «Fecha» que no se reconoce; se lee como vacía.',
    );
  });

  it('reconoce variantes de mayúsculas y tildes en las listas y canoniza el texto', async () => {
    const result = await readWith((wb) => {
      putMilestone(wb, 7, { name: 'a', status: 'en riesgo' });
      putMilestone(wb, 8, { name: 'b', status: 'ATENCION' });
      sheetOf(wb, 'Pruebas').getCell(7, 1).value = 'P-001';
      sheetOf(wb, 'Pruebas').getCell(7, 4).value = 'Prueba n/a';
      sheetOf(wb, 'Pruebas').getCell(7, 6).value = 'N/A';
      sheetOf(wb, 'Proyectos').getCell(5, 7).value = 'Cerrado ';
    });
    const milestones = result.projects[0]?.milestones ?? [];
    expect(milestones[2]?.status).toBe('En riesgo');
    expect(milestones[3]?.status).toBe('Atención');
    expect(result.projects[0]?.tests[2]?.severity).toBe('N-A');
    expect(result.projects[0]?.general.status).toBe('Cerrado');
    expect(result.warnings).toEqual([]);
  });

  it('un estado de proyecto vacío es null, sin aviso', async () => {
    const result = await readWith((wb) => {
      sheetOf(wb, 'Proyectos').getCell(5, 7).value = null;
    });
    expect(result.projects[0]?.general.status).toBeNull();
    expect(result.warnings).toEqual([]);
  });

  it('importes: «$1,250.50» se lee, «1.250.000», negativos y 1e15 son vacíos con aviso', async () => {
    const budget = (value: ExcelJS.CellValue) => async () => {
      const result = await readWith((wb) => {
        sheetOf(wb, 'Proyectos').getCell(5, 10).value = value;
      });
      return result;
    };
    expect((await budget('$1,250.50')()).projects[0]?.general.approvedBudgetUsd).toBe(1250.5);
    for (const bad of ['1.250.000', -5, 1e15, 'mucho']) {
      const result = await budget(bad)();
      expect(result.projects[0]?.general.approvedBudgetUsd).toBeNull();
      expect(result.warnings).toContain(
        'En la hoja «Proyectos», 1 fila tiene un valor de «Presupuesto aprobado (USD)» que no se reconoce; se lee como vacía.',
      );
    }
  });

  it('% avance: 0.3, 30, "30%" y "0.5%" se leen; 150 y -5 son vacíos con aviso', async () => {
    const pct = async (value: ExcelJS.CellValue) =>
      (
        await readWith((wb) => {
          sheetOf(wb, 'Proyectos').getCell(5, 12).value = value;
        })
      ).projects[0]?.general.scheduleProgressPct;
    expect([await pct(0.3), await pct(30), await pct('30%'), await pct('0.5%'), await pct(1)]).toEqual([
      30, 30, 30, 0.5, 100,
    ]);
    expect([await pct(150), await pct(-5)]).toEqual([null, null]);
  });

  it('calificaciones: 3, "3" y 3.0 se leen; 3.5, 0, 6 y texto son vacíos con aviso agrupado', async () => {
    const result = await readWith((wb) => {
      const cls = sheetOf(wb, 'Clasificación');
      cls.getCell(5, 3).value = '3'; // Impacto al negocio
      cls.getCell(5, 7).value = 3.5; // Complejidad de implementación
      cls.getCell(5, 8).value = 0; // Dependencias
      cls.getCell(5, 9).value = 6; // Criticidad operacional
    });
    const factors = result.projects[0]?.classification.factors;
    expect(factors?.businessImpact).toBe(3);
    expect([
      factors?.implementationComplexity,
      factors?.dependencies,
      factors?.operationalCriticality,
    ]).toEqual([null, null, null]);
    expect(result.warnings).toContain(
      'En la hoja «Clasificación», 1 fila tiene un valor de «Dependencias» que no se reconoce; se lee como vacía.',
    );
  });

  it('un texto que empieza con =, +, - o @ se conserva como texto; nada se evalúa', async () => {
    const result = await readWith((wb) => {
      putMilestone(wb, 7, { name: '=1+1' });
      putMilestone(wb, 8, { name: '+SUMA(A1)' });
      putMilestone(wb, 9, { name: '-2+3' });
      putMilestone(wb, 10, { name: '@cmd' });
    });
    expect(result.projects[0]?.milestones.slice(2).map((m) => m.name)).toEqual([
      '=1+1',
      '+SUMA(A1)',
      '-2+3',
      '@cmd',
    ]);
    expect(result.warnings).toEqual([]);
  });

  it('una fórmula con resultado guardado se lee por su resultado; sin resultado es vacía; un error avisa', async () => {
    const result = await readWith((wb) => {
      const cls = sheetOf(wb, 'Clasificación');
      cls.getCell(5, 3).value = { formula: '1+3', result: 4 }; // con resultado
      cls.getCell(5, 7).value = { formula: '1+3' }; // sin resultado
      cls.getCell(5, 8).value = { error: '#N/A' }; // error de Excel
    });
    const factors = result.projects[0]?.classification.factors;
    expect(factors?.businessImpact).toBe(4);
    expect(factors?.implementationComplexity).toBeNull();
    expect(factors?.dependencies).toBeNull();
    expect(result.warnings).toEqual([
      'En la hoja «Clasificación», 1 fila tiene un valor de «Dependencias» que no se reconoce; se lee como vacía.',
    ]);
  });

  it('un texto de más de 5 000 caracteres se recorta y avisa; un ID numérico se lee como texto', async () => {
    const result = await readWith((wb) => {
      putMilestone(wb, 7, { name: 'x'.repeat(5001) });
      sheetOf(wb, 'Pruebas').getCell(7, 1).value = 'P-001';
      sheetOf(wb, 'Pruebas').getCell(7, 4).value = 'y'.repeat(6000);
    });
    expect(result.projects[0]?.milestones[2]?.name).toHaveLength(5000);
    expect(result.warnings).toContain('En la hoja «Hitos», 1 texto era demasiado largo y se recortó.');
    expect(result.warnings).toContain('En la hoja «Pruebas», 1 texto era demasiado largo y se recortó.');

    const numeric = await read(await original([commonProject('700')], { idRange: [700, 799] }));
    expect(numeric.projects[0]?.sourceId).toBe('700');
  });

  it('RAID sin tipo o con un tipo desconocido se conserva como «Riesgo» con aviso', async () => {
    const result = await readWith((wb) => {
      const raid = sheetOf(wb, 'RAID');
      raid.getCell(5, 4).value = 'Amenaza';
      raid.getCell(6, 4).value = null;
    });
    expect(result.projects[0]?.raid.map((r) => r.type)).toEqual(['Riesgo', 'Riesgo']);
    expect(result.warnings).toContain(
      'En la hoja «RAID», 2 filas tienen un «Tipo» desconocido o vacío; se leen como «Riesgo».',
    );
  });
});

describe('readWorkbook — filas hijas huérfanas (caso 12)', () => {
  it('ignora con aviso las filas cuyo ID no existe y lista hasta 6 IDs distintos', async () => {
    const result = await readWith((wb) => {
      const raid = sheetOf(wb, 'RAID');
      for (let i = 0; i < 8; i++) {
        raid.getCell(7 + i, 1).value = `P-9${String(i)}0`;
        raid.getCell(7 + i, 5).value = 'huérfano';
      }
      raid.getCell(15, 1).value = 'P-910'; // repetido: no suma un ID distinto
      raid.getCell(15, 5).value = 'otro huérfano';
    });
    expect(result.projects[0]?.raid).toHaveLength(2);
    expect(result.warnings).toContain(
      '9 filas de RAID tienen un ID de proyecto que no existe en la hoja Proyectos (se ignoran): P-900, P-910, P-920, P-930, P-940, P-950 y 2 más.',
    );
  });

  it('una sola fila huérfana usa el singular', async () => {
    const result = await readWith((wb) => {
      putMilestone(wb, 7, { id: 'P-009', name: 'x' });
    });
    expect(result.warnings).toContain(
      '1 fila de Hitos tiene un ID de proyecto que no existe en la hoja Proyectos (se ignora): P-009.',
    );
  });
});

describe('readWorkbook — avisos de cada proyecto', () => {
  it('avisa del proyecto sin nombre, sin fechas, con tipo fuera de la lista, beneficio sin tipo y RAID incompleto', async () => {
    const result = await readWith((wb) => {
      const projects = sheetOf(wb, 'Proyectos');
      projects.getCell(5, 2).value = null; // Proyecto
      projects.getCell(5, 8).value = null; // Inicio planificado del proyecto
      projects.getCell(5, 17).value = 'Cosa rara'; // Tipo de proyecto (columna 17 «Nivel» ya no: tipo está en 18)
      projects.getCell(5, 18).value = 'Cosa rara';
      sheetOf(wb, 'Beneficios').getCell(5, 4).value = null; // Tipo de beneficio
      const raid = sheetOf(wb, 'RAID');
      raid.getCell(5, 6).value = null;
      raid.getCell(6, 7).value = null;
    });
    expect(result.projects[0]?.warnings).toEqual(
      expect.arrayContaining([
        'El proyecto P-001 no tiene nombre.',
        'El proyecto P-001 no tiene inicio planificado o fin planificado válidos; no aparecerá en el calendario.',
        'Tipo de proyecto fuera de la lista: P-001 («Cosa rara»).',
        '1 beneficio sin tipo (se agrupa como Sin tipo).',
        '2 registros del RAID sin probabilidad o impacto (no se calcula su puntaje).',
      ]),
    );
    expect(result.projects[0]?.general.projectType).toBe('Cosa rara');
    expect(result.projects[0]?.general.name).toBe('');
  });

  it('un proyecto completo no trae avisos', async () => {
    const result = await read(await original());
    expect(result.projects[0]?.warnings).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------------------
// Errores y topes (caso 39, 40, 42, 43), T103

const unreadable = async (bytes: Uint8Array, name = 'libro.xlsx'): Promise<string> => {
  const result = await readWorkbook(bytes, name);
  if (!('unreadable' in result)) throw new Error('se esperaba un libro ilegible');
  return result.unreadable;
};

describe('readWorkbook — archivos que no se pueden leer (casos 39 y 40)', () => {
  it('un libro dañado, vacío, de otra cosa o cifrado da su motivo exacto', async () => {
    expect(await unreadable(await buildWorkbook({ layout: 'broken', projects: [commonProject()] }))).toBe(
      'El archivo está dañado y no se puede abrir como libro de Excel (.xlsx).',
    );
    expect(await unreadable(await buildWorkbook({ layout: 'empty', projects: [] }))).toBe(
      'El archivo está vacío.',
    );
    expect(await unreadable(await buildWorkbook({ layout: 'other', projects: [] }))).toBe(
      'El archivo no es un libro de Excel: su contenido es de otro tipo.',
    );
    expect(await unreadable(encryptedWorkbook())).toBe(
      'El archivo está protegido con contraseña y no se puede leer. Guárdelo sin contraseña.',
    );
    expect(await unreadable(await workbookWithoutSheets())).toBe('El archivo está vacío.');
  });

  it('rechaza .xlsm, .xls y otras extensiones con motivo, sin leer el contenido', async () => {
    const good = await original();
    expect(await unreadable(good, 'datos.xlsm')).toBe(
      'Este formato (.xlsm, con macros) no se admite. Guarde el libro como .xlsx.',
    );
    expect(await unreadable(good, 'DATOS.XLS')).toBe(
      'Este formato (.xls, Excel antiguo) no se admite. Guarde el libro como .xlsx.',
    );
    expect(await unreadable(good, 'datos.csv')).toBe(
      'Solo se leen libros .xlsx; la extensión «.csv» no se admite.',
    );
    expect(await unreadable(good, 'sin-extension')).toBe(
      'Solo se leen libros .xlsx; este archivo no es un .xlsx.',
    );
    expect(await unreadable(good, 'raro.<script>')).toBe(
      'Solo se leen libros .xlsx; este archivo no es un .xlsx.',
    );
    // La extensión .XLSX en mayúsculas sí se admite.
    expect('unreadable' in (await readWorkbook(good, 'DATOS.XLSX'))).toBe(false);
  });

  it('rechaza un archivo de más de 10 MB sin abrirlo', async () => {
    const huge = Buffer.concat([Buffer.from('PK\x03\x04'), Buffer.alloc(10 * 1024 * 1024)]);
    expect(await unreadable(huge)).toBe(
      'El archivo es demasiado grande para ser un libro PULSE (más de 10 MB).',
    );
  });

  it('rechaza un zip que se descomprime a más de 50 MB (bomba de compresión) antes de descomprimirlo', async () => {
    const bomb = await zipBomb(55);
    expect(bomb.length).toBeLessThan(1024 * 1024);
    const started = Date.now();
    expect(await unreadable(bomb)).toBe(
      'El libro es demasiado grande una vez abierto para ser un libro PULSE.',
    );
    expect(Date.now() - started).toBeLessThan(5000);
  }, 60_000);

  it('acepta un zip que se descomprime a menos de 50 MB (no rechaza de más)', async () => {
    const result = await readWorkbook(await zipBomb(10), 'libro.xlsx');
    // No es un libro, pero no se rechaza por tamaño.
    expect(result).not.toEqual({
      unreadable: 'El libro es demasiado grande una vez abierto para ser un libro PULSE.',
    });
  }, 60_000);

  it('rechaza una hoja con más de 2 000 filas, más de 200 proyectos y más de 50 hojas', async () => {
    expect(await unreadable(await bigSheetWorkbook(2001))).toBe(
      'Una hoja tiene demasiadas filas para ser un libro PULSE (más de 2 000).',
    );
    expect(await unreadable(await bigSheetWorkbook(201))).toBe(
      'El libro trae demasiados proyectos para ser un libro PULSE (más de 200).',
    );
    const names = ['Proyectos', ...Array.from({ length: 50 }, (_, i) => `Hoja ${String(i + 1)}`)];
    expect(await unreadable(await workbookWithSheets(...names))).toBe(
      'El libro tiene demasiadas hojas para ser un libro PULSE (más de 50).',
    );
  });

  it('acepta justo el tope: 200 proyectos y una hoja de 2 000 filas', async () => {
    expect('unreadable' in (await readWorkbook(await bigSheetWorkbook(200), 'libro.xlsx'))).toBe(false);
    const withRows = (row: number) =>
      original([commonProject()], {
        mutate: (wb) => {
          sheetOf(wb, 'Hitos').getCell(row, 10).value = 'x';
        },
      });
    expect('unreadable' in (await readWorkbook(await withRows(2000), 'libro.xlsx'))).toBe(false);
    expect(await unreadable(await withRows(2001))).toBe(
      'Una hoja tiene demasiadas filas para ser un libro PULSE (más de 2 000).',
    );
  });

  it('un libro protegido por hoja se lee sin error (caso 42)', async () => {
    const bytes = await original([commonProject()], {
      mutate: (wb) => {
        void sheetOf(wb, 'Proyectos').protect('contraseña inventada', {});
      },
    });
    expect((await read(bytes)).projects).toHaveLength(1);
  });

  it('nunca lanza con bytes aleatorios, una cabecera zip truncada y un libro sin hojas (caso 43)', async () => {
    const random = Uint8Array.from({ length: 4000 }, (_, i) => (i * 7919 + 13) % 256);
    for (const bytes of [
      random,
      Uint8Array.from([0x50, 0x4b, 0x03, 0x04]),
      Uint8Array.from([0x50, 0x4b, 0x03, 0x04, ...random]),
      Uint8Array.from([0x50, 0x4b, 0x05, 0x06, ...new Array<number>(18).fill(0)]),
      new Uint8Array(0),
    ]) {
      const result = await readWorkbook(bytes, 'libro.xlsx');
      expect('unreadable' in result).toBe(true);
    }
  });

  it('ningún motivo lleva una ruta técnica ni el nombre del archivo', async () => {
    const reasons = [
      await unreadable(
        await buildWorkbook({ layout: 'broken', projects: [commonProject()] }),
        'C:\\Users\\x\\secreto.xlsx',
      ),
      await unreadable(await buildWorkbook({ layout: 'other', projects: [] }), '/home/x/secreto.xlsx'),
      await unreadable(await original(), 'C:\\Users\\x\\secreto.xlsm'),
    ];
    for (const reason of reasons) expect(reason).not.toMatch(/secreto|Users|home|\\|\//);
  });

  it('el lector no abre archivos: trabaja solo sobre los bytes (caso 45)', () => {
    const source = readFileSync(path.join(__dirname, 'read-workbook.ts'), 'utf8');
    expect(source).not.toMatch(/node:fs|from 'fs'|createWriteStream|writeFile/);
  });
});

// ---------------------------------------------------------------------------------------------------------
// Recalcular lo ausente: pesos, rangos y nivel con el dominio (casos 23 a 28), T104

const CUSTOM: TeamParams = {
  weights: {
    businessImpact: 20,
    budget: 10,
    techComplexity: 10,
    duration: 10,
    implementationComplexity: 10,
    dependencies: 10,
    operationalCriticality: 10,
    areasInvolved: 10,
    vendorCount: 5,
    residualRisk: 5,
  },
  budgetRanges: [100_000, 200_000, 300_000, 400_000],
  durationRanges: [1, 2, 3, 4],
};
const CUSTOM_WEIGHTS = [0.2, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.05, 0.05];
const STANDARD_WEIGHTS = [0.15, 0.12, 0.12, 0.1, 0.1, 0.1, 0.1, 0.08, 0.08, 0.05];
const WEIGHTS_WARNING =
  'Los pesos de los factores no suman 100 %; se usaron los pesos estándar de la metodología.';
const RANGES_WARNING =
  'No se pudieron leer los rangos de Presupuesto o Duración de la hoja Parámetros; se usaron los estándar.';

/** Lo que el dominio clasifica con los datos y los parámetros que el lector devolvió. */
const classifyRaw = (p: RawProject) =>
  classify(
    {
      factors: p.classification.factors,
      techChecklist: p.classification.techChecklist,
      techForced: p.classification.techForced,
      anchors: p.classification.anchors,
      approvedBudgetUsd: p.general.approvedBudgetUsd,
      startDate: p.general.startDate,
      plannedEndDate: p.general.plannedEndDate,
    },
    {
      weights: Object.fromEntries(WEIGHTED_FACTORS.map((f, i) => [f, (p.weights[i] ?? 0) * 100])) as Record<
        (typeof WEIGHTED_FACTORS)[number],
        number
      >,
      budgetRanges: p.ranges.budget,
      durationRanges: p.ranges.duration,
    },
  );

const withParams = (params: TeamParams, over: Partial<SyntheticProject> = {}): SyntheticProject => ({
  ...commonProject(),
  ...over,
  params,
});

/** Escribe los diez pesos de la fila 3 de Clasificación (columnas C a L). */
const setWeightsRow = (wb: ExcelJS.Workbook, weights: readonly (number | null)[]): void => {
  const ws = sheetOf(wb, 'Clasificación');
  weights.forEach((w, i) => {
    ws.getCell(3, 3 + i).value = w;
  });
};

describe('readWorkbook — pesos y rangos del libro (casos 27 y 28)', () => {
  it.each(['original', 'app'] as const)(
    'lee los pesos de la fila 3 y los rangos de Parámetros (%s)',
    async (layout) => {
      const result = await read(await buildWorkbook({ layout, projects: [withParams(CUSTOM)], author: 'x' }));
      const project = result.projects[0];
      expect(project?.weights).toEqual(CUSTOM_WEIGHTS);
      expect(project?.ranges).toEqual({
        budget: [100_000, 200_000, 300_000, 400_000],
        duration: [1, 2, 3, 4],
      });
      expect(project?.rangesSource).toBe('libro');
      expect(result.warnings.filter((w) => w.includes('pesos') || w.includes('rangos'))).toEqual([]);
    },
  );

  it('un libro con los parámetros estándar los marca como «libro»', async () => {
    const result = await read(await original());
    expect(result.projects[0]?.weights).toEqual(STANDARD_WEIGHTS);
    expect(result.projects[0]?.rangesSource).toBe('libro');
  });

  it.each([
    ['no suman 1', [0.5, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.08, 0.08, 0.05]],
    ['falta un peso', [0.2, 0.1, null, 0.1, 0.1, 0.1, 0.1, 0.1, 0.05, 0.05]],
    ['hay un peso negativo', [-0.2, 0.5, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.05, 0.05]],
  ])('pesos inválidos (%s): estándar con aviso', async (_name, weights) => {
    const result = await readWith((wb) => setWeightsRow(wb, weights));
    expect(result.projects[0]?.weights).toEqual(STANDARD_WEIGHTS);
    expect(result.warnings).toContain(WEIGHTS_WARNING);
  });

  it('sin la fila de pesos usa los estándar y avisa', async () => {
    const result = await readWith((wb) => setWeightsRow(wb, new Array<null>(10).fill(null)));
    expect(result.projects[0]?.weights).toEqual(STANDARD_WEIGHTS);
    expect(result.warnings).toContain(
      'No se encontraron los pesos de los factores; se usaron los estándar de la metodología.',
    );
  });

  it('tolera el error de coma flotante al sumar (tolerancia 1e-9)', async () => {
    const weights = [0.1, 0.2, 0.3, 0.1, 0.1, 0.05, 0.05, 0.04, 0.03, 0.03];
    const result = await readWith((wb) => setWeightsRow(wb, weights));
    expect(result.projects[0]?.weights).toEqual(weights);
    expect(result.warnings).not.toContain(WEIGHTS_WARNING);
  });

  it('en un exportado, si la fila 3 falta o es inválida gana la tabla de Parámetros, sin aviso', async () => {
    for (const row of [
      new Array<null>(10).fill(null),
      [0.5, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.08, 0.08, 0.05],
    ]) {
      const result = await read(
        await buildWorkbook({
          layout: 'app',
          projects: [withParams(CUSTOM)],
          mutate: (wb) => setWeightsRow(wb, row),
        }),
      );
      expect(result.projects[0]?.weights).toEqual(CUSTOM_WEIGHTS);
      expect(result.warnings).toEqual([]);
    }
  });

  it('la fila 3 gana a la tabla de Parámetros cuando las dos son válidas y difieren', async () => {
    const result = await read(
      await buildWorkbook({
        layout: 'app',
        projects: [withParams(CUSTOM)],
        mutate: (wb) => setWeightsRow(wb, STANDARD_WEIGHTS),
      }),
    );
    expect(result.projects[0]?.weights).toEqual(STANDARD_WEIGHTS);
  });

  it('en un exportado sin fila 3 ni tabla válida usa los estándar con aviso', async () => {
    const result = await read(
      await buildWorkbook({
        layout: 'app',
        projects: [withParams(CUSTOM)],
        mutate: (wb) => {
          setWeightsRow(wb, new Array<null>(10).fill(null));
          for (let r = 14; r <= 23; r++) sheetOf(wb, 'Parámetros').getCell(r, 4).value = null;
        },
      }),
    );
    expect(result.projects[0]?.weights).toEqual(STANDARD_WEIGHTS);
    expect(result.warnings).toContain(
      'No se encontraron los pesos de los factores; se usaron los estándar de la metodología.',
    );
  });

  it('rangos que no crecen, que faltan o de los que solo una tabla es válida: los dos estándar, con aviso', async () => {
    const standard = { budget: [50_000, 150_000, 500_000, 2_000_000], duration: [2, 4, 8, 14] };
    const cases: [string, (ws: ExcelJS.Worksheet) => void][] = [
      [
        'presupuesto no creciente',
        (ws) => {
          ws.getCell(14, 3).value = 100;
        },
      ],
      [
        'duración con texto',
        (ws) => {
          ws.getCell(15, 7).value = 'mucho';
        },
      ],
      [
        'duración repetida',
        (ws) => {
          ws.getCell(14, 7).value = 3;
        },
      ],
      [
        'sin tabla de duración',
        (ws) => {
          ws.getCell(12, 7).value = null;
        },
      ],
    ];
    for (const [, change] of cases) {
      const result = await read(
        await buildWorkbook({
          layout: 'original',
          projects: [withParams(CUSTOM)],
          mutate: (wb) => change(sheetOf(wb, 'Parámetros')),
        }),
      );
      expect(result.projects[0]?.ranges).toEqual(standard);
      expect(result.projects[0]?.rangesSource).toBe('estándar');
      expect(result.warnings).toContain(RANGES_WARNING);
    }
  });

  it.each(['original', 'app'] as const)(
    'T203: pesos válidos de la fila 3 dan weightsSource «libro» (%s)',
    async (layout) => {
      const result = await read(await buildWorkbook({ layout, projects: [withParams(CUSTOM)], author: 'x' }));
      expect(result.projects[0]?.weightsSource).toBe('libro');
    },
  );

  it('T203: pesos válidos solo en la tabla de Parámetros también son «libro»', async () => {
    const result = await read(
      await buildWorkbook({
        layout: 'app',
        projects: [withParams(CUSTOM)],
        mutate: (wb) => setWeightsRow(wb, new Array<null>(10).fill(null)),
      }),
    );
    expect(result.projects[0]?.weightsSource).toBe('libro');
  });

  it('T203: sin pesos válidos el lector rellena con los estándar y weightsSource es «estándar»', async () => {
    const invalid = await readWith((wb) =>
      setWeightsRow(wb, [0.5, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.08, 0.08, 0.05]),
    );
    const absent = await readWith((wb) => setWeightsRow(wb, new Array<null>(10).fill(null)));
    const noSheet = await read(await original([withParams(CUSTOM)], { omitSheets: ['Clasificación'] }));
    expect(invalid.projects[0]?.weightsSource).toBe('estándar');
    expect(absent.projects[0]?.weightsSource).toBe('estándar');
    expect(noSheet.projects[0]?.weightsSource).toBe('estándar');
  });

  it('sin la hoja Parámetros los rangos son los estándar, de fuente «estándar»', async () => {
    const result = await read(await original([withParams(CUSTOM)], { omitSheets: ['Parámetros'] }));
    expect(result.projects[0]?.ranges).toEqual({
      budget: [50_000, 150_000, 500_000, 2_000_000],
      duration: [2, 4, 8, 14],
    });
    expect(result.projects[0]?.rangesSource).toBe('estándar');
  });
});

describe('readWorkbook — nivel con el dominio, sin confiar en lo guardado (casos 23 a 26 y 28)', () => {
  it('un libro sin valores guardados da el mismo nivel que el dominio con esos datos y sin aviso de Presupuesto ni Duración', async () => {
    const project = commonProject();
    const result = await read(await original([project]));
    const raw = result.projects[0];
    if (raw === undefined) throw new Error('sin proyecto');
    const expectedLevel = classify(
      {
        factors: project.classification.factors,
        techChecklist: null,
        techForced: true,
        anchors: project.classification.anchors,
        approvedBudgetUsd: 420_000,
        startDate: '2027-01-04',
        plannedEndDate: '2027-07-03',
      },
      ANNEX_A_PARAMS,
    );
    expect(expectedLevel.kind).toBe('classified');
    expect(classifyRaw(raw)).toEqual(expectedLevel);
    expect(raw.warnings).toEqual([]);
    expect(result.warnings.some((w) => w.includes('Presupuesto') || w.includes('Duración'))).toBe(false);
  });

  it('Presupuesto y Duración guardados con otro valor no cambian el nivel', async () => {
    const plain = await read(await original());
    const stored = await readWith((wb) => {
      const cls = sheetOf(wb, 'Clasificación');
      cls.getCell(5, 4).value = 1; // Presupuesto guardado
      cls.getCell(5, 6).value = 5; // Duración guardada
    });
    expect(stored.projects[0]).toEqual(plain.projects[0]);
    expect(stored.warnings).toEqual([]);
  });

  it('con rangos propios el puntaje de Presupuesto y el nivel salen de los rangos del libro', async () => {
    const standard = await read(await original([withParams(ANNEX_A_PARAMS)]));
    const custom = await read(await original([withParams(CUSTOM)]));
    const a = classifyRaw(standard.projects[0] as RawProject);
    const b = classifyRaw(custom.projects[0] as RawProject);
    if (a.kind !== 'classified' || b.kind !== 'classified') throw new Error('se esperaba clasificar');
    expect(a.budgetScore).toBe(3);
    expect(b.budgetScore).toBe(5);
    expect(a.weightedScore).not.toBe(b.weightedScore);
  });

  it('sin presupuesto aprobado, sin una fecha o sin anclas el proyecto queda sin clasificar, con aviso y sin error', async () => {
    const cases: [(wb: ExcelJS.Workbook) => void, string][] = [
      [
        (wb) => {
          sheetOf(wb, 'Proyectos').getCell(5, 10).value = null;
        },
        'El proyecto P-001 está sin clasificar (falta Presupuesto aprobado); no tiene nivel de gobierno.',
      ],
      [
        (wb) => {
          sheetOf(wb, 'Proyectos').getCell(5, 9).value = null;
        },
        'El proyecto P-001 está sin clasificar (falta Fin planificado del proyecto); no tiene nivel de gobierno.',
      ],
      [
        (wb) => {
          const cls = sheetOf(wb, 'Clasificación');
          for (let c = 13; c <= 16; c++) cls.getCell(5, c).value = null;
        },
        'El proyecto P-001 está sin clasificar (falta calificar al menos un ancla); no tiene nivel de gobierno.',
      ],
    ];
    for (const [mutate, warning] of cases) {
      const result = await readWith(mutate);
      const raw = result.projects[0] as RawProject;
      expect(classifyRaw(raw).kind).toBe('unclassified');
      expect(raw.warnings).toContain(warning);
    }
  });

  it('un libro sin la hoja Clasificación deja todos los proyectos sin clasificar', async () => {
    const result = await read(await original([commonProject()], { omitSheets: ['Clasificación'] }));
    expect(classifyRaw(result.projects[0] as RawProject).kind).toBe('unclassified');
    expect(result.projects[0]?.warnings.some((w) => w.includes('sin clasificar'))).toBe(true);
  });
});

// Revisión adversarial (H1, H2, H3): el libro es entrada no confiable y sus tamaños declarados no valen nada.
describe('lector: zips hostiles', () => {
  const TOO_BIG_OPEN = 'El libro es demasiado grande una vez abierto para ser un libro PULSE.';
  const ROWS = 'Una hoja tiene demasiadas filas para ser un libro PULSE (más de 2 000).';
  const FOREIGN =
    'El libro contiene elementos que un libro PULSE no lleva (imágenes, macros u otros archivos incrustados). Guárdelo sin ellos.';
  const MIB = 1024 * 1024;

  const withPart = async (part: Parameters<typeof rawZip>[0][number]) => {
    const parts = (await workbookParts()).filter((p) => p.name !== part.name);
    parts.push(part);
    return rawZip(parts);
  };

  it('control honesto: las partes de un libro válido pasan el examen del zip', async () => {
    const zip = rawZip(await workbookParts());
    expect((await scanZip(zip)).refused).toBeNull();
    expect('unreadable' in (await readWorkbook(zip, 'libro.xlsx'))).toBe(false);
  });

  it('H1: una parte con tamaño declarado falso se corta al pasar el tope real, sin descomprimirla entera', async () => {
    const zip = await withPart({
      name: 'xl/sharedStrings.xml',
      deflated: await deflatedZeros(64), // 64 MiB reales
      declared: 1000,
    });
    expect(zip.length).toBeLessThan(1 * MIB);
    const started = Date.now();
    const scanned = await scanZip(zip);
    expect(scanned.refused).toBe(TOO_BIG_OPEN);
    // 16 MiB de tope más un bloque: nunca los 64 MiB reales.
    expect(scanned.bytesRead).toBeGreaterThan(16 * MIB);
    expect(scanned.bytesRead).toBeLessThan(18 * MIB);
    expect(Date.now() - started).toBeLessThan(5000);
    expect(await readWorkbook(zip, 'libro.xlsx')).toEqual({ unreadable: TOO_BIG_OPEN });
  }, 60_000);

  it('una parte justo por debajo del tope por parte no se rechaza por tamaño', async () => {
    const zip = await withPart({
      name: 'xl/sharedStrings.xml',
      deflated: await deflatedZeros(15),
      declared: 1000,
    });
    expect((await scanZip(zip)).refused).not.toBe(TOO_BIG_OPEN);
  }, 60_000);

  it('una parte XML que no es hoja ni cadenas se corta a los 2 MiB reales', async () => {
    const scanned = await scanZip(
      await withPart({ name: 'xl/styles.xml', deflated: await deflatedZeros(8), declared: 10 }),
    );
    expect(scanned.refused).toBe(TOO_BIG_OPEN);
    expect(scanned.bytesRead).toBeLessThan(3 * MIB);
  });

  it('el total real de las partes pasa de 50 MiB: rechazado aunque cada parte quepa en su tope', async () => {
    const parts = await workbookParts();
    for (let i = 2; i <= 5; i++) {
      parts.push({ name: `xl/worksheets/sheet${String(i)}.xml`, data: Buffer.alloc(14 * MIB) });
    }
    expect(await scanZip(rawZip(parts))).toMatchObject({ refused: TOO_BIG_OPEN });
  }, 60_000);

  it('H2: una hoja con más de 2 000 filas se rechaza durante el examen, sin que exceljs la cargue', async () => {
    const rows = Array.from(
      { length: 400_000 },
      (_, i) => `<row r="${String(i + 1)}"><c r="A${String(i + 1)}"><v>1</v></c></row>`,
    );
    const xml = `<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rows.join('')}</sheetData></worksheet>`;
    const scanned = await scanZip(
      await withPart({ name: 'xl/worksheets/sheet2.xml', data: Buffer.from(xml) }),
    );
    expect(scanned.refused).toBe(ROWS);
    expect(scanned.bytesRead).toBeLessThan(0.1 * xml.length);
  });

  it('exactamente 2 000 filas en una hoja no se rechazan en el examen', async () => {
    const xml = `<worksheet><sheetData>${'<row r="1"/>'.repeat(2000)}</sheetData></worksheet>`;
    expect(
      (await scanZip(await withPart({ name: 'xl/worksheets/sheet2.xml', data: Buffer.from(xml) }))).refused,
    ).toBeNull();
  });

  it('cuenta las filas aunque la etiqueta caiga entre dos bloques de lectura', async () => {
    for (const pad of [0, 1, 2, 3, 4, 5, 6, 16379, 16380, 16381, 16382, 16383, 16384]) {
      const xml = `<worksheet><sheetData>${' '.repeat(pad)}${'<row r="1"/>'.repeat(2001)}</sheetData></worksheet>`;
      const zip = await withPart({ name: 'xl/worksheets/sheet2.xml', data: Buffer.from(xml) });
      expect((await scanZip(zip)).refused, `relleno ${String(pad)}`).toBe(ROWS);
    }
  });

  it('rechaza imágenes, objetos incrustados, macros, impresoras y cualquier parte que no sea OOXML conocida', async () => {
    for (const name of [
      'xl/media/image1.png',
      'xl/embeddings/oleObject1.bin',
      'xl/vbaProject.bin',
      'xl/activeX/activeX1.xml',
      'xl/printerSettings/printerSettings1.bin',
      'xl/otra.bin',
      'leeme.txt',
      '../fuera.xml',
    ]) {
      const zip = await withPart({ name, data: Buffer.from('x') });
      expect(await readWorkbook(zip, 'libro.xlsx'), name).toEqual({ unreadable: FOREIGN });
    }
  });

  it('rechaza un libro con más de 500 partes (600 diminutas)', async () => {
    const parts = await workbookParts();
    for (let i = 0; i < 600; i++) {
      parts.push({ name: `xl/worksheets/_rels/s${String(i)}.xml.rels`, data: Buffer.from('<r/>') });
    }
    expect(await readWorkbook(rawZip(parts), 'libro.xlsx')).toEqual({
      unreadable: 'El libro tiene demasiadas partes internas para ser un libro PULSE (más de 500).',
    });
  });

  it('una parte que no se puede descomprimir se rechaza como dañada', async () => {
    const zip = await withPart({
      name: 'xl/styles.xml',
      deflated: Buffer.from([0xff, 0xff, 0xff, 0xff]),
      declared: 10,
    });
    expect(await readWorkbook(zip, 'libro.xlsx')).toEqual({
      unreadable: 'El archivo está dañado y no se puede abrir como libro de Excel (.xlsx).',
    });
  });

  it('H3: los IDs larguísimos se acotan en los avisos', async () => {
    const longId = `P-${'9'.repeat(4000)}`;
    const result = await readWorkbook(
      await original([commonProject(longId), commonProject(longId)]),
      'libro.xlsx',
    );
    if ('unreadable' in result) throw new Error(result.unreadable);
    const warnings = result.warnings.join('\n');
    expect(warnings).toContain('repetidos');
    expect(warnings).not.toContain('9'.repeat(100));
    expect(warnings).toContain('…');
  });
});

describe('readWorkbook — libro de cronograma frente a los topes (CR-45, T355)', () => {
  it('CR-45: un libro 25 heredado y uno exportado dan scheduleBook, sin proyectos ni avisos', async () => {
    const legacy = await readWorkbook(await buildScheduleBook(), 'a.xlsx');
    const exported = await readWorkbook(
      await buildScheduleBook({ meta: { type: 'pmo-cronograma', schemaVersion: '1' } }),
      'b.xlsx',
    );
    for (const r of [legacy, exported])
      expect(r).toMatchObject({ projects: [], warnings: [], idRange: null });
    expect(legacy).toHaveProperty('scheduleBook');
    expect(exported).toHaveProperty('scheduleBook');
  });

  it('CR-45: con «Proyectos» y «Cronograma» se lee como portafolio (sin scheduleBook)', async () => {
    const r = await readWorkbook(await buildScheduleBook({ extraSheets: ['Proyectos'] }), 'c.xlsx');
    expect(r).not.toHaveProperty('scheduleBook');
    expect(r).not.toHaveProperty('unreadable');
  });

  it('CR-45 (Q-5): un libro de cronograma con imagen sigue «no se pudo leer»', async () => {
    const JSZip = (await import('jszip')).default;
    const zip = await JSZip.loadAsync(await buildScheduleBook());
    zip.file('xl/media/image1.png', Buffer.from('x'));
    const r = await readWorkbook(await zip.generateAsync({ type: 'nodebuffer' }), 'd.xlsx');
    expect(r).toHaveProperty('unreadable', expect.stringContaining('imágenes') as unknown);
  });
});

describe('readWorkbook — libro de transferencia (CT-24, T440; cambios-copia-y-tablero-transferencia §4.4)', () => {
  it('el libro que genera la app (`_meta` pmo-transferencia) se reconoce: 0 proyectos, sin avisos', async () => {
    const bytes = await transferWorkbookBytes();
    expect(await readWorkbook(bytes, 'transferencia.xlsx')).toMatchObject({
      projects: [],
      warnings: [],
      transferBook: { author: 'ana.perez', generatedAt: '2027-03-01T15:00:00.000Z' },
    });
  });

  it('sin `_meta` pero con hoja «Entrega» y sin «Proyectos»: también es libro de transferencia', async () => {
    const bytes = await transferWorkbookBytes({ dropMeta: true });
    expect(await readWorkbook(bytes, 'transferencia.xlsx')).toMatchObject({
      projects: [],
      warnings: [],
      transferBook: { author: null, generatedAt: null },
    });
  });

  it('un libro con «Proyectos» sigue leyéndose como libro de portafolio', async () => {
    const bytes = await buildWorkbook({ layout: 'app', projects: [sampleProject('P-001')] });
    const result = await read(bytes);
    expect(result.transferBook).toBeUndefined();
    expect(result.projects).toHaveLength(1);
  });

  it('un libro cualquiera sin «Proyectos» ni «Entrega» sigue siendo ilegible', async () => {
    const bytes = await workbookWithSheets('Otra');
    expect(await readWorkbook(bytes, 'x.xlsx')).toHaveProperty('unreadable');
  });
});

describe('readWorkbook — Levantamiento de Plantas Nuevas (CA-19)', () => {
  const REASON = 'Es un Levantamiento de Plantas Nuevas; el Tablero usa la copia publicada.';
  const book = async (names: string[]) => {
    const wb = new ExcelJS.Workbook();
    for (const name of names) wb.addWorksheet(name).getCell('A1').value = 'x';
    return new Uint8Array(await wb.xlsx.writeBuffer());
  };
  const SHEETS = ['Instrucciones', 'Proyecto', 'Fechas', 'Cuestionario', 'Checklist', 'Listas'];

  it('la plantilla oficial (libro llevado a mano) se reconoce por sus hojas', async () => {
    const bytes = readFileSync(path.join(__dirname, '../../energy-plants/export/plant-template.xlsx'));
    expect(await readWorkbook(bytes, 'planta.xlsx')).toEqual({ unreadable: REASON });
  });

  it('también con partes que un libro PULSE no lleva (ajustes de impresora de Excel)', async () => {
    const zip = await JSZip.loadAsync(await book(SHEETS));
    zip.file('xl/printerSettings/printerSettings1.bin', 'x');
    const bytes = await zip.generateAsync({ type: 'uint8array' });
    expect(await readWorkbook(bytes, 'planta.xlsx')).toEqual({ unreadable: REASON });
  });

  it('un workbook.xml hostil no congela la lectura', async () => {
    const zip = await JSZip.loadAsync(await book(['Hoja1']));
    zip.file('xl/media/a.png', 'x');
    zip.file('xl/workbook.xml', '<sheet '.repeat(100_000));
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
    const started = performance.now();
    const result = await readWorkbook(bytes, 'hostil.xlsx');
    expect(performance.now() - started).toBeLessThan(2000);
    expect((result as { unreadable: string }).unreadable).toContain('que un libro PULSE no lleva');
  });

  it('un libro que solo se parece no se toma por Levantamiento', async () => {
    const result = await readWorkbook(await book(['Proyecto', 'Checklist']), 'otro.xlsx');
    expect(result).toEqual({ unreadable: 'No es un libro PULSE: no tiene la hoja «Proyectos».' });
    const zip = await JSZip.loadAsync(await book(['Hoja1']));
    zip.file('xl/media/a.png', 'x');
    const other = await readWorkbook(await zip.generateAsync({ type: 'uint8array' }), 'img.xlsx');
    expect((other as { unreadable: string }).unreadable).toContain('que un libro PULSE no lleva');
  });
});
