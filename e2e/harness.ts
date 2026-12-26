import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { _electron, type ElectronApplication, type Page } from 'playwright-core';
import { scadaProject } from '../src/modules/pmo/ui/test-fixtures';
import { APP_DIR } from './build';

// Utilidades de los recorridos e2e y de las capturas (T027, T028): lanzan la app Electron real contra un perfil
// y una carpeta del equipo temporales, y dejan elegir la carpeta y el libro que importar (T227) sin abrir el diálogo
// nativo.

/** El paquete `electron` exporta la ruta del ejecutable (sus tipos describen otra cosa). */
const electronPath = createRequire(import.meta.url)('electron') as unknown as string;

/** Nombre global, en el proceso principal, de la cola de libros del cuadro sustituido. */
const WORKBOOK_QUEUE = '__pulseE2eWorkbooks';

/** Procesos de Electron lanzados por esta corrida y aún vivos (se matan en `cleanup` aunque la prueba falle). */
const live = new Set<number>();

/** Mata un proceso y todos sus hijos de Chromium (si no, retienen la carpeta del perfil en Windows). */
const killTree = (pid: number): void => {
  spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
  live.delete(pid);
};

/**
 * Mata todo Electron cuya línea de comandos lleve un perfil `pulse-e2e-` de esta suite (restos de una corrida
 * que murió). Solo esos: nunca toca otras instancias de la app.
 */
export function killStragglers(): void {
  const script =
    'Get-CimInstance Win32_Process -Filter "Name=\'electron.exe\'" | ' +
    "Where-Object { $_.CommandLine -like '*--user-data-dir=*pulse-e2e-*' } | " +
    'ForEach-Object { taskkill /PID $_.ProcessId /T /F | Out-Null }';
  spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', script], { stdio: 'ignore' });
}

/** Directorios temporales de una prueba; solo `cleanup` los borra, y solo los que esta clase creó. */
export class Sandbox {
  private readonly dirs: string[] = [];

  /** Crea una carpeta temporal nueva bajo `os.tmpdir()`. */
  make(label: string): string {
    const dir = mkdtempSync(path.join(tmpdir(), `pulse-e2e-${label}-`));
    this.dirs.push(dir);
    return dir;
  }

  /**
   * Mata lo que haya quedado vivo y borra las carpetas. Nunca lanza: un fallo aquí taparía el error de la prueba;
   * lo que no se pudo borrar se avisa por la salida de errores.
   */
  cleanup(): void {
    for (const pid of [...live]) killTree(pid);
    for (const dir of this.dirs.splice(0)) {
      try {
        rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
      } catch (error) {
        process.stderr.write(`e2e: no se pudo borrar ${dir}: ${String(error)}
`);
      }
    }
  }
}

export interface LaunchOptions {
  /** Perfil (`--user-data-dir`): la base y las preferencias de esta sesión. */
  userData: string;
  /** Carpeta que devolverá el diálogo «Elegir carpeta» (sin ventana nativa). */
  teamFolder?: string;
  /**
   * Libros que devolverán, en orden, los cuadros «Importar desde Excel» (`openFile`, sin ventana nativa). Con la
   * cola vacía, el cuadro se cancela. Se pueden encolar más con `queueWorkbook`.
   */
  workbooks?: string[];
  /** Interruptores extra de la línea de comandos (p. ej. bloquear la resolución de nombres). */
  args?: string[];
  /** Archivo donde el detector de red (`net-hook.cjs`) anota cada intento de conexión no local del proceso principal. */
  netLog?: string;
}

export interface Session {
  app: ElectronApplication;
  page: Page;
  pid: number;
  /** Milisegundos desde pedir el lanzamiento hasta ver la primera pantalla de la app. */
  startupMs: number;
}

/** Espera la primera pantalla real (la barra lateral puede estar escondida por preferencia: basta con que exista): el menú lateral y el título de la pantalla (no «Abriendo la app…»). */
export async function waitForFirstScreen(page: Page): Promise<void> {
  await page.locator('aside.sb').waitFor({ state: 'attached' });
  await page.locator('main.canvas:not([aria-busy="true"]) h1').first().waitFor({ state: 'visible' });
}

/** Entorno de la app: el del equipo, sin lo que cambiaría lo que se prueba, más la ruta del registro del detector de red si se pide. */
function environmentOf(options: LaunchOptions): Record<string, string> {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      (entry): entry is [string, string] =>
        entry[1] !== undefined && entry[0] !== 'ELECTRON_RUN_AS_NODE' && entry[0] !== 'NODE_OPTIONS',
    ),
  );
  if (options.netLog !== undefined) env.PULSE_NET_LOG = options.netLog;
  return env;
}

export async function launch(options: LaunchOptions): Promise<Session> {
  mkdirSync(options.userData, { recursive: true });
  const started = performance.now();
  const app = await _electron.launch({
    executablePath: electronPath,
    // Playwright borra NODE_OPTIONS, así que el detector se carga con `-r` (antes que la app).
    args: [
      ...(options.netLog === undefined ? [] : ['-r', path.join(import.meta.dirname, 'net-hook.cjs')]),
      APP_DIR,
      `--user-data-dir=${options.userData}`,
      // Pruebas deterministas independientes de la escala de la pantalla: con Windows al 175 % la pantalla mide
      // ~1098 px CSS, la ventana se recorta por debajo del corte de 1100 px (barra lateral → «Menú», enlaces ocultos)
      // y los anchos salen fraccionarios (body 1 px más ancho a 375 px). Con escala 1, la ventana es la de 1280×800.
      '--force-device-scale-factor=1',
      ...(options.args ?? []),
    ],
    env: environmentOf(options),
  });
  const pid = app.process().pid;
  if (pid === undefined) throw new Error('Electron no arrancó: sin pid.');
  live.add(pid);
  try {
    if (options.teamFolder !== undefined || options.workbooks !== undefined) {
      await app.evaluate(
        ({ dialog }, { folder, workbooks, name }) => {
          const queue: string[] = [...workbooks];
          (globalThis as unknown as Record<string, unknown>)[name] = queue;
          // `showOpenDialog([ventana,] opciones)`: «abrir archivo» toma la cola; «abrir carpeta», la del equipo.
          // Sin carpeta del equipo (solo `workbooks`) o con la cola vacía, el cuadro responde cancelado.
          dialog.showOpenDialog = (...args: unknown[]) => {
            const opts = args[args.length - 1] as { properties?: string[] } | undefined;
            const chosen = opts?.properties?.includes('openFile') === true ? queue.shift() : folder;
            return Promise.resolve(
              typeof chosen === 'string'
                ? { canceled: false, filePaths: [chosen] }
                : { canceled: true, filePaths: [] },
            );
          };
        },
        { folder: options.teamFolder ?? null, workbooks: options.workbooks ?? [], name: WORKBOOK_QUEUE },
      );
    }
    const page = await app.firstWindow();
    await waitForFirstScreen(page);
    return { app, page, pid, startupMs: performance.now() - started };
  } catch (error) {
    // Si falla tras lanzar, no se deja el proceso huérfano reteniendo el perfil.
    killTree(pid);
    throw error;
  }
}

/**
 * Encola la ruta que devolverá el próximo cuadro «Importar desde Excel». Requiere lanzar con `teamFolder` o
 * `workbooks` (es lo que sustituye el cuadro nativo).
 */
export async function queueWorkbook(app: ElectronApplication, file: string): Promise<void> {
  const queued = await app.evaluate(
    (_electron, { name, path: next }) => {
      const queue = (globalThis as unknown as Record<string, unknown>)[name];
      if (!Array.isArray(queue)) return false;
      queue.push(next);
      return true;
    },
    { name: WORKBOOK_QUEUE, path: file },
  );
  if (!queued) throw new Error('El cuadro de archivos no está sustituido: lanza con teamFolder o workbooks.');
}

/** Cierre ordenado, como lo haría la persona (cierra la ventana y la app sale por `window-all-closed`). */
export async function closeGracefully(session: Session): Promise<void> {
  const exited = once(session.app.process(), 'exit');
  await session.app.close();
  await exited.catch(() => undefined);
  live.delete(session.pid);
}

/** Cierre forzado: se mata el proceso sin cerrar la ventana ni dejar correr nada de la interfaz. */
export async function killHard(session: Session): Promise<void> {
  const exited = once(session.app.process(), 'exit');
  killTree(session.pid);
  await exited;
}

/** Llama a `window.pulse.<grupo>.<operación>(...args)` desde la página, como lo hace la interfaz. */
export async function pulse<T = unknown>(page: Page, operation: string, ...args: unknown[]): Promise<T> {
  return page.evaluate(
    ([name, params]) => {
      const [group, method] = (name as string).split('.') as [string, string];
      const api = window.pulse as unknown as Record<string, Record<string, (...a: unknown[]) => unknown>>;
      return (api[group]?.[method]?.(...(params as unknown[])) ??
        Promise.reject(new Error(name as string))) as Promise<T>;
    },
    [operation, args] as const,
  );
}

export const go = (page: Page, hash: string): Promise<void> =>
  page.evaluate((h) => {
    window.location.hash = h;
  }, hash);

interface Ok {
  ok: boolean;
  code?: string;
  message?: string;
}

const must = <T extends Ok>(what: string, result: T): T => {
  if (!result.ok) throw new Error(`${what} falló: ${result.code ?? ''} ${result.message ?? ''}`);
  return result;
};

export const SCADA_ID = 'P-014';

/** Elija la carpeta del equipo (el diálogo está sustituido) y crea el proyecto SCADA con todas sus secciones. */
export async function seedScada(page: Page): Promise<void> {
  must('elegir carpeta', await pulse<Ok>(page, 'setup.chooseTeamFolder'));
  const scada = scadaProject();
  must('crear proyecto', await pulse<Ok>(page, 'projects.create', SCADA_ID, scada.general));
  // Los hitos ya no se escriben a mano (D-6): son de solo lectura y salen del cronograma; el SCADA nace sin ellos.
  for (const section of ['classification', 'controlPoints', 'raid'] as const) {
    must(`guardar ${section}`, await pulse<Ok>(page, 'projects.update', SCADA_ID, section, scada[section]));
  }
  // La interfaz lee el estado al abrir: se recarga para que vea la carpeta y el proyecto (como al reabrir la app).
  await page.reload();
  await waitForFirstScreen(page);
}

/** En la vista previa (CR-09): espera a ver dibujada la primera página y pulsa «Guardar PDF». */
export async function savePreview(page: Page): Promise<void> {
  const dialog = page.getByRole('dialog', { name: 'Vista previa del PDF' });
  await dialog.locator('canvas').first().waitFor({ state: 'visible', timeout: 60_000 });
  await dialog.getByRole('button', { name: 'Guardar PDF' }).click();
}
