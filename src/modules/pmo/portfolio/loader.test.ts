import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { MAX_COPY_BYTES } from '../../../shared/team-folder/read';
import type { PublishedCopyV1 } from '../main/published-copy';
import { createLoaderState, loadPortfolio, type LoaderIo } from './loader';
import { LIMITS } from './read-workbook';
import type { ScanCandidate, ScanResult } from './scan';
import { transferWorkbookBytes } from '../export/transfer-test-book';
import { buildScheduleBook } from '../schedule-import/test-book';
import { buildWorkbook, sampleProject } from './test-fixtures';

// Carga con caché y carga única en vuelo (T108; plan §2 `cache`, §4). Las pruebas unitarias inyectan el escáner y el
// disco; la de integración usa una carpeta temporal REAL.

const ROOT = '/equipo';
const COPY = JSON.parse(
  readFileSync(
    path.resolve(__dirname, '../../../../fixtures/copia-publicada-v1/ana/pmo-proyecto/P-001.json'),
    'utf8',
  ),
) as PublishedCopyV1;

let original: Buffer; // P-201 y P-202, de «Ana Pérez»
let originalLuis: Buffer; // P-203, de «Luis Mora»
let exported: Buffer; // P-301

beforeAll(async () => {
  original = await buildWorkbook({
    layout: 'original',
    author: 'Ana Pérez',
    projects: [sampleProject('P-201'), sampleProject('P-202')],
  });
  originalLuis = await buildWorkbook({
    layout: 'original',
    author: 'Luis Mora',
    projects: [sampleProject('P-203')],
  });
  exported = await buildWorkbook({ layout: 'app', author: 'Marta Ruiz', projects: [sampleProject('P-301')] });
});

/** Un disco y un escáner falsos y controlables. */
function fake(initial: Record<string, Uint8Array | Error>) {
  const files = new Map(Object.entries(initial));
  const mtimes = new Map<string, number>();
  const sizes = new Map<string, number>();
  let problems: ScanResult['problems'] = [];
  const reads: string[] = [];
  let active = 0;
  let maxActive = 0;
  let scans = 0;
  let gate: Promise<void> | null = null;
  const io: LoaderIo = {
    async readBytes(file) {
      reads.push(file);
      active += 1;
      maxActive = Math.max(maxActive, active);
      try {
        if (gate) await gate;
        else await Promise.resolve();
        const value = files.get(file);
        if (value === undefined) throw Object.assign(new Error('no existe'), { code: 'ENOENT' });
        if (value instanceof Error) throw value;
        return value;
      } finally {
        active -= 1;
      }
    },
  };
  const candidate = (file: string, size?: number): ScanCandidate => {
    const value = files.get(file);
    return {
      path: file,
      kind: file.endsWith('.json') ? 'json' : 'xlsx',
      mtimeMs: mtimes.get(file) ?? 1000,
      size: size ?? sizes.get(file) ?? (value instanceof Uint8Array ? value.length : 0),
    };
  };
  const scan = (): Promise<ScanResult> => {
    scans += 1;
    return Promise.resolve({ candidates: [...files.keys()].map((f) => candidate(f)), problems });
  };
  return {
    io,
    scan,
    state: createLoaderState(),
    reads,
    get maxActive() {
      return maxActive;
    },
    get scans() {
      return scans;
    },
    set(file: string, value: Uint8Array | Error, mtimeMs?: number, size?: number) {
      files.set(file, value);
      if (mtimeMs !== undefined) mtimes.set(file, mtimeMs);
      if (size !== undefined) sizes.set(file, size);
    },
    remove: (file: string) => files.delete(file),
    setProblems: (p: ScanResult['problems']) => {
      problems = p;
    },
    hold(): () => void {
      let release: () => void = () => undefined;
      gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      return () => {
        gate = null;
        release();
      };
    },
  };
}

const deps = (f: ReturnType<typeof fake>) => ({ io: f.io, scan: f.scan, state: f.state });
const ids = (r: { projects: { key: string }[] }) => r.projects.map((p) => p.key);

describe('loadPortfolio — caché por archivo', () => {
  it('la segunda carga no relee los archivos sin cambios y da lo mismo', async () => {
    const f = fake({ [`${ROOT}/ana.xlsx`]: original, [`${ROOT}/marta.xlsx`]: exported });
    const first = await loadPortfolio(ROOT, deps(f));
    expect(f.reads).toHaveLength(2);
    const second = await loadPortfolio(ROOT, deps(f));
    expect(f.reads).toHaveLength(2);
    expect(ids(second)).toEqual(['P-201', 'P-202', 'P-301']);
    expect(second).toEqual(first);
    expect(f.scans).toBe(2); // el escaneo sí se repite: así se ven los archivos nuevos
  });

  it('un archivo modificado (fecha) se relee y los demás no', async () => {
    const f = fake({ [`${ROOT}/ana.xlsx`]: original, [`${ROOT}/marta.xlsx`]: exported });
    await loadPortfolio(ROOT, deps(f));
    f.set(`${ROOT}/ana.xlsx`, originalLuis, 5000);
    const result = await loadPortfolio(ROOT, deps(f));
    expect(f.reads.slice(2)).toEqual([`${ROOT}/ana.xlsx`]);
    expect(ids(result)).toEqual(['P-203', 'P-301']);
  });

  it('un archivo con otro tamaño pero la misma fecha también se relee', async () => {
    const f = fake({ [`${ROOT}/ana.xlsx`]: original });
    await loadPortfolio(ROOT, deps(f));
    f.set(`${ROOT}/ana.xlsx`, originalLuis); // misma fecha (1000), otro tamaño
    const result = await loadPortfolio(ROOT, deps(f));
    expect(f.reads).toHaveLength(2);
    expect(ids(result)).toEqual(['P-203']);
  });

  it('un archivo que desaparece sale de la caché y del resultado; si vuelve se relee', async () => {
    const f = fake({ [`${ROOT}/ana.xlsx`]: original, [`${ROOT}/marta.xlsx`]: exported });
    await loadPortfolio(ROOT, deps(f));
    f.remove(`${ROOT}/ana.xlsx`);
    expect(ids(await loadPortfolio(ROOT, deps(f)))).toEqual(['P-301']);
    f.set(`${ROOT}/ana.xlsx`, original);
    expect(ids(await loadPortfolio(ROOT, deps(f))).sort()).toEqual(['P-201', 'P-202', 'P-301']);
    expect(f.reads.filter((r) => r.endsWith('ana.xlsx'))).toHaveLength(2);
  });

  it('un fallo de lectura (OneDrive, permiso) no se guarda: al siguiente intento se relee', async () => {
    const f = fake({ [`${ROOT}/ana.xlsx`]: new Error('no descargado'), [`${ROOT}/marta.xlsx`]: exported });
    const first = await loadPortfolio(ROOT, deps(f));
    expect(first.problems).toEqual([
      {
        file: 'ana.xlsx',
        reason: expect.stringContaining('no está descargado') as unknown as string,
      },
    ]);
    f.set(`${ROOT}/ana.xlsx`, original, undefined, 0); // misma fecha y mismo tamaño que cuando falló
    const second = await loadPortfolio(ROOT, deps(f));
    expect(ids(second)).toEqual(['P-201', 'P-202', 'P-301']);
    expect(second.problems).toEqual([]);
  });

  it('un libro ilegible por contenido se guarda: no se relee mientras no cambie', async () => {
    const junk = await buildWorkbook({ layout: 'other', projects: [] });
    const f = fake({ [`${ROOT}/malo.xlsx`]: junk });
    const first = await loadPortfolio(ROOT, deps(f));
    const second = await loadPortfolio(ROOT, deps(f));
    expect(f.reads).toHaveLength(1);
    expect(second.problems).toEqual(first.problems);
    expect(second.problems).toHaveLength(1);
  });

  it('el permiso denegado usa su motivo', async () => {
    const f = fake({
      [`${ROOT}/ana.xlsx`]: Object.assign(new Error('x'), { code: 'EACCES' }),
    });
    const r = await loadPortfolio(ROOT, deps(f));
    expect(r.problems).toEqual([{ file: 'ana.xlsx', reason: 'No hay permiso para leer el archivo.' }]);
  });
});

describe('loadPortfolio — carga única en vuelo', () => {
  it('una carga simultánea espera a la primera y comparte su resultado', async () => {
    const f = fake({ [`${ROOT}/ana.xlsx`]: original });
    const release = f.hold();
    const a = loadPortfolio(ROOT, deps(f));
    const b = loadPortfolio(ROOT, deps(f));
    release();
    const [ra, rb] = await Promise.all([a, b]);
    expect(ra).toBe(rb);
    expect(f.reads).toHaveLength(1);
    expect(f.scans).toBe(1);
  });

  it('terminada la carga, la siguiente llamada hace una nueva (no queda pegada)', async () => {
    const f = fake({ [`${ROOT}/ana.xlsx`]: original });
    await loadPortfolio(ROOT, deps(f));
    await loadPortfolio(ROOT, deps(f));
    expect(f.scans).toBe(2);
  });

  it('carpetas distintas no comparten la carga en vuelo', async () => {
    const f = fake({ [`${ROOT}/ana.xlsx`]: original });
    const release = f.hold();
    const a = loadPortfolio('/otra', deps(f));
    const b = loadPortfolio(ROOT, deps(f));
    release();
    await Promise.all([a, b]);
    expect(f.scans).toBe(2);
  });

  it('si el escaneo lanza, la promesa rechaza y la siguiente carga se puede intentar', async () => {
    const f = fake({ [`${ROOT}/ana.xlsx`]: original });
    let fail = true;
    const scan = (): Promise<ScanResult> => (fail ? Promise.reject(new Error('boom')) : f.scan());
    await expect(loadPortfolio(ROOT, { io: f.io, scan, state: f.state })).rejects.toThrow('boom');
    fail = false;
    expect(ids(await loadPortfolio(ROOT, { io: f.io, scan, state: f.state }))).toEqual(['P-201', 'P-202']);
  });
});

describe('loadPortfolio — lectura acotada', () => {
  it('lee con concurrencia acotada a 3 archivos a la vez', async () => {
    const entries = Object.fromEntries(
      Array.from({ length: 8 }, (_, i) => [`${ROOT}/l${String(i)}.xlsx`, new Uint8Array([i])]),
    );
    const f = fake(entries);
    await loadPortfolio(ROOT, deps(f));
    expect(f.reads).toHaveLength(8);
    expect(f.maxActive).toBeGreaterThan(1);
    expect(f.maxActive).toBeLessThanOrEqual(3);
  });

  it('un libro de más de 10 MB no se lee del disco y se lista con su motivo', async () => {
    const f = fake({ [`${ROOT}/enorme.xlsx`]: new Uint8Array(1) });
    const scan = async (): Promise<ScanResult> => {
      const r = await f.scan();
      return { ...r, candidates: r.candidates.map((c) => ({ ...c, size: LIMITS.bytes + 1 })) };
    };
    const r = await loadPortfolio(ROOT, { io: f.io, scan, state: f.state });
    expect(f.reads).toHaveLength(0);
    expect(r.problems).toEqual([
      {
        file: 'enorme.xlsx',
        reason: 'El archivo es demasiado grande para ser un libro PULSE (más de 10 MB).',
      },
    ]);
  });

  it('una copia JSON de más de 5 MB no se lee del disco', async () => {
    const f = fake({ [`${ROOT}/ana/pmo-proyecto/P-001.json`]: new Uint8Array(1) });
    const scan = async (): Promise<ScanResult> => {
      const r = await f.scan();
      return { ...r, candidates: r.candidates.map((c) => ({ ...c, size: MAX_COPY_BYTES + 1 })) };
    };
    const r = await loadPortfolio(ROOT, { io: f.io, scan, state: f.state });
    expect(f.reads).toHaveLength(0);
    expect(r.problems).toHaveLength(1);
    expect(r.problems[0]?.reason).toContain('5 MB');
  });
});

describe('loadPortfolio — resultado', () => {
  it('un ilegible junto a válidos: salen los válidos y el malo en problems con motivo', async () => {
    const broken = await buildWorkbook({ layout: 'broken', projects: [sampleProject('P-900')] });
    const f = fake({
      [`${ROOT}/ana.xlsx`]: original,
      [`${ROOT}/danado.xlsx`]: broken,
      [`${ROOT}/vacio.xlsx`]: new Uint8Array(0),
    });
    const r = await loadPortfolio(ROOT, deps(f));
    expect(ids(r)).toEqual(['P-201', 'P-202']);
    expect(r.files.map((x) => x.file)).toEqual(['ana.xlsx']);
    expect(r.problems.map((p) => p.file).sort()).toEqual(['danado.xlsx', 'vacio.xlsx']);
    for (const p of r.problems) expect(p.reason).toMatch(/[a-záéíóú]/);
    for (const p of r.problems) expect(p.reason).not.toContain(ROOT);
  });

  it('describe cada archivo leído: etiqueta, autor, formato, proyectos y rango de IDs', async () => {
    const f = fake({ [`${ROOT}/ana.xlsx`]: original, [`${ROOT}/marta.xlsx`]: exported });
    const r = await loadPortfolio(ROOT, deps(f));
    expect(r.files).toEqual([
      expect.objectContaining({
        file: 'ana.xlsx',
        author: 'Ana Pérez',
        format: 'xlsx',
        projectCount: 2,
      }),
      expect.objectContaining({ file: 'marta.xlsx', author: 'Marta Ruiz', format: 'xlsx', projectCount: 1 }),
    ]);
    expect(r.projects.map((p) => p.source.file)).toEqual(['ana.xlsx', 'ana.xlsx', 'marta.xlsx']);
  });

  it('la fecha de lectura de un libro original es la de modificación del archivo', async () => {
    const f = fake({ [`${ROOT}/ana.xlsx`]: original });
    f.set(`${ROOT}/ana.xlsx`, original, Date.UTC(2027, 1, 3, 12, 0, 0));
    const r = await loadPortfolio(ROOT, deps(f));
    expect(r.projects[0]?.source.updatedAt).toBe('2027-02-03T12:00:00.000Z');
  });

  it('carpeta vacía: resultado vacío, no error (AC11)', async () => {
    const f = fake({});
    expect(await loadPortfolio(ROOT, deps(f))).toEqual({
      projects: [],
      files: [],
      problems: [],
      warnings: [],
    });
  });

  it('carpeta sin proyectos pero con un problema: vacío con el problema', async () => {
    const f = fake({});
    f.setProblems([{ file: 'x.xls', reason: 'Formato no admitido.' }]);
    const r = await loadPortfolio(ROOT, deps(f));
    expect(r.projects).toEqual([]);
    expect(r.problems).toEqual([{ file: 'x.xls', reason: 'Formato no admitido.' }]);
  });

  it('une los problemas del escáner con los de lectura y quita los repetidos (archivo + motivo)', async () => {
    const f = fake({
      [`${ROOT}/ana.xlsx`]: original,
      [`${ROOT}/malo.xlsx`]: new Uint8Array(0),
    });
    f.setProblems([
      { file: 'enlace', reason: 'Es un acceso directo o enlace; no se sigue.' },
      { file: 'enlace', reason: 'Es un acceso directo o enlace; no se sigue.' },
      { file: 'malo.xlsx', reason: 'otro motivo distinto' },
    ]);
    const r = await loadPortfolio(ROOT, deps(f));
    expect(r.problems.filter((p) => p.file === 'enlace')).toHaveLength(1);
    // Mismo archivo con motivos distintos: ambos se conservan.
    expect(r.problems.filter((p) => p.file === 'malo.xlsx')).toHaveLength(2);
  });

  it('con más de un archivo, los avisos de archivo y de proyecto llevan la etiqueta; con uno, no', async () => {
    const sinHitos = await buildWorkbook({
      layout: 'original',
      author: 'Ana Pérez',
      projects: [sampleProject('P-201')],
      omitSheets: ['Hitos'],
    });
    const solo = fake({ [`${ROOT}/ana.xlsx`]: sinHitos });
    const one = await loadPortfolio(ROOT, deps(solo));
    expect(one.warnings.some((w) => w.includes('Hitos'))).toBe(true);
    expect(one.warnings.some((w) => w.startsWith('['))).toBe(false);

    const dos = fake({ [`${ROOT}/ana.xlsx`]: sinHitos, [`${ROOT}/marta.xlsx`]: exported });
    const two = await loadPortfolio(ROOT, deps(dos));
    expect(two.warnings.some((w) => w.startsWith('[Ana Pérez] ') && w.includes('Hitos'))).toBe(true);
  });

  it('un ID repetido de otro autor sale con sufijo y el aviso de fusión', async () => {
    const dup = await buildWorkbook({
      layout: 'original',
      author: 'Luis Mora',
      projects: [sampleProject('P-201')],
    });
    const f = fake({ [`${ROOT}/ana.xlsx`]: original, [`${ROOT}/luis.xlsx`]: dup });
    const r = await loadPortfolio(ROOT, deps(f));
    expect(ids(r)).toEqual(['P-201·A', 'P-202', 'P-201·B']);
    // El aviso de fusión vive en los proyectos afectados, una sola vez cada uno, y NO se repite en `warnings`.
    const mergeNote = r.projects[0]?.warnings.find((w) => w.includes('P-201'));
    expect(mergeNote).toBeTruthy();
    expect(
      r.projects.filter((p) => p.sourceId === 'P-201').every((p) => p.warnings.includes(mergeNote ?? '')),
    ).toBe(true);
    expect(r.warnings.filter((w) => w.includes('P-201'))).toEqual([]);
  });

  it('cada hecho se cuenta una vez: lo que ya está en un proyecto no se copia a `warnings` (defecto T118)', async () => {
    const dup = await buildWorkbook({
      layout: 'original',
      author: 'Luis Mora',
      projects: [sampleProject('P-201')],
    });
    const f = fake({ [`${ROOT}/ana.xlsx`]: original, [`${ROOT}/luis.xlsx`]: dup });
    const r = await loadPortfolio(ROOT, deps(f));
    const inProjects = new Set(r.projects.flatMap((p) => p.warnings));
    const stripped = r.warnings.map((w) => w.replace(/^\[[^\]]*\] /, ''));
    expect(stripped.filter((w) => inProjects.has(w))).toEqual([]);
  });

  it('no muta lo guardado en la caché: dos cargas dan objetos independientes en la superficie', async () => {
    const f = fake({ [`${ROOT}/ana.xlsx`]: original });
    const a = await loadPortfolio(ROOT, deps(f));
    a.projects.length = 0;
    a.warnings.push('ensuciado');
    const b = await loadPortfolio(ROOT, deps(f));
    expect(ids(b)).toEqual(['P-201', 'P-202']);
    expect(b.warnings).not.toContain('ensuciado');
  });
});

describe('loadPortfolio — último resultado bueno', () => {
  it('si ningún archivo sirve, conserva la última lectura buena con un aviso y los problemas actuales', async () => {
    const f = fake({ [`${ROOT}/ana.xlsx`]: original });
    const good = await loadPortfolio(ROOT, deps(f));
    f.set(`${ROOT}/ana.xlsx`, new Uint8Array(0), 9000); // ahora llega dañado
    const r = await loadPortfolio(ROOT, deps(f));
    expect(ids(r)).toEqual(ids(good));
    expect(r.files).toEqual(good.files);
    expect(r.problems).toEqual([{ file: 'ana.xlsx', reason: 'El archivo está vacío.' }]);
    expect(r.warnings.at(-1)).toBe(
      'No se pudo leer ningún archivo de la carpeta; se muestra la última lectura correcta.',
    );
    expect(r.warnings.slice(0, -1)).toEqual(good.warnings);
  });

  it('sin lectura previa y sin archivos válidos: vacío con los problemas, sin aviso de «última lectura»', async () => {
    const f = fake({ [`${ROOT}/ana.xlsx`]: new Uint8Array(0) });
    const r = await loadPortfolio(ROOT, deps(f));
    expect(r.projects).toEqual([]);
    expect(r.problems).toHaveLength(1);
    expect(r.warnings).toEqual([]);
  });

  it('el aviso no se acumula en cargas fallidas seguidas', async () => {
    const f = fake({ [`${ROOT}/ana.xlsx`]: original });
    await loadPortfolio(ROOT, deps(f));
    f.set(`${ROOT}/ana.xlsx`, new Uint8Array(0), 9000);
    await loadPortfolio(ROOT, deps(f));
    const third = await loadPortfolio(ROOT, deps(f));
    expect(third.warnings.filter((w) => w.includes('última lectura correcta'))).toHaveLength(1);
  });

  it('una carga con al menos un archivo válido reemplaza al último bueno', async () => {
    const f = fake({ [`${ROOT}/ana.xlsx`]: original });
    await loadPortfolio(ROOT, deps(f));
    f.set(`${ROOT}/ana.xlsx`, originalLuis, 9000);
    const fresh = await loadPortfolio(ROOT, deps(f));
    f.set(`${ROOT}/ana.xlsx`, new Uint8Array(0), 9500);
    const after = await loadPortfolio(ROOT, deps(f));
    expect(ids(fresh)).toEqual(['P-203']);
    expect(ids(after)).toEqual(['P-203']);
  });

  it('si la carpeta queda realmente vacía, no resucita lo anterior', async () => {
    const f = fake({ [`${ROOT}/ana.xlsx`]: original });
    await loadPortfolio(ROOT, deps(f));
    f.remove(`${ROOT}/ana.xlsx`);
    expect((await loadPortfolio(ROOT, deps(f))).projects).toEqual([]);
  });

  it('el último bueno es por carpeta', async () => {
    const f = fake({ [`${ROOT}/ana.xlsx`]: new Uint8Array(0) });
    const g = fake({ [`/otra/ana.xlsx`]: original });
    const state = createLoaderState();
    await loadPortfolio('/otra', { io: g.io, scan: g.scan, state });
    const r = await loadPortfolio(ROOT, { io: f.io, scan: f.scan, state });
    expect(r.projects).toEqual([]);
  });
});

describe('loadPortfolio — copias JSON', () => {
  const json = (copy: unknown): Uint8Array => new TextEncoder().encode(JSON.stringify(copy));

  it('lee una copia publicada y la deja con su origen', async () => {
    const f = fake({ [`${ROOT}/ana/pmo-proyecto/P-001.json`]: json(COPY) });
    const r = await loadPortfolio(ROOT, deps(f));
    expect(r.problems).toEqual([]);
    expect(r.projects).toHaveLength(1);
    expect(r.projects[0]).toMatchObject({
      key: 'P-001',
      source: { file: 'ana/pmo-proyecto/P-001.json', format: 'json', author: COPY.meta.author },
    });
    expect(r.files[0]).toMatchObject({ format: 'json', projectCount: 1 });
  });

  it('lista con su motivo una copia que no es JSON, una de otro módulo y una con nombre distinto del ID', async () => {
    const f = fake({
      [`${ROOT}/a/pmo-proyecto/P-001.json`]: new TextEncoder().encode('{no es json'),
      [`${ROOT}/b/pmo-proyecto/P-001.json`]: json({ ...COPY, meta: { ...COPY.meta, module: 'otro' } }),
      [`${ROOT}/c/pmo-proyecto/P-009.json`]: json(COPY),
    });
    const r = await loadPortfolio(ROOT, deps(f));
    expect(r.projects).toEqual([]);
    expect(r.problems.map((p) => [p.file, p.reason])).toEqual([
      ['a/pmo-proyecto/P-001.json', 'El archivo no es un JSON válido.'],
      ['b/pmo-proyecto/P-001.json', expect.stringContaining('otro módulo') as unknown as string],
      ['c/pmo-proyecto/P-009.json', expect.stringContaining('no coincide') as unknown as string],
    ]);
  });

  it('el mismo proyecto en JSON y en libro, mismo autor: se cuenta una vez, sin aviso', async () => {
    const sameAuthor = await buildWorkbook({
      layout: 'app',
      author: COPY.meta.author,
      projects: [sampleProject('P-001')],
    });
    const f = fake({
      [`${ROOT}/ana/pmo-proyecto/P-001.json`]: json(COPY),
      [`${ROOT}/ana/P-001.xlsx`]: sameAuthor,
    });
    const r = await loadPortfolio(ROOT, deps(f));
    expect(ids(r)).toEqual(['P-001']);
    expect(r.warnings.filter((w) => w.includes('P-001'))).toEqual([]);
  });
});

describe('loadPortfolio — carpeta temporal real (AC1, AC3)', () => {
  const base = mkdtempSync(path.join(tmpdir(), 'pulse-loader-'));
  afterAll(() => {
    rmSync(base, { recursive: true, force: true });
  });

  const put = (root: string, rel: string, content: Uint8Array | string): string => {
    const full = path.join(root, ...rel.split('/'));
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, content);
    return full;
  };

  it('libro original + libro exportado + JSON + uno dañado: proyectos de todos, archivos listados, el dañado con motivo', async () => {
    const root = path.join(base, 'completo');
    mkdirSync(root);
    put(root, 'ana/Herramienta de Proyectos/01_PULSE_Datos_Ana.xlsx', original);
    put(root, 'marta/P-301.xlsx', exported);
    put(root, 'luis/pmo-proyecto/P-001.json', JSON.stringify(COPY));
    put(
      root,
      'pedro/dañado.xlsx',
      await buildWorkbook({ layout: 'broken', projects: [sampleProject('P-900')] }),
    );
    put(root, 'temp/~$bloqueo.xlsx', 'lock');
    const state = createLoaderState();

    const r = await loadPortfolio(root, { state });

    expect(r.projects.map((p) => p.key).sort()).toEqual(['P-001', 'P-201', 'P-202', 'P-301']);
    expect(r.files.map((x) => x.file).sort()).toEqual([
      'ana/Herramienta de Proyectos/01_PULSE_Datos_Ana.xlsx',
      'luis/pmo-proyecto/P-001.json',
      'marta/P-301.xlsx',
    ]);
    expect(r.files.map((x) => x.format).sort()).toEqual(['json', 'xlsx', 'xlsx']);
    expect(r.problems).toEqual([
      {
        file: 'pedro/dañado.xlsx',
        reason: expect.stringContaining('dañado') as unknown as string,
      },
    ]);
    expect(JSON.stringify(r)).not.toContain(base);
  });

  it('CT-18, CT-25: las copias v3 se leen con la tabla única: la ilegible en su transferencia no pierde el proyecto', async () => {
    const root = path.join(base, 'v3');
    mkdirSync(root);
    const v3 = path.resolve(__dirname, '../../../../fixtures/copia-publicada-v3/ana/pmo-proyecto');
    for (const id of ['P-001', 'P-002', 'P-007'])
      put(root, `ana/pmo-proyecto/${id}.json`, readFileSync(path.join(v3, `${id}.json`), 'utf8'));

    const r = await loadPortfolio(root, { state: createLoaderState() });

    expect(r.problems).toEqual([]);
    expect(r.projects.map((p) => p.key).sort()).toEqual(['P-001', 'P-002', 'P-007']);
    expect(r.files.map((x) => x.format)).toEqual(['json', 'json', 'json']);
  });

  it('CT-25: una copia v3 con la transferencia ilegible aparece con su motivo y las demás no cambian', async () => {
    const root = path.join(base, 'v3-ilegible');
    mkdirSync(root);
    const v3 = path.resolve(__dirname, '../../../../fixtures/copia-publicada-v3/ana/pmo-proyecto');
    const bad = JSON.parse(readFileSync(path.join(v3, 'P-002.json'), 'utf8')) as {
      data: { transfer: Record<string, unknown> };
    };
    bad.data.transfer = { ...bad.data.transfer, inventado: true };
    put(root, 'ana/pmo-proyecto/P-001.json', readFileSync(path.join(v3, 'P-001.json'), 'utf8'));
    put(root, 'ana/pmo-proyecto/P-002.json', JSON.stringify(bad));

    const r = await loadPortfolio(root, { state: createLoaderState() });

    expect(r.problems).toEqual([]);
    const byKey = new Map(r.projects.map((p) => [p.key, p]));
    expect(byKey.get('P-002')?.transferDigest).toBeNull();
    expect(byKey.get('P-002')?.transferIssue).toMatch(/no se puede leer/);
    expect(byKey.get('P-001')?.transferDigest).not.toBeNull();
    expect(byKey.get('P-001')?.transferIssue).toBeNull();
  });

  it('una copia v2 se carga sin transferencia (transferDigest y transferIssue en null)', async () => {
    const root = path.join(base, 'v2-sin-transfer');
    mkdirSync(root);
    put(
      root,
      'ana/pmo-proyecto/P-001.json',
      readFileSync(
        path.resolve(__dirname, '../../../../fixtures/copia-publicada-v2/ana/pmo-proyecto/P-001.json'),
        'utf8',
      ),
    );
    const r = await loadPortfolio(root, { state: createLoaderState() });
    expect(r.projects[0]?.transferDigest).toBeNull();
    expect(r.projects[0]?.transferIssue).toBeNull();
  });

  it('un archivo modificado en disco se relee; uno intacto no (fecha real)', async () => {
    const root = path.join(base, 'cambio');
    mkdirSync(root);
    const a = put(root, 'ana.xlsx', original);
    put(root, 'marta.xlsx', exported);
    const state = createLoaderState();
    expect(ids(await loadPortfolio(root, { state }))).toEqual(['P-201', 'P-202', 'P-301']);

    writeFileSync(a, originalLuis);
    utimesSync(a, new Date('2027-05-01T10:00:00Z'), new Date('2027-05-01T10:00:00Z'));
    const r = await loadPortfolio(root, { state });
    expect(ids(r)).toEqual(['P-203', 'P-301']);
  });

  it('un enlace simbólico se lista una sola vez entre los problemas', async () => {
    const root = path.join(base, 'enlace');
    mkdirSync(root);
    put(root, 'ana.xlsx', original);
    try {
      symlinkSync(path.join(root, 'ana.xlsx'), path.join(root, 'acceso.xlsx'));
    } catch {
      return; // sin permiso para crear enlaces en este equipo
    }
    const r = await loadPortfolio(root, { state: createLoaderState() });
    expect(r.problems.filter((p) => p.file === 'acceso.xlsx')).toHaveLength(1);
    expect(ids(r)).toEqual(['P-201', 'P-202']);
  });

  it('solo lectura (constitución 4c): cargar el portafolio no crea, borra ni modifica nada en la carpeta del equipo', async () => {
    const root = path.join(base, 'solo-lectura');
    mkdirSync(root);
    put(root, 'ana/Herramienta de Proyectos/01_PULSE_Datos_Ana.xlsx', original);
    put(root, 'marta/P-301.xlsx', exported);
    put(root, 'luis/pmo-proyecto/P-001.json', JSON.stringify(COPY));
    put(root, 'pedro/dañado.xlsx', new Uint8Array(0));
    const snapshot = (): string[] =>
      (readdirSync(root, { recursive: true, encoding: 'utf8' }) as string[]).sort().map((rel) => {
        const s = statSync(path.join(root, rel));
        return `${rel}|${s.isDirectory() ? 'dir' : String(s.size)}|${String(s.mtimeMs)}`;
      });
    const before = snapshot();

    const state = createLoaderState();
    const first = await loadPortfolio(root, { state });
    await loadPortfolio(root, { state });

    expect(first.projects.length).toBeGreaterThan(0);
    expect(snapshot()).toEqual(before);
  });

  it('una carpeta inexistente da un resultado vacío', async () => {
    const r = await loadPortfolio(path.join(base, 'no-existe'), { state: createLoaderState() });
    expect(r).toEqual({ projects: [], files: [], problems: [], warnings: [] });
  });
});

// CR-45 (T355; cambios-excel-proyecto-y-copia §4.4): un libro de cronograma en la carpeta del equipo se reconoce y no
// se importa: ni proyecto, ni «no se pudo leer», ni aviso.
describe('loadPortfolio — libro de cronograma en la carpeta (CR-45)', () => {
  const exportedSchedule = () => buildScheduleBook({ meta: { type: 'pmo-cronograma', schemaVersion: '1' } });

  it('CR-45: un libro 25 heredado y uno exportado dan archivos kind «cronograma», sin proyecto, problema ni aviso', async () => {
    const f = fake({
      [`${ROOT}/ana.xlsx`]: original,
      [`${ROOT}/25-heredado.xlsx`]: await buildScheduleBook(),
      [`${ROOT}/25-exportado.xlsx`]: await exportedSchedule(),
    });
    const r = await loadPortfolio(ROOT, deps(f));
    expect(ids(r)).toEqual(['P-201', 'P-202']);
    expect(r.problems).toEqual([]);
    expect(r.warnings).toEqual([]);
    const byFile = Object.fromEntries(r.files.map((x) => [x.file, x]));
    expect(byFile['25-heredado.xlsx']).toMatchObject({ kind: 'cronograma', projectCount: 0, idRange: null });
    expect(byFile['25-exportado.xlsx']).toMatchObject({
      kind: 'cronograma',
      projectCount: 0,
      idRange: null,
      author: 'Autor de prueba',
    });
    expect(byFile['ana.xlsx']).toMatchObject({ kind: 'proyectos', projectCount: 2 });
  });

  it('CR-45: una carpeta con solo un libro de cronograma no es «sin lectura»: el archivo se lista', async () => {
    const f = fake({ [`${ROOT}/25.xlsx`]: await buildScheduleBook() });
    const r = await loadPortfolio(ROOT, deps(f));
    expect(r.projects).toEqual([]);
    expect(r.problems).toEqual([]);
    expect(r.files).toEqual([expect.objectContaining({ file: '25.xlsx', kind: 'cronograma' })]);
  });

  it('CT-24: un libro de transferencia se reconoce (kind «transferencia», 0 proyectos, sin problemas ni avisos) y no pisa la última lectura', async () => {
    const f = fake({ [`${ROOT}/27.xlsx`]: await transferWorkbookBytes() });
    const r = await loadPortfolio(ROOT, deps(f));
    expect(r.projects).toEqual([]);
    expect(r.problems).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.files).toEqual([
      expect.objectContaining({ file: '27.xlsx', kind: 'transferencia', projectCount: 0, idRange: null }),
    ]);
  });

  // Decisión del responsable (2026-12-10): un libro de cronograma no cuenta como lectura válida del Tablero.
  it('un libro de proyectos dañado + uno de cronograma conserva la última lectura buena y lista el dañado', async () => {
    const f = fake({ [`${ROOT}/ana.xlsx`]: original, [`${ROOT}/25.xlsx`]: await buildScheduleBook() });
    const good = await loadPortfolio(ROOT, deps(f));
    expect(ids(good)).toEqual(['P-201', 'P-202']);

    f.set(`${ROOT}/ana.xlsx`, new Uint8Array(0), 9000); // ahora llega dañado
    const r = await loadPortfolio(ROOT, deps(f));
    expect(ids(r)).toEqual(['P-201', 'P-202']);
    expect(r.problems).toEqual([{ file: 'ana.xlsx', reason: 'El archivo está vacío.' }]);
    expect(r.warnings.at(-1)).toContain('última lectura correcta');

    // y la última lectura buena sigue siendo la de antes: otra carga fallida la vuelve a conservar
    const again = await loadPortfolio(ROOT, deps(f));
    expect(ids(again)).toEqual(['P-201', 'P-202']);
  });

  it('cronograma + dañado sin lectura previa: sin proyectos, el dañado listado y sin aviso de «última lectura»', async () => {
    const f = fake({
      [`${ROOT}/ana.xlsx`]: new Uint8Array(0),
      [`${ROOT}/25.xlsx`]: await buildScheduleBook(),
    });
    const r = await loadPortfolio(ROOT, deps(f));
    expect(r.projects).toEqual([]);
    expect(r.problems).toEqual([{ file: 'ana.xlsx', reason: 'El archivo está vacío.' }]);
    expect(r.warnings).toEqual([]);
  });

  it('solo un cronograma sano, sin problemas, tras una lectura buena: el Tablero se vacía sin aviso de «última lectura»', async () => {
    const f = fake({ [`${ROOT}/ana.xlsx`]: original, [`${ROOT}/25.xlsx`]: await buildScheduleBook() });
    expect(ids(await loadPortfolio(ROOT, deps(f)))).toEqual(['P-201', 'P-202']);

    f.remove(`${ROOT}/ana.xlsx`); // el libro de proyectos se retiró a propósito
    const r = await loadPortfolio(ROOT, deps(f));
    expect(r.projects).toEqual([]);
    expect(r.problems).toEqual([]);
    expect(r.warnings).toEqual([]);
  });

  it('CR-45: las copias JSON y los libros de proyectos llevan kind «proyectos»', async () => {
    const f = fake({
      [`${ROOT}/marta.xlsx`]: exported,
      [`${ROOT}/ana/pmo-proyecto/P-001.json`]: new TextEncoder().encode(JSON.stringify(COPY)),
    });
    const r = await loadPortfolio(ROOT, deps(f));
    expect(r.files.map((x) => x.kind)).toEqual(['proyectos', 'proyectos']);
  });

  it('CR-45: un libro con «Proyectos» y «Cronograma» se lee como portafolio', async () => {
    const both = await buildScheduleBook({ extraSheets: ['Proyectos'] });
    const f = fake({ [`${ROOT}/mixto.xlsx`]: both });
    const r = await loadPortfolio(ROOT, deps(f));
    expect(r.files).toEqual([expect.objectContaining({ file: 'mixto.xlsx', kind: 'proyectos' })]);
  });

  it('CR-45 (Q-5): un libro de cronograma con imagen sigue como «no se pudo leer»', async () => {
    const zip = await JSZip.loadAsync(await buildScheduleBook());
    zip.file('xl/media/image1.png', Buffer.from('x'));
    const withImage = await zip.generateAsync({ type: 'nodebuffer' });
    const f = fake({ [`${ROOT}/25-logo.xlsx`]: withImage });
    const r = await loadPortfolio(ROOT, deps(f));
    expect(r.files).toEqual([]);
    expect(r.problems).toEqual([
      expect.objectContaining({
        file: '25-logo.xlsx',
        reason: expect.stringContaining('imágenes') as unknown,
      }),
    ]);
  });
});
