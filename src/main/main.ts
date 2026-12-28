import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import path from 'node:path';
import started from 'electron-squirrel-startup';
import { mkdirSync, writeFileSync } from 'node:fs';
import { userInfo } from 'node:os';
import { APP_NAME } from '../shared/app-info';
import { selfCheckFile } from '../shared/db/connection';
import { channelOf, OPERATIONS } from '../shared/ipc/channels';
import { createApp, type App } from './api';
import { windowIconPath } from './icon';
import { renderReportPdf } from './pdf-window';
import { userDataPath } from './paths';
import { isTrustedSender, secureWebPreferences, shouldBlockNavigation } from './security';

// El instalador de Windows (Squirrel) lanza la app al instalar/desinstalar para crear accesos directos.
if (started) {
  app.quit();
}

// Datos de usuario en %LOCALAPPDATA% (no en Roaming): los perfiles móviles y la redirección de carpetas
// copian Roaming a un servidor, y la base no puede vivir en una carpeta sincronizada (constitución 3a/4a).
app.setPath(
  'userData',
  userDataPath(app.commandLine.getSwitchValue('user-data-dir'), app.getPath('appData'), APP_NAME),
);

/** Reintento de publicación (CA-17): al enfocar la ventana y cada 60 s. */
const RETRY_MS = 60_000;

const createWindow = (): BrowserWindow => {
  const icon = windowIconPath(app.getAppPath(), app.isPackaged);
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    title: APP_NAME,
    // El fondo del tema oscuro: sin él, la ventana asoma en blanco antes de que cargue la interfaz.
    backgroundColor: '#1a1714',
    ...(icon === undefined ? {} : { icon }),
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
  return mainWindow;
};

/** Registra `window.pulse`: un canal por operación; solo responde a la página de la ventana. */
const registerApi = (pulse: App, appUrl: () => string | null): void => {
  for (const operation of OPERATIONS) {
    ipcMain.handle(channelOf(operation), (event, ...args: unknown[]) => {
      const expected = appUrl();
      if (expected === null || !isTrustedSender(event.senderFrame?.url, expected)) {
        return {
          ok: false,
          code: 'Forbidden',
          message: 'Solo la ventana de la app puede hacer esta operación.',
        };
      }
      return pulse.handle(operation, args);
    });
  }
};

const startApp = (): void => {
  let mainWindow: BrowserWindow | null = null;
  const pulse = createApp({
    userDataDir: app.getPath('userData'),
    author: userInfo().username,
    appVersion: app.getVersion(),
    now: () => new Date().toISOString(),
    dialogs: {
      chooseFolder: async () => {
        const options = { properties: ['openDirectory' as const], title: 'Elegir la carpeta del equipo' };
        const result =
          mainWindow === null
            ? await dialog.showOpenDialog(options)
            : await dialog.showOpenDialog(mainWindow, options);
        return result.canceled ? null : (result.filePaths[0] ?? null);
      },
      chooseSavePath: async (defaultName, startFolder) => {
        const options = {
          title: 'Exportar a Excel',
          defaultPath: path.join(startFolder ?? app.getPath('documents'), defaultName),
          filters: [{ name: 'Libro de Excel', extensions: ['xlsx'] }],
        };
        const result =
          mainWindow === null
            ? await dialog.showSaveDialog(options)
            : await dialog.showSaveDialog(mainWindow, options);
        return result.canceled || result.filePath === undefined ? null : result.filePath;
      },
      choosePdfPath: async (defaultName) => {
        const options = {
          title: 'Imprimir o guardar como PDF',
          defaultPath: path.join(app.getPath('documents'), defaultName),
          filters: [{ name: 'Documento PDF', extensions: ['pdf'] }],
        };
        const result =
          mainWindow === null
            ? await dialog.showSaveDialog(options)
            : await dialog.showSaveDialog(mainWindow, options);
        return result.canceled || result.filePath === undefined ? null : result.filePath;
      },
      chooseHtmlPath: async (defaultName) => {
        const options = {
          title: 'Guardar el reporte HTML',
          defaultPath: path.join(app.getPath('documents'), defaultName),
          filters: [{ name: 'Página web', extensions: ['html'] }],
        };
        const result =
          mainWindow === null
            ? await dialog.showSaveDialog(options)
            : await dialog.showSaveDialog(mainWindow, options);
        return result.canceled || result.filePath === undefined ? null : result.filePath;
      },
      // Importar desde Excel (plan pmo-importacion §3.4): un solo archivo .xlsx; la ruta nunca va al renderer.
      chooseWorkbook: async () => {
        const options = {
          title: 'Importar desde Excel',
          properties: ['openFile' as const],
          filters: [{ name: 'Libro de Excel', extensions: ['xlsx'] }],
        };
        const result =
          mainWindow === null
            ? await dialog.showOpenDialog(options)
            : await dialog.showOpenDialog(mainWindow, options);
        return result.canceled ? null : (result.filePaths[0] ?? null);
      },
    },
    // PDF de un reporte: su HTML en una ventana oculta y aislada (reportes-gerencia, D-2).
    renderPdf: (html, { landscape }) =>
      renderReportPdf(html, (options) => new BrowserWindow(options), { landscape }),
    // PDF de lo que la ventana muestra (T119): A4, horizontal salvo el Acta de Aceptación Final (vertical), con la maquetación `@media print` del Tablero.
    printPdf: async ({ landscape }) => {
      if (mainWindow === null) throw new Error('Sin ventana');
      return mainWindow.webContents.printToPDF({
        landscape,
        pageSize: 'A4',
        printBackground: true,
        preferCSSPageSize: true,
      });
    },
  });
  // Ancla fija: la URL de la página que la ventana cargó primero, no la de cada momento (revisión T019).
  let appUrl: string | null = null;
  registerApi(pulse, () => appUrl);

  const retry = (): void => {
    pulse.retryPending();
  };
  const timer = setInterval(retry, RETRY_MS);
  const open = (): void => {
    const win = createWindow();
    mainWindow = win;
    win.webContents.once('did-finish-load', () => {
      appUrl ??= win.webContents.getURL();
    });
    win.on('focus', retry);
    win.on('closed', () => {
      mainWindow = null;
    });
  };
  open();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) open();
  });
  app.on('will-quit', () => {
    clearInterval(timer);
    pulse.close();
  });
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
  startApp();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
