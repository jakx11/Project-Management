import path from 'node:path';

/** Un segmento de la ruta es de OneDrive o SharePoint (sin distinguir mayúsculas): `OneDrive`, `OneDrive - Empresa`. */
const isSyncedSegment = (segment: string): boolean => {
  const s = segment.toLowerCase();
  return s === 'onedrive' || s === 'sharepoint' || s.startsWith('onedrive -');
};

/**
 * Carpeta de datos de usuario. Por defecto vive en %LOCALAPPDATA% (no en Roaming: los perfiles móviles y la
 * redirección de carpetas copian Roaming a un servidor, y la base no puede vivir en una carpeta sincronizada;
 * constitución 3a/4a). Si la línea de comandos trae el interruptor estándar de Chromium `--user-data-dir`,
 * se respeta para que cada prueba e2e use un perfil temporal (T027), pero solo si es una ruta absoluta que no
 * cuelga de una carpeta de OneDrive o SharePoint; si no, se ignora y se usa la carpeta por defecto.
 */
export function userDataPath(switchValue: string, appDataDir: string, appName: string): string {
  const fallback = path.join(appDataDir, '..', 'Local', appName);
  if (switchValue === '' || !path.win32.isAbsolute(switchValue)) return fallback;
  const segments = switchValue.split(/[\\/]+/);
  return segments.some(isSyncedSegment) ? fallback : switchValue;
}
