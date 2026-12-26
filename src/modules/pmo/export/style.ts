import type { DataSheet } from './format';

// Estilo del Excel exportado: lo que se ve igual que en el libro original PULSE (fase C). Valores extraídos del
// libro original con exceljs (`fixtures/excel-original-estilo/estilo-original.json`) y copiados en
// `02-DOCS/wiki/pmo/formato-excel-pulse.md`; `format.test.ts` y `xlsx-style.test.ts` los comparan con ambos.
// Todo se indexa por NOMBRE de columna, nunca por letra, para que mover una columna no rompa colores ni reglas.

export interface FontSpec {
  name: string;
  size: number;
  bold?: boolean;
  italic?: boolean;
}

/** Colores en RGB hexadecimal, sin `#`. */
export const COLORS = {
  title: '403E3E',
  subtitle: '5C5A59',
  header: 'EF6600',
  headerText: 'FFFFFF',
  border: 'DCDBD9',
  data: '403E3E',
  calc: 'F8F7F5',
  calcText: '5C5A59',
  weightFill: 'FFEBD1',
  weightText: 'B24B00',
  red: 'C23B32',
  amber: 'C97F13',
  green: '2E8B57',
  grey: '5C5A59',
  orange: 'B8501E',
} as const;

export const FONTS = {
  title: { name: 'Cambria', size: 16, bold: true },
  subtitle: { name: 'Calibri', size: 10, italic: true },
  header: { name: 'Calibri', size: 10, bold: true },
  data: { name: 'Calibri', size: 10 },
  band: { name: 'Calibri', size: 11, bold: true },
  note: { name: 'Calibri', size: 9, italic: true },
  listsTitle: { name: 'Calibri', size: 12, bold: true },
} as const satisfies Record<string, FontSpec>;

/** Altos de fila en puntos. */
export const ROW_HEIGHTS = { title: 33.75, subtitle: 15, header: 31.5 } as const;

export const BORDER_STYLE = 'thin';
/** Ancho de las columnas de la hoja Listas. */
export const LISTS_COLUMN_WIDTH = 26;
/** Ancho de las columnas de la hoja Parámetros (A a H), las del libro original. */
export const PARAMS_WIDTHS = [3, 14, 42, 30, 16, 16, 16, 30] as const;

export interface SheetLook {
  /** Color de la pestaña, RGB. */
  tab: string;
  freezeColumns: number;
  freezeRows: number;
  gridlines: boolean;
  /** Última fila que cubren las reglas (formato condicional y validaciones); `null` si la hoja no tiene. */
  lastRow: number | null;
}

const DATA_TAB = 'FF8800';
const dataLook = (freezeColumns: number, lastRow: number): SheetLook => ({
  tab: DATA_TAB,
  freezeColumns,
  freezeRows: 4,
  gridlines: true,
  lastRow,
});

/** Pestaña, congelado y cuadrícula de cada hoja visible (`_meta` oculta no tiene). */
export const SHEET_LOOK: Record<'Parámetros' | 'Listas' | DataSheet, SheetLook> = {
  Parámetros: { tab: '7030A0', freezeColumns: 0, freezeRows: 0, gridlines: false, lastRow: null },
  Proyectos: dataLook(7, 44),
  Clasificación: dataLook(2, 44),
  'Puntos de Control': dataLook(2, 304),
  Hitos: dataLook(2, 304),
  RAID: dataLook(2, 304),
  Pruebas: dataLook(2, 304),
  Beneficios: dataLook(2, 154),
  Listas: { tab: '002060', freezeColumns: 0, freezeRows: 0, gridlines: true, lastRow: null },
};

export interface ColumnStyle {
  width: number;
  /** Columna calculada: relleno gris y texto gris. */
  calc?: boolean;
  /** Ajuste de texto. */
  wrap?: boolean;
}

/** Ancho y tipo de cada columna de las hojas de datos, en el orden de `SHEET_HEADERS`. */
export const COLUMN_STYLE: Record<DataSheet, Record<string, ColumnStyle>> = {
  Proyectos: {
    'ID proyecto': { width: 11 },
    Proyecto: { width: 34, wrap: true },
    'Dueño del negocio': { width: 22 },
    'Socio de negocio de TI': { width: 22 },
    'Gerente de proyecto': { width: 22 },
    'Fase actual': { width: 22 },
    'Estado del proyecto': { width: 14 },
    'Inicio planificado del proyecto': { width: 13 },
    'Fin planificado del proyecto': { width: 13 },
    'Presupuesto aprobado (USD)': { width: 15 },
    'Presupuesto ejecutado (USD)': { width: 15 },
    // Valor vigente (spec pmo-cronograma): con cronograma sale de él, así que ya no es de captura.
    '% avance del cronograma': { width: 12, calc: true },
    'Próximo Punto de Control': { width: 24 },
    'Fecha del Punto de Control': { width: 13 },
    'Decisión pendiente': { width: 44, wrap: true },
    'Comentario de estado': { width: 52, wrap: true },
    'Tipo de proyecto': { width: 24 },
    'Nivel de gobierno': { width: 14, calc: true },
    Patrocinador: { width: 22 },
    Ubicación: { width: 22 },
    'Origen del % de avance': { width: 24, calc: true },
  },
  Clasificación: {
    'ID proyecto': { width: 11 },
    Proyecto: { width: 30, calc: true },
    'Impacto al negocio': { width: 13 },
    Presupuesto: { width: 13, calc: true },
    'Complejidad tecnológica': { width: 13 },
    Duración: { width: 13, calc: true },
    'Complejidad de implementación': { width: 13 },
    Dependencias: { width: 13 },
    'Criticidad operacional': { width: 13 },
    'Número de áreas involucradas': { width: 13 },
    'Número de proveedores': { width: 13 },
    'Riesgo residual general': { width: 13 },
    Ciberseguridad: { width: 13 },
    'Impacto OT': { width: 13 },
    'Impacto regulatorio': { width: 13 },
    'Continuidad de negocio': { width: 13 },
    'Puntaje ponderado': { width: 12, calc: true },
    'Nivel por puntaje': { width: 11, calc: true },
    'Nivel por anclas': { width: 11, calc: true },
    'Nivel de gobierno final': { width: 16, calc: true },
    'Tipo de proyecto': { width: 24, calc: true },
    'Lista de complejidad tecnológica': { width: 24 },
  },
  'Puntos de Control': {
    'ID proyecto': { width: 11 },
    Proyecto: { width: 30, calc: true },
    'Punto de Control': { width: 36 },
    'Fecha planificada': { width: 13 },
    'Fecha real': { width: 13 },
    'Modo de aprobación': { width: 17 },
    Decisión: { width: 22 },
    'Quién aprueba': { width: 34, wrap: true },
    'Conformidad Ciber/OT': { width: 18 },
    'Condiciones u observaciones': { width: 52, wrap: true },
  },
  Hitos: {
    'ID proyecto': { width: 11 },
    Proyecto: { width: 30, calc: true },
    'ID hito': { width: 8 },
    Hito: { width: 42, wrap: true },
    Responsable: { width: 20 },
    Fecha: { width: 13 },
    'Criterio de aceptación': { width: 46, wrap: true },
    Estado: { width: 13 },
    Origen: { width: 24, calc: true },
  },
  RAID: {
    'ID proyecto': { width: 11 },
    Proyecto: { width: 30, calc: true },
    ID: { width: 6 },
    Tipo: { width: 12 },
    Descripción: { width: 46, wrap: true },
    'Probabilidad (1-5)': { width: 11 },
    'Impacto (1-5)': { width: 10 },
    Puntaje: { width: 9, calc: true },
    'Nivel de escalamiento': { width: 13, calc: true },
    Responsable: { width: 20 },
    Mitigación: { width: 40, wrap: true },
    Disparador: { width: 34, wrap: true },
    Contingencia: { width: 34, wrap: true },
    'Fecha de revisión': { width: 13 },
    Estado: { width: 14 },
    'Ancla afectada': { width: 20 },
  },
  Pruebas: {
    'ID proyecto': { width: 11 },
    Proyecto: { width: 30, calc: true },
    ID: { width: 6 },
    'Caso de prueba': { width: 46, wrap: true },
    Resultado: { width: 12 },
    'Severidad si falla': { width: 13 },
    Comentario: { width: 50, wrap: true },
    'Fecha programada': { width: 13 },
    'Fecha de ejecución': { width: 13 },
  },
  Beneficios: {
    'ID proyecto': { width: 11 },
    Proyecto: { width: 30, calc: true },
    Beneficio: { width: 40, wrap: true },
    'Tipo de beneficio': { width: 26, wrap: true },
    KPI: { width: 32, wrap: true },
    'Línea base': { width: 11 },
    Meta: { width: 11 },
    'Fecha de medición': { width: 13 },
    'Valor real medido': { width: 12 },
    '% avance hacia meta': { width: 12, calc: true },
    Estado: { width: 14 },
  },
};

export type ColorName = 'rojo' | 'ámbar' | 'verde' | 'gris' | 'naranja';
export const COLOR_OF: Record<ColorName, string> = {
  rojo: COLORS.red,
  ámbar: COLORS.amber,
  verde: COLORS.green,
  gris: COLORS.grey,
  naranja: COLORS.orange,
};

export interface ConditionalRule {
  sheet: DataSheet;
  column: string;
  /** `= Valor` (la celda es igual al valor) o `empieza con ⚠` (aviso). Siempre en negrita. */
  when: string;
  color: ColorName;
}

/**
 * Formato condicional: texto en negrita y de color. Los avisos «⚠» del original salen de fórmulas que la app no
 * tiene (su ID siempre existe): la regla se deja igual y no estorba.
 */
export const CONDITIONAL: readonly ConditionalRule[] = [
  { sheet: 'Proyectos', column: 'Nivel de gobierno', when: '= Sin clasificar', color: 'rojo' },
  { sheet: 'Clasificación', column: 'Proyecto', when: 'empieza con ⚠', color: 'rojo' },
  { sheet: 'Clasificación', column: 'Presupuesto', when: 'empieza con ⚠', color: 'rojo' },
  { sheet: 'Clasificación', column: 'Duración', when: 'empieza con ⚠', color: 'rojo' },
  { sheet: 'Clasificación', column: 'Nivel de gobierno final', when: '= Estratégico', color: 'rojo' },
  { sheet: 'Clasificación', column: 'Nivel de gobierno final', when: '= Estándar', color: 'ámbar' },
  { sheet: 'Clasificación', column: 'Nivel de gobierno final', when: '= Simple', color: 'verde' },
  { sheet: 'Puntos de Control', column: 'Proyecto', when: 'empieza con ⚠', color: 'rojo' },
  { sheet: 'Puntos de Control', column: 'Decisión', when: '= No aprobar', color: 'rojo' },
  { sheet: 'Puntos de Control', column: 'Decisión', when: '= En espera', color: 'ámbar' },
  { sheet: 'Puntos de Control', column: 'Decisión', when: '= Aprobar con condiciones', color: 'ámbar' },
  { sheet: 'Puntos de Control', column: 'Decisión', when: '= Aprobar', color: 'verde' },
  { sheet: 'Puntos de Control', column: 'Decisión', when: '= Pendiente', color: 'gris' },
  { sheet: 'Puntos de Control', column: 'Conformidad Ciber/OT', when: '= Veto', color: 'rojo' },
  { sheet: 'Puntos de Control', column: 'Conformidad Ciber/OT', when: '= Con observaciones', color: 'ámbar' },
  { sheet: 'Puntos de Control', column: 'Conformidad Ciber/OT', when: '= Conforme', color: 'verde' },
  { sheet: 'Hitos', column: 'Proyecto', when: 'empieza con ⚠', color: 'rojo' },
  { sheet: 'Hitos', column: 'Estado', when: '= Crítico', color: 'rojo' },
  { sheet: 'Hitos', column: 'Estado', when: '= En riesgo', color: 'naranja' },
  { sheet: 'Hitos', column: 'Estado', when: '= Atención', color: 'ámbar' },
  { sheet: 'Hitos', column: 'Estado', when: '= Saludable', color: 'verde' },
  { sheet: 'Hitos', column: 'Estado', when: '= Completado', color: 'gris' },
  { sheet: 'RAID', column: 'Proyecto', when: 'empieza con ⚠', color: 'rojo' },
  { sheet: 'RAID', column: 'Nivel de escalamiento', when: '= Alto', color: 'rojo' },
  { sheet: 'RAID', column: 'Nivel de escalamiento', when: '= Medio', color: 'ámbar' },
  { sheet: 'RAID', column: 'Nivel de escalamiento', when: '= Bajo', color: 'verde' },
  { sheet: 'RAID', column: 'Estado', when: '= Materializado', color: 'rojo' },
  { sheet: 'RAID', column: 'Estado', when: '= Cerrado', color: 'gris' },
  { sheet: 'Pruebas', column: 'Proyecto', when: 'empieza con ⚠', color: 'rojo' },
  { sheet: 'Pruebas', column: 'Resultado', when: '= No pasa', color: 'rojo' },
  { sheet: 'Pruebas', column: 'Resultado', when: '= Pasa', color: 'verde' },
  { sheet: 'Pruebas', column: 'Resultado', when: '= Pendiente', color: 'gris' },
  { sheet: 'Beneficios', column: 'Proyecto', when: 'empieza con ⚠', color: 'rojo' },
];

export type ValidationKind = 'lista' | 'entero 1-5' | 'decimal 0-1';
export interface ValidationRule {
  sheet: DataSheet;
  column: string;
  rule: ValidationKind;
  /** Rango de Listas o de Proyectos para las listas desplegables; `—` en las demás. */
  source: string;
  message: string;
}

export const VALIDATION_ERROR_TITLE = 'Valor no permitido';

/** Listas desplegables (apoyadas en la hoja Listas) y límites numéricos, hasta la última fila de cada hoja. */
export const VALIDATIONS: readonly ValidationRule[] = [
  {
    sheet: 'Proyectos',
    column: 'Fase actual',
    rule: 'lista',
    source: 'Listas!$A$4:$A$10',
    message: 'Use un valor de la lista o el rango indicado.',
  },
  {
    sheet: 'Proyectos',
    column: 'Estado del proyecto',
    rule: 'lista',
    source: 'Listas!$B$4:$B$6',
    message: 'Use un valor de la lista o el rango indicado.',
  },
  {
    sheet: 'Proyectos',
    column: 'Próximo Punto de Control',
    rule: 'lista',
    source: 'Listas!$C$4:$C$10',
    message: 'Use un valor de la lista o el rango indicado.',
  },
  {
    sheet: 'Proyectos',
    column: 'Tipo de proyecto',
    rule: 'lista',
    source: 'Listas!$N$4:$N$15',
    message: 'Elija un tipo de la lista. Solo ordena el portafolio: no cambia el nivel de gobierno.',
  },
  {
    sheet: 'Clasificación',
    column: 'ID proyecto',
    rule: 'lista',
    source: 'Proyectos!$A$5:$A$44',
    message: 'Use un valor de la lista o el rango indicado.',
  },
  {
    sheet: 'Clasificación',
    column: 'Impacto al negocio',
    rule: 'entero 1-5',
    source: '—',
    message: 'Escriba un número entero del 1 al 5.',
  },
  {
    sheet: 'Clasificación',
    column: 'Presupuesto',
    rule: 'entero 1-5',
    source: '—',
    message: 'Escriba un número entero del 1 al 5.',
  },
  {
    sheet: 'Clasificación',
    column: 'Complejidad tecnológica',
    rule: 'entero 1-5',
    source: '—',
    message: 'Escriba un número entero del 1 al 5.',
  },
  {
    sheet: 'Clasificación',
    column: 'Duración',
    rule: 'entero 1-5',
    source: '—',
    message: 'Escriba un número entero del 1 al 5.',
  },
  {
    sheet: 'Clasificación',
    column: 'Complejidad de implementación',
    rule: 'entero 1-5',
    source: '—',
    message: 'Escriba un número entero del 1 al 5.',
  },
  {
    sheet: 'Clasificación',
    column: 'Dependencias',
    rule: 'entero 1-5',
    source: '—',
    message: 'Escriba un número entero del 1 al 5.',
  },
  {
    sheet: 'Clasificación',
    column: 'Criticidad operacional',
    rule: 'entero 1-5',
    source: '—',
    message: 'Escriba un número entero del 1 al 5.',
  },
  {
    sheet: 'Clasificación',
    column: 'Número de áreas involucradas',
    rule: 'entero 1-5',
    source: '—',
    message: 'Escriba un número entero del 1 al 5.',
  },
  {
    sheet: 'Clasificación',
    column: 'Número de proveedores',
    rule: 'entero 1-5',
    source: '—',
    message: 'Escriba un número entero del 1 al 5.',
  },
  {
    sheet: 'Clasificación',
    column: 'Riesgo residual general',
    rule: 'entero 1-5',
    source: '—',
    message: 'Escriba un número entero del 1 al 5.',
  },
  {
    sheet: 'Clasificación',
    column: 'Ciberseguridad',
    rule: 'entero 1-5',
    source: '—',
    message: 'Escriba un número entero del 1 al 5.',
  },
  {
    sheet: 'Clasificación',
    column: 'Impacto OT',
    rule: 'entero 1-5',
    source: '—',
    message: 'Escriba un número entero del 1 al 5.',
  },
  {
    sheet: 'Clasificación',
    column: 'Impacto regulatorio',
    rule: 'entero 1-5',
    source: '—',
    message: 'Escriba un número entero del 1 al 5.',
  },
  {
    sheet: 'Clasificación',
    column: 'Continuidad de negocio',
    rule: 'entero 1-5',
    source: '—',
    message: 'Escriba un número entero del 1 al 5.',
  },
  {
    sheet: 'Puntos de Control',
    column: 'ID proyecto',
    rule: 'lista',
    source: 'Proyectos!$A$5:$A$44',
    message: 'El ID debe existir en la hoja Proyectos.',
  },
  {
    sheet: 'Puntos de Control',
    column: 'Punto de Control',
    rule: 'lista',
    source: 'Listas!$C$4:$C$10',
    message: 'Elija un Punto de Control de la lista.',
  },
  {
    sheet: 'Puntos de Control',
    column: 'Modo de aprobación',
    rule: 'lista',
    source: 'Listas!$D$4:$D$6',
    message: 'Elija un modo de la lista.',
  },
  {
    sheet: 'Puntos de Control',
    column: 'Decisión',
    rule: 'lista',
    source: 'Listas!$E$4:$E$8',
    message: 'Elija una decisión de la lista.',
  },
  {
    sheet: 'Puntos de Control',
    column: 'Conformidad Ciber/OT',
    rule: 'lista',
    source: 'Listas!$F$4:$F$8',
    message: 'Elija un valor de la lista.',
  },
  {
    sheet: 'Hitos',
    column: 'ID proyecto',
    rule: 'lista',
    source: 'Proyectos!$A$5:$A$44',
    message: 'El ID debe existir en la hoja Proyectos.',
  },
  {
    sheet: 'Hitos',
    column: 'Estado',
    rule: 'lista',
    source: 'Listas!$K$4:$K$8',
    message: 'Use un valor de la lista o el rango indicado.',
  },
  {
    sheet: 'RAID',
    column: 'ID proyecto',
    rule: 'lista',
    source: 'Proyectos!$A$5:$A$44',
    message: 'El ID debe existir en la hoja Proyectos.',
  },
  {
    sheet: 'RAID',
    column: 'Tipo',
    rule: 'lista',
    source: 'Listas!$G$4:$G$7',
    message: 'Use un valor de la lista o el rango indicado.',
  },
  {
    sheet: 'RAID',
    column: 'Estado',
    rule: 'lista',
    source: 'Listas!$H$4:$H$7',
    message: 'Use un valor de la lista o el rango indicado.',
  },
  {
    sheet: 'RAID',
    column: 'Probabilidad (1-5)',
    rule: 'entero 1-5',
    source: '—',
    message: 'Escriba un entero del 1 al 5.',
  },
  {
    sheet: 'RAID',
    column: 'Impacto (1-5)',
    rule: 'entero 1-5',
    source: '—',
    message: 'Escriba un entero del 1 al 5.',
  },
  {
    sheet: 'Pruebas',
    column: 'ID proyecto',
    rule: 'lista',
    source: 'Proyectos!$A$5:$A$44',
    message: 'El ID debe existir en la hoja Proyectos.',
  },
  {
    sheet: 'Pruebas',
    column: 'Resultado',
    rule: 'lista',
    source: 'Listas!$I$4:$I$6',
    message: 'Use un valor de la lista o el rango indicado.',
  },
  {
    sheet: 'Pruebas',
    column: 'Severidad si falla',
    rule: 'lista',
    source: 'Listas!$J$4:$J$8',
    message: 'Use un valor de la lista o el rango indicado.',
  },
  {
    sheet: 'Beneficios',
    column: 'ID proyecto',
    rule: 'lista',
    source: 'Proyectos!$A$5:$A$44',
    message: 'El ID debe existir en la hoja Proyectos.',
  },
  {
    sheet: 'Beneficios',
    column: 'Tipo de beneficio',
    rule: 'lista',
    source: 'Listas!$M$4:$M$10',
    message: 'Elija un tipo de la lista.',
  },
  {
    sheet: 'Beneficios',
    column: 'Estado',
    rule: 'lista',
    source: 'Listas!$L$4:$L$7',
    message: 'Use un valor de la lista o el rango indicado.',
  },
];
