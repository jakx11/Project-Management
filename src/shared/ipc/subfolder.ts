// Nombre de la subcarpeta propia dentro de la carpeta del equipo (T021). Una sola carpeta, con un nombre que
// Windows crea tal cual y que el publicador no rechaza después. Lo usan el proceso principal (valida, const. 16)
// y la interfaz (avisa antes de enviar). Sin dependencias: el preload corre en sandbox.

const FORBIDDEN = /[\\/:*?"<>|]/;
const hasControlChar = (name: string): boolean => [...name].some((c) => c.charCodeAt(0) < 32);
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;
export const SUBFOLDER_MAX = 80;

/** El motivo en español por el que el nombre no sirve, o `null` si sirve. Vacío = publicar en la raíz. */
export function subfolderProblem(name: string): string | null {
  if (name.length > SUBFOLDER_MAX) return `El nombre no puede pasar de ${String(SUBFOLDER_MAX)} caracteres.`;
  if (FORBIDDEN.test(name) || hasControlChar(name))
    return 'Solo un nombre de carpeta: sin barras ni los caracteres : * ? " < > |.';
  if (name !== name.trim() || name.endsWith('.'))
    return 'El nombre no puede empezar ni terminar con espacio, ni terminar con punto.';
  if (name.startsWith('..') || /^\.+$/.test(name)) return 'El nombre no puede empezar con «..».';
  if (RESERVED.test(name)) return 'Ese nombre está reservado por Windows. Elige otro.';
  return null;
}
