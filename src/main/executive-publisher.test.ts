import { mkdirSync, rmSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { highRisk, loadResult, portfolioProject } from '../modules/pmo/ui/portfolio/test-fixtures';
import { dataFingerprint } from './executive-report';
import { createExecutivePublisher, EXECUTIVE_REPORT_FILE, type ExecutiveIo } from './executive-publisher';
import { buildExecutiveData } from '../modules/pmo/report/executive-data';

// Escritura del reporte ejecutivo en la carpeta del equipo (spec reporte-ejecutivo, criterios 7 y 8).

const NOW = new Date('2027-03-01T09:30:00');
const folder = () => mkdtempSync(path.join(tmpdir(), 'pulse-exec-'));
const files = (dir: string) => readdirSync(dir).sort();

const make = (
  dir: string | null,
  over: {
    enabled?: boolean;
    projects?: ReturnType<typeof portfolioProject>[];
    io?: Partial<ExecutiveIo>;
  } = {},
) => {
  const load = vi.fn(() => Promise.resolve(loadResult(over.projects ?? [portfolioProject('P-001')])));
  const publisher = createExecutivePublisher({
    enabled: () => over.enabled ?? true,
    folder: () => dir,
    load,
    now: () => NOW,
    ...(over.io === undefined ? {} : { io: over.io }),
  });
  return { publisher, load };
};

describe('createExecutivePublisher', () => {
  it('con el interruptor apagado no escribe ni lee nada', async () => {
    const dir = folder();
    const { publisher, load } = make(dir, { enabled: false });
    expect(await publisher.run()).toBe('off');
    expect(load).not.toHaveBeenCalled();
    expect(files(dir)).toEqual([]);
  });

  it('sin carpeta del equipo no hace nada', async () => {
    const { publisher } = make(null);
    expect(await publisher.run()).toBe('noFolder');
  });

  it('escribe «Reporte ejecutivo.html» en la carpeta del equipo y no deja temporales', async () => {
    const dir = folder();
    const { publisher } = make(dir);
    expect(await publisher.run()).toBe('written');
    expect(files(dir)).toEqual([EXECUTIVE_REPORT_FILE]);
    expect(EXECUTIVE_REPORT_FILE).toBe('Reporte ejecutivo.html');
    const html = readFileSync(path.join(dir, EXECUTIVE_REPORT_FILE), 'utf8');
    expect(html).toContain('Reporte ejecutivo');
    expect(html).toContain('2027-03-01 09:30');
  });

  it('no reescribe si los datos no cambiaron', async () => {
    const dir = folder();
    const { publisher } = make(dir);
    await publisher.run();
    const target = path.join(dir, EXECUTIVE_REPORT_FILE);
    writeFileSync(target, readFileSync(target, 'utf8') + '\n<!-- marca -->');
    expect(await publisher.run()).toBe('unchanged');
    expect(readFileSync(target, 'utf8')).toContain('<!-- marca -->');
  });

  it('tras reiniciar la app reconoce un archivo que ya está al día', async () => {
    const dir = folder();
    await make(dir).publisher.run();
    expect(await make(dir).publisher.run()).toBe('unchanged');
  });

  it('si el archivo se borra o se mueve, lo vuelve a escribir', async () => {
    const dir = folder();
    const { publisher } = make(dir);
    await publisher.run();
    rmSync(path.join(dir, EXECUTIVE_REPORT_FILE));
    expect(await publisher.run()).toBe('written');
    expect(files(dir)).toEqual([EXECUTIVE_REPORT_FILE]);
  });

  it('lo actualiza cuando cambian los datos', async () => {
    const dir = folder();
    await make(dir).publisher.run();
    const other = make(dir, { projects: [portfolioProject('P-001'), portfolioProject('P-002')] });
    expect(await other.publisher.run()).toBe('written');
    expect(readFileSync(path.join(dir, EXECUTIVE_REPORT_FILE), 'utf8')).toContain('P-002');
  });

  it('un archivo ajeno con ese nombre y sin huella se reemplaza solo con datos nuevos', async () => {
    const dir = folder();
    writeFileSync(path.join(dir, EXECUTIVE_REPORT_FILE), '<html>otro</html>');
    expect(await make(dir).publisher.run()).toBe('written');
  });

  it('si la escritura falla avisa, no deja un archivo a medias y reintenta al siguiente ciclo', async () => {
    const dir = folder();
    await make(dir).publisher.run();
    const before = readFileSync(path.join(dir, EXECUTIVE_REPORT_FILE), 'utf8');
    let fail = true;
    const { publisher } = make(dir, {
      projects: [portfolioProject('P-001'), portfolioProject('P-002')],
      io: {
        rename: (from, to) => {
          if (fail) throw Object.assign(new Error('EBUSY'), { code: 'EBUSY' });
          return import('node:fs').then((fs) => fs.promises.rename(from, to));
        },
      },
    });
    expect(await publisher.run()).toBe('failed');
    expect(publisher.failed()).toBe(true);
    expect(readFileSync(path.join(dir, EXECUTIVE_REPORT_FILE), 'utf8')).toBe(before);
    expect(files(dir)).toEqual([EXECUTIVE_REPORT_FILE]);
    fail = false;
    expect(await publisher.run()).toBe('written');
    expect(publisher.failed()).toBe(false);
    expect(readFileSync(path.join(dir, EXECUTIVE_REPORT_FILE), 'utf8')).toContain('P-002');
  });

  it('si la lectura del portafolio falla, también avisa y no lanza', async () => {
    const dir = folder();
    const publisher = createExecutivePublisher({
      enabled: () => true,
      folder: () => dir,
      load: () => Promise.reject(new Error('sin red')),
      now: () => NOW,
    });
    expect(await publisher.run()).toBe('failed');
    expect(publisher.failed()).toBe(true);
    expect(files(dir)).toEqual([]);
  });

  it('con la carpeta vacía de proyectos no pisa un reporte bueno', async () => {
    const dir = folder();
    await make(dir).publisher.run();
    const before = readFileSync(path.join(dir, EXECUTIVE_REPORT_FILE), 'utf8');
    expect(await make(dir, { projects: [] }).publisher.run()).toBe('unchanged');
    expect(readFileSync(path.join(dir, EXECUTIVE_REPORT_FILE), 'utf8')).toBe(before);
  });

  it('apagarlo borra el aviso de fallo', async () => {
    const dir = folder();
    let on = true;
    const publisher = createExecutivePublisher({
      enabled: () => on,
      folder: () => dir,
      load: () => Promise.reject(new Error('x')),
      now: () => NOW,
    });
    await publisher.run();
    expect(publisher.failed()).toBe(true);
    on = false;
    await publisher.run();
    expect(publisher.failed()).toBe(false);
  });

  it('dos peticiones a la vez escriben una sola vez', async () => {
    const dir = folder();
    const { publisher, load } = make(dir);
    const [a, b] = await Promise.all([publisher.run(), publisher.run()]);
    expect([a, b]).toContain('written');
    expect(load.mock.calls.length).toBeLessThanOrEqual(2);
    expect(files(dir)).toEqual([EXECUTIVE_REPORT_FILE]);
  });

  it('la huella del archivo es la de los datos', async () => {
    const dir = folder();
    mkdirSync(dir, { recursive: true });
    const projects = [portfolioProject('P-001', { raid: [highRisk('R1')] })];
    await make(dir, { projects }).publisher.run();
    const html = readFileSync(path.join(dir, EXECUTIVE_REPORT_FILE), 'utf8');
    const data = buildExecutiveData(projects, { cutoff: '2027-03-01', generatedLabel: '' });
    expect(html).toContain(dataFingerprint(data));
  });
});
