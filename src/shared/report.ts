// El contenido de un reporte como datos de texto (spec cambios-2-4, D-3): lo recoge la ventana de la hoja que se
// imprimiría y el proceso principal lo convierte en un HTML. Sin marcado: solo texto.

export type ReportBlock =
  | { kind: 'heading'; text: string }
  | { kind: 'text'; text: string }
  /** `keys`: el valor principal de cada celda, por el que filtran las listas; falta si coincide con `rows`. */
  | { kind: 'table'; headers: string[]; rows: string[][]; keys?: string[][] | undefined };

export interface ReportContent {
  title: string;
  /** Pares «Fecha de corte» → «…» del encabezado de la hoja. */
  meta: [string, string][];
  /** Indicadores: rótulo, valor y nota. */
  figures: [string, string, string][];
  blocks: ReportBlock[];
}
