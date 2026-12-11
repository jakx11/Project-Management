import { mkdirSync, mkdtempSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { scanTeamFolder, type ScanIo } from './scan';

// Pruebas con carpeta temporal REAL (T107). Se limpia desde Node en afterAll.
const base = mkdtempSync(path.join(tmpdir(), 'pulse-scan-'));
let counter = 0;
let root = '';

afterAll(() => {
  rmSync(base, { recursive: true, force: true });
});

beforeEach(() => {
  counter += 1;
  root = path.join(base, `t${String(counter)}`);
  mkdirSync(root);
});

function put(rel: string, content = 'x'): string {
  const full = path.join(root, ...rel.split('/'));
  mkdirSync(path.dirname(full), { recursive: true });
  writeFileSync(full, content);
  return full;
}

async function paths(r = root): Promise<string[]> {
  const { candidates } = await scanTeamFolder(r);
  return candidates.map((c) => path.relative(r, c.path).split(path.sep).join('/'));
}

describe('scanTeamFolder', () => {
  it('devuelve listas vacías para una carpeta inexistente y para una vacía', async () => {
    expect(await scanTeamFolder(path.join(base, 'no-existe'))).toEqual({ candidates: [], problems: [] });
    expect(await scanTeamFolder(root)).toEqual({ candidates: [], problems: [] });
  });

  it('una ruta que es un archivo y no una carpeta tampoco es un error', async () => {
    const file = put('suelto.xlsx');
    expect(await scanTeamFolder(file)).toEqual({ candidates: [], problems: [] });
  });

  it('lista libros .xlsx de la raíz y de subcarpetas hasta 4 niveles; el de 5 no se lee', async () => {
    put('raiz.xlsx');
    put('a/n1.xlsx');
    put('a/b/c/d/n4.xlsx');
    put('a/b/c/d/e/n5.xlsx');
    expect(await paths()).toEqual(['a/b/c/d/n4.xlsx', 'a/n1.xlsx', 'raiz.xlsx']);
  });

  it('un libro a más de 4 carpetas sale en problems con su motivo y ruta relativa; no se lee', async () => {
    put('a/b/c/d/e/n5.xlsx');
    put('a/b/c/d/e/otro.txt');
    put('a/b/c/d/e/~$temp.xlsx');
    put('a/b/c/d/e/ajeno.json', '{}'); // JSON suelto: no es una copia candidata
    put('a/b/c/d/pmo-proyecto/P-1.json', '{}'); // copia candidata un nivel por debajo del límite
    put('a/b/c/d/e/f/profundo.xlsx'); // dos niveles por debajo: no se detecta (límite del recorrido)
    const { candidates, problems } = await scanTeamFolder(root);
    expect(candidates).toEqual([]);
    expect(problems).toEqual([
      {
        file: 'a/b/c/d/e/n5.xlsx',
        reason: 'Está a más de 4 carpetas de profundidad: muévelo más arriba.',
      },
      {
        file: 'a/b/c/d/pmo-proyecto/P-1.json',
        reason: 'Está a más de 4 carpetas de profundidad: muévelo más arriba.',
      },
    ]);
  });

  it('informa tipo, tamaño y fecha de modificación reales', async () => {
    const full = put('ana/libro.xlsx', '12345');
    put('ana/pmo-proyecto/P-001.json', '{}');
    const { candidates } = await scanTeamFolder(root);
    const xlsx = candidates.find((c) => c.kind === 'xlsx');
    const json = candidates.find((c) => c.kind === 'json');
    expect(xlsx).toEqual({ path: full, kind: 'xlsx', mtimeMs: statSync(full).mtimeMs, size: 5 });
    expect(json?.size).toBe(2);
  });

  it('omite temporales ~$ de Excel (también en mayúsculas del sistema) y carpetas . y _', async () => {
    put('~$libro.xlsx');
    put('ana/~$otro.xlsx');
    put('.git/hooks/dentro.xlsx');
    put('_archivo/viejo.xlsx');
    put('ana/_borrador/x.xlsx');
    put('ana/.oculta/pmo-proyecto/P-1.json', '{}');
    put('bueno.xlsx');
    const result = await scanTeamFolder(root);
    expect(await paths()).toEqual(['bueno.xlsx']);
    expect(result.problems).toEqual([]);
  });

  it('.xlsm y .xls nunca son candidatos: salen en problems con su motivo, sin ruta técnica', async () => {
    put('ana/macros.xlsm');
    put('ana/antiguo.XLS');
    put('ana/bueno.xlsx');
    const { candidates, problems } = await scanTeamFolder(root);
    expect(candidates.map((c) => path.basename(c.path))).toEqual(['bueno.xlsx']);
    expect(problems).toEqual([
      {
        file: 'ana/antiguo.XLS',
        reason: 'Este formato (.xls, Excel antiguo) no se admite. Guarda el libro como .xlsx.',
      },
      {
        file: 'ana/macros.xlsm',
        reason: 'Este formato (.xlsm, con macros) no se admite. Guarda el libro como .xlsx.',
      },
    ]);
    for (const p of problems) expect(p.reason).not.toContain(root);
  });

  it('otra extensión solo se lista en problems dentro de «Herramienta de Proyectos»', async () => {
    put('ana/Herramienta de Proyectos/notas.pdf');
    put('ana/Herramienta de Proyectos/sin-extension');
    put('ana/Herramienta de Proyectos/ajeno.json', '{}');
    put('ana/otros/notas.pdf');
    const { candidates, problems } = await scanTeamFolder(root);
    expect(candidates).toEqual([]);
    expect(problems).toEqual([
      {
        file: 'ana/Herramienta de Proyectos/notas.pdf',
        reason: 'Solo se leen libros .xlsx; la extensión «.pdf» no se admite.',
      },
    ]);
  });

  it('solo toma .json de la carpeta pmo-proyecto; un JSON ajeno suelto se ignora', async () => {
    put('ana/pmo-proyecto/P-001.json', '{}');
    put('beto/PMO-Proyecto/P-002.JSON', '{}');
    put('ana/config.json', '{}');
    put('ana/otra/P-003.json', '{}');
    put('ana/pmo-proyecto/lee.txt');
    expect(await paths()).toEqual(['ana/pmo-proyecto/P-001.json', 'beto/PMO-Proyecto/P-002.JSON']);
  });

  it('prioriza «Herramienta de Proyectos» y el resto queda en orden estable', async () => {
    put('zoe/Herramienta de Proyectos/z.xlsx');
    put('ana/libro.xlsx');
    put('ana/Herramienta de Proyectos/b.xlsx');
    put('ana/Herramienta de Proyectos/a.xlsx');
    put('beto/herramienta de proyectos/sub/c.xlsx');
    put('ana/pmo-proyecto/P-001.json', '{}');
    const first = await paths();
    expect(first).toEqual([
      'ana/Herramienta de Proyectos/a.xlsx',
      'ana/Herramienta de Proyectos/b.xlsx',
      'beto/herramienta de proyectos/sub/c.xlsx',
      'zoe/Herramienta de Proyectos/z.xlsx',
      'ana/libro.xlsx',
      'ana/pmo-proyecto/P-001.json',
    ]);
    expect(await paths()).toEqual(first);
  });

  it('no sigue enlaces simbólicos ni de carpeta ni de archivo; los informa sin ruta técnica', async () => {
    const outside = path.join(base, `fuera${String(counter)}`);
    mkdirSync(outside);
    writeFileSync(path.join(outside, 'secreto.xlsx'), 'x');
    const target = put('real.xlsx');
    try {
      symlinkSync(outside, path.join(root, 'enlace'), process.platform === 'win32' ? 'junction' : 'dir');
      symlinkSync(target, path.join(root, 'atajo.xlsx'), 'file');
    } catch (error) {
      // Sin privilegios (Windows sin modo desarrollador) no se puede crear el enlace: se documenta el salto.
      if ((error as NodeJS.ErrnoException).code === 'EPERM') return;
      throw error;
    }
    const { candidates, problems } = await scanTeamFolder(root);
    expect(candidates.map((c) => path.basename(c.path))).toEqual(['real.xlsx']);
    expect(problems.map((p) => p.file).sort()).toEqual(['atajo.xlsx', 'enlace']);
    for (const p of problems) {
      expect(p.reason).toBe(
        'Es un acceso directo o enlace; no se sigue. Copia los archivos a una carpeta real.',
      );
    }
  });

  it('un archivo cuyas estadísticas fallan va a problems con su motivo; el resto sigue', async () => {
    put('ana/permiso.xlsx');
    put('ana/onedrive.xlsx');
    put('ana/bueno.xlsx');
    const io: ScanIo = {
      readdir: async (dir) => (await import('node:fs/promises')).readdir(dir, { withFileTypes: true }),
      stat: async (file) => {
        if (file.endsWith('permiso.xlsx')) throw Object.assign(new Error(`EPERM ${file}`), { code: 'EPERM' });
        if (file.endsWith('onedrive.xlsx')) throw Object.assign(new Error(`EIO ${file}`), { code: 'EIO' });
        return (await import('node:fs/promises')).stat(file);
      },
    };
    const { candidates, problems } = await scanTeamFolder(root, io);
    expect(candidates.map((c) => path.basename(c.path))).toEqual(['bueno.xlsx']);
    expect(problems).toEqual([
      {
        file: 'ana/onedrive.xlsx',
        reason:
          'El archivo no está descargado en este equipo o no se pudo leer. Ábrelo en el Explorador para que OneDrive lo descargue.',
      },
      { file: 'ana/permiso.xlsx', reason: 'No hay permiso para leer el archivo.' },
    ]);
    for (const p of problems) expect(p.reason).not.toContain(root);
  });

  it('una subcarpeta ilegible va a problems y el resto se sigue escaneando', async () => {
    put('ana/dentro.xlsx');
    put('beto/libro.xlsx');
    const fsp = await import('node:fs/promises');
    const io: ScanIo = {
      readdir: async (dir) => {
        if (dir.endsWith('ana')) throw Object.assign(new Error(`EACCES ${dir}`), { code: 'EACCES' });
        return fsp.readdir(dir, { withFileTypes: true });
      },
      stat: (file) => fsp.stat(file),
    };
    const { candidates, problems } = await scanTeamFolder(root, io);
    expect(candidates.map((c) => path.basename(c.path))).toEqual(['libro.xlsx']);
    expect(problems).toEqual([{ file: 'ana', reason: 'No se pudo leer esta carpeta.' }]);
  });

  it('nunca lanza aunque la raíz sea ilegible', async () => {
    const fsp = await import('node:fs/promises');
    const io: ScanIo = {
      readdir: async () => {
        throw new Error('boom');
      },
      stat: (file) => fsp.stat(file),
    };
    const result = await scanTeamFolder(root, io);
    expect(result.candidates).toEqual([]);
    expect(result.problems).toHaveLength(1);
    expect(result.problems[0]?.reason).toBe('No se pudo leer esta carpeta.');
  });

  it('solo lee: no crea ni cambia archivos', async () => {
    put('ana/libro.xlsx');
    const before = statSync(path.join(root, 'ana', 'libro.xlsx')).mtimeMs;
    await scanTeamFolder(root);
    expect(statSync(path.join(root, 'ana', 'libro.xlsx')).mtimeMs).toBe(before);
    expect(await paths()).toEqual(['ana/libro.xlsx']);
  });
});
