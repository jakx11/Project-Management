/** Parte un nombre en dos para el título de la cabecera: la primera palabra en el color de texto y el resto en naranja. */
export function splitTitle(name: string): { lead?: string; accent: string } {
  const clean = name.trim();
  const at = clean.indexOf(' ');
  return at === -1 ? { accent: clean } : { lead: clean.slice(0, at + 1), accent: clean.slice(at + 1).trim() };
}
