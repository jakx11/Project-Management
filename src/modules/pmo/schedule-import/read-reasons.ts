// Textos del lector del libro de cronograma: los literales de formato-libro-cronograma §8.1 (rechazos y motivos del
// lector) y §8.3 (avisos del archivo). Módulo provisional de T343: T344 los centraliza en `reasons.ts` y este archivo
// se reemplaza o reexporta de allí. Sin rutas técnicas ni errores crudos (principio 11).

/** Rechazos del libro (§8.1). */
export const BOOK_REJECTIONS = {
  /** Sin hoja Cronograma (y sin hoja Proyectos). */
  noScheduleSheet: 'No es un libro de cronograma: no tiene la hoja «Cronograma».',
  /** Cronograma sin fila de encabezados en las 20 primeras filas. */
  noHeader:
    'No es un libro de cronograma: en la hoja «Cronograma» falta la fila de encabezados (debe tener las columnas «ID» y «Actividad»).',
  /** `ProjectsBook`. */
  projectsBook:
    'Este es un libro de proyectos, no de cronograma. Impórtalo desde Mis proyectos con «Importar desde Excel».',
  /** `NewerScheduleBook`. */
  newerScheduleBook:
    'Este libro de cronograma es de una versión más nueva de PULSE PMO. Actualiza la app para importarlo.',
} as const;

/** Falta una columna obligatoria de Cronograma (§8.1). */
export const missingRequiredColumn = (column: string): string =>
  `No es un libro de cronograma: la hoja «Cronograma» no tiene la columna «${column}».`;

/** Avisos del archivo (§8.3). */
export const BOOK_NOTICES = {
  noProjectSheet:
    'El libro no trae la hoja «Proyecto»: no se importan la fecha de corte ni la versión de la línea base.',
  noKeyDatesSheet: 'El libro no trae la hoja «Fechas clave»; se importan solo las tareas.',
  /** Fechas clave sin fila de encabezados (el texto sigue la forma del Tablero; la página dice solo «aviso»). */
  keyDatesNoHeader: 'La hoja «Fechas clave» no tiene la fila de encabezados; se ignora.',
} as const;

/** `_meta` y hoja Proyecto con ID distinto (§8.3, forma aprobada del Tablero). */
export const metaProjectMismatch = (metaId: string): string =>
  `La hoja «_meta» indica el proyecto ${metaId}, pero la hoja «Proyecto» trae otro; se usa el de la hoja.`;

/** Columna que falta (§8.3). */
export const missingColumn = (sheet: string, column: string): string =>
  `La hoja «${sheet}» no tiene la columna «${column}».`;

/** Columna repetida (§8.3). */
export const repeatedColumn = (sheet: string, column: string): string =>
  `La hoja «${sheet}» tiene dos columnas «${column}»; se usa la primera.`;

/** Valores con tipo inesperado, agrupados por hoja y columna (§8.3). */
export const unexpectedValues = (sheet: string, column: string, rows: number): string =>
  rows === 1
    ? `En la hoja «${sheet}», 1 fila tiene un «${column}» que no se reconoce; se lee como vacía.`
    : `En la hoja «${sheet}», ${String(rows)} filas tienen un «${column}» que no se reconoce; se leen como vacías.`;

/** Textos recortados a 5 000 caracteres, agrupados por hoja (§8.3). */
export const truncatedTexts = (sheet: string, count: number): string =>
  count === 1
    ? `En la hoja «${sheet}», 1 texto era demasiado largo y se recortó.`
    : `En la hoja «${sheet}», ${String(count)} textos eran demasiado largos y se recortaron.`;
