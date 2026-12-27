import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { LoadResult } from '../modules/pmo/portfolio/model';
import { buildExecutiveData } from '../modules/pmo/report/executive-data';
import { localDay } from '../shared/day';
import { buildExecutiveReport, dataFingerprint } from './executive-report';

// Publica el reporte ejecutivo en la carpeta del equipo (spec reporte-ejecutivo, criterios 7 y 8). Solo corre si
// el interruptor de este equipo está encendido. Escribe a un archivo temporal y lo renombra: quien abra el reporte
// ve el anterior o el nuevo, nunca uno a medias. Un fallo no lanza: queda anotado para avisar y se reintenta.

export const EXECUTIVE_REPORT_FILE = 'Reporte ejecutivo.html';
// El prefijo «~$» es el de los temporales de Office: el lector de la carpeta y OneDrive lo pasan por alto.
const TEMP_FILE = `~$reporte-ejecutivo-${String(process.pid)}.tmp`;

export type ExecutiveRun = 'off' | 'noFolder' | 'unchanged' | 'written' | 'failed';

export interface ExecutiveIo {
  readText(file: string): Promise<string | null>;
  writeText(file: string, text: string): Promise<void>;
  rename(from: string, to: string): Promise<void>;
  remove(file: string): Promise<void>;
}

const realIo: ExecutiveIo = {
  readText: (file) => readFile(file, 'utf8').catch(() => null),
  writeText: (file, text) => writeFile(file, text, 'utf8'),
  rename,
  remove: (file) => rm(file, { force: true }),
};

export interface ExecutivePublisher {
  /** Actualiza el archivo si hace falta. Nunca lanza. */
  run(): Promise<ExecutiveRun>;
  /** La última escritura falló: la app avisa y reintenta en el siguiente ciclo. */
  failed(): boolean;
}

export interface ExecutivePublisherOptions {
  enabled: () => boolean;
  folder: () => string | null;
  load: (root: string) => Promise<LoadResult>;
  now: () => Date;
  io?: Partial<ExecutiveIo>;
}

const FINGERPRINT = /data-fingerprint="([A-Za-z0-9]+)"/;
const pad = (n: number): string => String(n).padStart(2, '0');
export const reportStamp = (d: Date): string => `${localDay(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;

export function createExecutivePublisher(options: ExecutivePublisherOptions): ExecutivePublisher {
  const io: ExecutiveIo = { ...realIo, ...options.io };
  let hasFailed = false;
  let running: Promise<ExecutiveRun> | null = null;
  let again = false;

  const once = async (): Promise<ExecutiveRun> => {
    if (!options.enabled()) {
      hasFailed = false;
      return 'off';
    }
    const root = options.folder();
    if (root === null) {
      hasFailed = false;
      return 'noFolder';
    }
    const target = path.join(root, EXECUTIVE_REPORT_FILE);
    const temp = path.join(root, TEMP_FILE);
    try {
      const loaded = await options.load(root);
      // Sin ningún proyecto (carpeta sin leer, copias aún sin bajar) no se pisa un reporte bueno con uno vacío.
      if (loaded.projects.length === 0) {
        hasFailed = false;
        return 'unchanged';
      }
      const now = options.now();
      const data = buildExecutiveData(loaded.projects, {
        cutoff: localDay(now),
        generatedLabel: reportStamp(now),
      });
      const fingerprint = dataFingerprint(data);
      // Se compara con lo que hay en disco, no con la memoria: si el archivo se borró o se movió, se vuelve a escribir.
      const onDisk = FINGERPRINT.exec((await io.readText(target)) ?? '')?.[1];
      if (onDisk === fingerprint) {
        hasFailed = false;
        return 'unchanged';
      }
      try {
        await io.writeText(temp, buildExecutiveReport(data));
        await io.rename(temp, target);
      } catch (error) {
        await io.remove(temp).catch(() => undefined);
        throw error;
      }
      hasFailed = false;
      return 'written';
    } catch {
      hasFailed = true;
      return 'failed';
    }
  };

  return {
    run() {
      if (running !== null) {
        again = true;
        return running;
      }
      const go = async (): Promise<ExecutiveRun> => {
        let result = await once();
        // Una petición llegó mientras se escribía: se vuelve a mirar, con los datos del momento.
        while (again) {
          again = false;
          const next = await once();
          if (result !== 'written' || next === 'failed') result = next;
        }
        return result;
      };
      running = go().finally(() => {
        running = null;
      });
      return running;
    },
    failed: () => hasFailed,
  };
}
