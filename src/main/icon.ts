import path from 'node:path';

/**
 * Icono de la ventana. Empaquetada, Windows toma el icono del propio ejecutable (`packagerConfig.icon`),
 * así que solo hace falta la ruta en desarrollo, donde la ventana la lanza el `electron` genérico.
 */
export function windowIconPath(appPath: string, isPackaged: boolean): string | undefined {
  return isPackaged ? undefined : path.join(appPath, 'assets', 'icon', 'icon.png');
}
