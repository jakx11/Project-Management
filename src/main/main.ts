import { app, BrowserWindow } from 'electron';
import path from 'node:path';
import started from 'electron-squirrel-startup';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP_NAME } from '../shared/app-info';
import { selfCheckFile } from '../shared/db/connection';
import { secureWebPreferences, shouldBlockNavigation } from './security';

// El instalador de Windows (Squirrel) lanza la app al instalar/desinstalar para crear accesos directos.
if (started) {
  app.quit();
}

// Datos de usuario en %LOCALAPPDATA% (no en Roaming): los perfiles móviles y la redirección de carpetas
// copian Roaming a un servidor, y la base no puede vivir en una carpeta sincronizada (constitución 3a/4a).
app.setPath('userData', path.join(app.getPath('appData'), '..', 'Local', APP_NAME));

const createWindow = (): void => {
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    title: APP_NAME,
    webPreferences: secureWebPreferences(path.join(__dirname, 'preload.cjs')),
  });

  // Ni navegación fuera de la página de la app ni ventanas nuevas (constitución 16-17).
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (shouldBlockNavigation(url, mainWindow.webContents.getURL())) {
      event.preventDefault();
    }
  });
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    void mainWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    void mainWindow.loadFile(path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`));
  }
};

/**
 * `PULSE PMO.exe --self-check`: prueba la base en la app instalada (T002) sin abrir ventana.
 * Usa `self-check.db` (no `pulse.db`), deja el resultado en `<datos de usuario>/self-check.json` y
 * siempre sale: 0 si la fila persiste tras cerrar y reabrir, 1 si no o si no se pudo escribir el reporte.
 */
const runInstalledSelfCheck = (): void => {
  const userData = app.getPath('userData');
  const report = selfCheckFile(path.join(userData, 'self-check.db'), new Date().toISOString());
  try {
    mkdirSync(userData, { recursive: true });
    writeFileSync(
      path.join(userData, 'self-check.json'),
      JSON.stringify({ ...report, electron: process.versions.electron, userData }, null, 2),
    );
  } catch {
    app.exit(1);
    return;
  }
  app.exit(report.ok ? 0 : 1);
};

void app.whenReady().then(() => {
  if (process.argv.includes('--self-check')) {
    runInstalledSelfCheck();
    return;
  }
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
