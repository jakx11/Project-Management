// Filtros de captura (CA-14): lo tecleado o pegado que no cabe en el tipo del campo no entra. Los mensajes de error
// de siempre quedan de respaldo (p. ej. «1,5,3» ya no llega, pero «1.2» sí y el validador lo rechaza).

/** Numérico en el formato de la app: dígitos, `.` de miles y una `,` decimal; `-` solo al inicio si el campo lo admite. */
export function filterNumber(text: string, opts: { negative?: boolean } = {}): string {
  let out = '';
  let comma = false;
  for (const ch of text) {
    if (ch >= '0' && ch <= '9') out += ch;
    else if (ch === '.') out += ch;
    else if (ch === ',' && !comma) {
      comma = true;
      out += ch;
    } else if (ch === '-' && opts.negative === true && out === '') out += ch;
  }
  return out;
}

/** Nombre de persona: letras (Unicode), espacios y `. - ' ,`. */
export function filterName(text: string): string {
  return text.replace(/[^\p{L}\p{M} .\-',’]/gu, '');
}
