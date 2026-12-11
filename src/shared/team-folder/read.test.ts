import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { readTeamFolder, type ReadTeamFolderOptions } from './read';

// Esquema de prueba: el lector es genérico; el esquema real de la copia v1 lo da el módulo PMO (T015).
const testSchema = z.object({
  meta: z.object({ module: z.literal('pmo-proyecto'), schemaVersion: z.literal(1), projectId: z.string() }),
  data: z.object({ name: z.string() }),
});
type TestCopy = z.infer<typeof testSchema>;
const options: ReadTeamFolderOptions<TestCopy> = { module: 'pmo-proyecto', schemas: { 1: testSchema } };

function copy(id: string, extra: Record<string, unknown> = {}) {
  return {
    meta: {
      module: 'pmo-proyecto',
      schemaVersion: 1,
      projectId: id,
      author: 'ana',
      publishedAt: '2026-12-04T10:00:00.000Z',
      appVersion: '0.1.0',
    },
    data: { name: `Proyecto ${id}` },
    ...extra,
  };
}

let root: string;
function put(relative: string, content: unknown): string {
  const file = path.join(root, relative);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, typeof content === 'string' ? content : JSON.stringify(content));
  return file;
}

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), 'pulse-team-'));
});
afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe('readTeamFolder', () => {
  it('lee las copias de pmo-proyecto en la carpeta y en subcarpetas (CA-25)', () => {
    put('pmo-proyecto/P-003.json', copy('P-003'));
    put('ana/pmo-proyecto/P-017.json', copy('P-017'));
    put('luis/otra/pmo-proyecto/P-009.json', copy('P-009'));

    const result = readTeamFolder(root, options);

    expect(result.problems).toEqual([]);
    expect(result.copies.map((c) => c.copy.meta.projectId).sort()).toEqual(['P-003', 'P-009', 'P-017']);
    expect(result.copies.find((c) => c.copy.meta.projectId === 'P-017')?.file).toBe(
      path.join(root, 'ana', 'pmo-proyecto', 'P-017.json'),
    );
  });

  it('carpeta vacía: sin copias y sin problemas', () => {
    expect(readTeamFolder(root, options)).toEqual({ copies: [], problems: [] });
  });

  it('ignora archivos fuera de una carpeta pmo-proyecto, temporales y que no son .json', () => {
    put('parametros-equipo.json', { meta: { schemaVersion: 1 } });
    put('ana/notas.json', { hola: 1 });
    put('pmo-proyecto/P-001.json.tmp', '{ a medio escribir');
    put('pmo-proyecto/leeme.txt', 'nada');

    expect(readTeamFolder(root, options)).toEqual({ copies: [], problems: [] });
  });

  it('JSON inválido: problema con motivo en español, y las demás copias se leen igual', () => {
    put('pmo-proyecto/P-001.json', copy('P-001'));
    const bad = put('pmo-proyecto/P-002.json', '{ "meta": ');

    const result = readTeamFolder(root, options);

    expect(result.copies).toHaveLength(1);
    expect(result.problems).toEqual([{ file: bad, reason: 'El archivo no es un JSON válido.' }]);
  });

  it('otro módulo: problema con motivo en español', () => {
    const file = put('pmo-proyecto/P-001.json', {
      ...copy('P-001'),
      meta: { ...copy('P-001').meta, module: 'energy-plants' },
    });

    expect(readTeamFolder(root, options).problems).toEqual([
      { file, reason: 'Es una copia de otro módulo (energy-plants), no de pmo-proyecto.' },
    ]);
  });

  it('sin sección meta o con meta incompleta: problema con motivo en español', () => {
    const noMeta = put('pmo-proyecto/P-001.json', { data: {} });
    const arrayJson = put('pmo-proyecto/P-002.json', [1, 2]);

    const reasons = readTeamFolder(root, options).problems;

    expect(reasons).toContainEqual({
      file: noMeta,
      reason: 'No tiene la sección «meta» con módulo y versión.',
    });
    expect(reasons).toContainEqual({
      file: arrayJson,
      reason: 'No tiene la sección «meta» con módulo y versión.',
    });
  });

  it('versión de esquema desconocida: problema con motivo en español', () => {
    const file = put('pmo-proyecto/P-001.json', {
      ...copy('P-001'),
      meta: { ...copy('P-001').meta, schemaVersion: 2 },
    });
    const text = put('pmo-proyecto/P-002.json', {
      ...copy('P-002'),
      meta: { ...copy('P-002').meta, schemaVersion: 'uno' },
    });

    expect(readTeamFolder(root, options).problems).toEqual([
      {
        file,
        reason: 'Versión de formato desconocida (2). Esta app entiende la versión 1. Actualiza la app.',
      },
      {
        file: text,
        reason: 'Versión de formato desconocida (uno). Esta app entiende la versión 1. Actualiza la app.',
      },
    ]);
  });

  it('no cumple el esquema de su versión: problema que nombra el campo', () => {
    const file = put('pmo-proyecto/P-001.json', copy('P-001', { data: { name: 42 } }));

    expect(readTeamFolder(root, options).problems).toEqual([
      { file, reason: 'Los datos no cumplen el formato de la versión 1: el campo «data.name» no es válido.' },
    ]);
  });

  it('el nombre del archivo no coincide con el ID: problema', () => {
    const file = put('pmo-proyecto/P-002.json', copy('P-003'));

    expect(readTeamFolder(root, options).problems).toEqual([
      { file, reason: 'El nombre del archivo (P-002.json) no coincide con el ID del proyecto (P-003).' },
    ]);
  });

  it('archivo no descargado (OneDrive): problema con motivo en español', () => {
    const file = put('pmo-proyecto/P-001.json', copy('P-001'));
    const cloudOnly = Object.assign(new Error('UNKNOWN: unknown error, read'), { code: 'UNKNOWN' });

    const result = readTeamFolder(root, options, {
      readText: () => {
        throw cloudOnly;
      },
    });

    expect(result.copies).toEqual([]);
    expect(result.problems).toEqual([
      {
        file,
        reason:
          'El archivo no está descargado en este equipo o no se pudo leer. Ábrelo en el Explorador para que OneDrive lo descargue.',
      },
    ]);
  });

  it('sin permiso de lectura: problema con motivo en español', () => {
    const file = put('pmo-proyecto/P-001.json', copy('P-001'));
    const denied = Object.assign(new Error('EACCES'), { code: 'EACCES' });

    const result = readTeamFolder(root, options, {
      readText: () => {
        throw denied;
      },
    });

    expect(result.problems).toEqual([{ file, reason: 'No hay permiso para leer el archivo.' }]);
  });

  it('archivo demasiado grande: problema, sin leerlo entero', () => {
    const file = put('pmo-proyecto/P-001.json', `${'x'.repeat(5 * 1024 * 1024 + 1)}`);

    expect(readTeamFolder(root, options).problems).toEqual([
      { file, reason: 'El archivo es demasiado grande para ser una copia publicada (más de 5 MB).' },
    ]);
  });

  it('carpeta del equipo inexistente: un problema, sin lanzar', () => {
    const missing = path.join(root, 'no-existe');

    expect(readTeamFolder(missing, options)).toEqual({
      copies: [],
      problems: [{ file: missing, reason: 'La carpeta del equipo no está disponible.' }],
    });
  });

  it('el resultado sale ordenado por ruta, para que sea estable', () => {
    put('b/pmo-proyecto/P-002.json', copy('P-002'));
    put('a/pmo-proyecto/P-001.json', copy('P-001'));
    put('a/pmo-proyecto/P-009.json', '{');
    put('b/pmo-proyecto/P-008.json', '{');

    const result = readTeamFolder(root, options);

    expect(result.copies.map((c) => c.file)).toEqual([...result.copies.map((c) => c.file)].sort());
    expect(result.problems.map((p) => p.file)).toEqual([...result.problems.map((p) => p.file)].sort());
  });

  it('un archivo con BOM (Bloc de notas) se lee igual', () => {
    put('pmo-proyecto/P-001.json', String.fromCharCode(0xfeff) + JSON.stringify(copy('P-001')));

    const result = readTeamFolder(root, options);

    expect(result.problems).toEqual([]);
    expect(result.copies).toHaveLength(1);
  });

  it('la carpeta de copias se reconoce sin importar mayúsculas (Windows)', () => {
    put('ana/PMO-Proyecto/P-001.json', copy('P-001'));

    expect(readTeamFolder(root, options).copies).toHaveLength(1);
  });

  it('un enlace o acceso directo no se sigue, pero sale como problema', () => {
    const target = mkdtempSync(path.join(tmpdir(), 'pulse-link-'));
    try {
      mkdirSync(path.join(target, 'pmo-proyecto'));
      writeFileSync(path.join(target, 'pmo-proyecto', 'P-001.json'), JSON.stringify(copy('P-001')));
      const link = path.join(root, 'ana');
      symlinkSync(target, link, 'junction');

      const result = readTeamFolder(root, options);

      expect(result.copies).toEqual([]);
      expect(result.problems).toEqual([
        {
          file: link,
          reason: 'Es un acceso directo o enlace; no se sigue. Copia los archivos a una carpeta real.',
        },
      ]);
    } finally {
      rmSync(target, { recursive: true, force: true });
    }
  });

  it('un esquema que lanza no rompe la lectura: sale como problema', () => {
    put('pmo-proyecto/P-001.json', copy('P-001'));
    const throwing = testSchema.refine(() => {
      throw new Error('fallo del esquema');
    });

    const result = readTeamFolder(root, { module: 'pmo-proyecto', schemas: { 1: throwing } });

    expect(result.problems[0]?.reason).toBe('Los datos no cumplen el formato de la versión 1.');
  });
});
