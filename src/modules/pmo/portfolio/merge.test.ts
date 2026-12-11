import { describe, expect, it } from 'vitest';
import { mergeProjects } from './merge';
import type { PortfolioProject, SourceFormat } from './model';

// Fusión de repetidos (T106; formato §9, casos 34 a 38 de §12; AC4 y AC12).

interface Opts {
  author?: string | null;
  format?: SourceFormat;
  updatedAt?: string;
  label?: string;
  file?: string;
  warnings?: string[];
}

/** Proyecto mínimo: la fusión solo mira `sourceId`, `key`, `warnings` y `source`. */
const proj = (sourceId: string, o: Opts = {}): PortfolioProject => {
  const file = o.file ?? `${o.label ?? 'archivo'}.${o.format === 'json' ? 'json' : 'xlsx'}`;
  return {
    sourceId,
    key: sourceId,
    warnings: o.warnings ?? [],
    source: {
      file,
      label: o.label ?? file,
      author: o.author === undefined ? null : o.author,
      updatedAt: o.updatedAt ?? '2027-01-01T00:00:00.000Z',
      format: o.format ?? 'xlsx',
    },
  } as unknown as PortfolioProject;
};

const keys = (r: { projects: PortfolioProject[] }): string[] => r.projects.map((p) => p.key);

describe('mergeProjects', () => {
  it('sin repetidos devuelve lo mismo, sin avisos (identidad)', () => {
    const input = [
      proj('P-001', { author: 'ana' }),
      proj('P-002', { author: 'ana' }),
      proj('P-003', { author: 'luis' }),
    ];
    const r = mergeProjects(input);
    expect(r.projects).toEqual(input);
    expect(r.warnings).toEqual([]);
  });

  it('entrada vacía', () => {
    expect(mergeProjects([])).toEqual({ projects: [], warnings: [] });
  });

  it('caso 34: autor distinto, mismo ID: sufijos ·A y ·B y aviso visible con las etiquetas', () => {
    const a = proj('P-001', { author: 'ana', label: 'Ana' });
    const b = proj('P-001', { author: 'luis', label: 'Luis' });
    const r = mergeProjects([a, b]);
    expect(keys(r)).toEqual(['P-001·A', 'P-001·B']);
    expect(r.projects.map((p) => p.sourceId)).toEqual(['P-001', 'P-001']);
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0]).toBe(
      'El ID P-001 está en «Ana» y en «Luis». Aparecen como P-001·A y P-001·B para no mezclarlos; corrígelo en el archivo.',
    );
    expect(r.projects[0]?.warnings).toContain(r.warnings[0]);
    expect(r.projects[1]?.warnings).toContain(r.warnings[0]);
  });

  it('caso 35: autor desconocido en ambos: tratado como distinto, con sufijo y aviso', () => {
    const r = mergeProjects([
      proj('P-001', { author: null, label: 'Uno' }),
      proj('P-001', { author: null, label: 'Dos' }),
    ]);
    expect(keys(r)).toEqual(['P-001·A', 'P-001·B']);
    expect(r.warnings).toHaveLength(1);
  });

  it('un autor desconocido y uno conocido también son distintos', () => {
    const r = mergeProjects([proj('P-001', { author: null }), proj('P-001', { author: 'ana' })]);
    expect(keys(r)).toEqual(['P-001·A', 'P-001·B']);
  });

  it('caso 36: mismo autor en JSON y libro: una vez, la más reciente, sin aviso', () => {
    const json = proj('P-001', { author: 'ana', format: 'json', updatedAt: '2027-02-01T00:00:00.000Z' });
    const xlsx = proj('P-001', { author: 'ana', format: 'xlsx', updatedAt: '2027-03-01T00:00:00.000Z' });
    const r = mergeProjects([json, xlsx]);
    expect(r.projects).toEqual([xlsx]);
    expect(r.warnings).toEqual([]);
    const r2 = mergeProjects([xlsx, json]);
    expect(r2.projects).toEqual([xlsx]);
    const r3 = mergeProjects([
      proj('P-001', { author: 'ana', format: 'xlsx', updatedAt: '2027-01-01T00:00:00.000Z' }),
      proj('P-001', { author: 'ana', format: 'json', updatedAt: '2027-02-01T00:00:00.000Z' }),
    ]);
    expect(r3.projects.map((p) => p.source.format)).toEqual(['json']);
    expect(keys(r3)).toEqual(['P-001']);
  });

  it('caso 36: en empate de fecha gana la copia JSON, en cualquier orden y sin aviso', () => {
    const at = '2027-02-01T00:00:00.000Z';
    const json = proj('P-001', { author: 'ana', format: 'json', updatedAt: at });
    const xlsx = proj('P-001', { author: 'ana', format: 'xlsx', updatedAt: at });
    for (const input of [
      [json, xlsx],
      [xlsx, json],
    ]) {
      const r = mergeProjects(input);
      expect(r.projects).toEqual([json]);
      expect(r.warnings).toEqual([]);
    }
  });

  it('compara las fechas como instantes, no como texto', () => {
    const old = proj('P-001', { author: 'ana', format: 'json', updatedAt: '2027-01-01T05:00:00.000+05:00' });
    const recent = proj('P-001', { author: 'ana', format: 'xlsx', updatedAt: '2027-01-01T01:00:00.000Z' });
    // 05:00+05:00 son las 00:00Z: la de las 01:00Z es más reciente aunque como texto «05» sea mayor que «01».
    expect(mergeProjects([old, recent]).projects).toEqual([recent]);
  });

  it('una fecha ilegible pierde frente a una válida', () => {
    const malo = proj('P-001', { author: 'ana', format: 'json', updatedAt: 'no es fecha' });
    const bueno = proj('P-001', { author: 'ana', format: 'xlsx', updatedAt: '2027-01-01T00:00:00.000Z' });
    expect(mergeProjects([malo, bueno]).projects).toEqual([bueno]);
  });

  it('un autor que solo tiene signos se trata como desconocido', () => {
    const r = mergeProjects([proj('P-001', { author: '..' }), proj('P-001', { author: '--' })]);
    expect(keys(r)).toEqual(['P-001·A', 'P-001·B']);
  });

  it('mismo autor y mismo formato: una vez, la más reciente, con aviso de copia duplicada', () => {
    const viejo = proj('P-001', {
      author: 'ana',
      updatedAt: '2027-01-01T00:00:00.000Z',
      label: 'Ana',
      file: 'a/viejo.xlsx',
    });
    const nuevo = proj('P-001', {
      author: 'ana',
      updatedAt: '2027-05-01T00:00:00.000Z',
      label: 'Ana',
      file: 'b/nuevo.xlsx',
    });
    const r = mergeProjects([nuevo, viejo]);
    expect(r.projects).toHaveLength(1);
    expect(r.projects[0]?.source.file).toBe('b/nuevo.xlsx');
    expect(keys(r)).toEqual(['P-001']);
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0]).toContain('P-001');
    expect(r.warnings[0]).toContain('copia');
    expect(r.projects[0]?.warnings).toContain(r.warnings[0]);
  });

  it('caso 38: el autor se compara por clave tolerante (letra a letra sin signos ni mayúsculas)', () => {
    const humano = proj('P-001', {
      author: 'Nombre Apellido',
      format: 'xlsx',
      updatedAt: '2027-01-01T00:00:00.000Z',
    });
    const usuario = proj('P-001', {
      author: 'nombre.apellido',
      format: 'json',
      updatedAt: '2027-02-01T00:00:00.000Z',
    });
    const r = mergeProjects([humano, usuario]);
    expect(r.projects).toEqual([usuario]);
    expect(r.warnings).toEqual([]);

    const inicial = proj('P-001', { author: 'n.apellido', format: 'json' });
    const r2 = mergeProjects([humano, inicial]);
    expect(keys(r2)).toEqual(['P-001·A', 'P-001·B']);
    expect(r2.warnings).toHaveLength(1);
  });

  it('caso 37: tres archivos, dos del mismo autor: X una vez; X e Y con sufijo y aviso', () => {
    const xJson = proj('P-001', {
      author: 'x',
      format: 'json',
      updatedAt: '2027-01-01T00:00:00.000Z',
      label: 'X',
    });
    const xXlsx = proj('P-001', {
      author: 'x',
      format: 'xlsx',
      updatedAt: '2027-04-01T00:00:00.000Z',
      label: 'X',
    });
    const y = proj('P-001', { author: 'y', format: 'xlsx', label: 'Y' });
    const r = mergeProjects([xJson, xXlsx, y]);
    expect(keys(r)).toEqual(['P-001·A', 'P-001·B']);
    expect(r.projects[0]).toMatchObject({ source: { author: 'x', format: 'xlsx' } });
    expect(r.projects[1]).toMatchObject({ source: { author: 'y' } });
    expect(r.warnings).toHaveLength(1);
  });

  it('tres archivos con el mismo ID y autores distintos: A, B y C en orden de archivo', () => {
    const r = mergeProjects([
      proj('P-001', { author: 'a', label: 'Uno' }),
      proj('P-001', { author: 'b', label: 'Dos' }),
      proj('P-001', { author: 'c', label: 'Tres' }),
    ]);
    expect(keys(r)).toEqual(['P-001·A', 'P-001·B', 'P-001·C']);
    expect(r.projects.map((p) => p.source.label)).toEqual(['Uno', 'Dos', 'Tres']);
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0]).toContain('«Uno»');
    expect(r.warnings[0]).toContain('«Tres»');
    expect(r.warnings[0]).toContain('P-001·C');
  });

  it('pasadas 26 letras sigue con ·AA, ·AB', () => {
    const many = Array.from({ length: 28 }, (_, i) => proj('P-001', { author: `autor${String(i)}` }));
    const r = mergeProjects(many);
    expect(keys(r).slice(24)).toEqual(['P-001·Y', 'P-001·Z', 'P-001·AA', 'P-001·AB']);
  });

  it('orden estable: los no repetidos conservan su sitio y los repetidos el de su lectura', () => {
    const r = mergeProjects([
      proj('P-002', { author: 'ana' }),
      proj('P-001', { author: 'ana', label: 'Ana' }),
      proj('P-003', { author: 'ana' }),
      proj('P-001', { author: 'luis', label: 'Luis' }),
    ]);
    expect(keys(r)).toEqual(['P-002', 'P-001·A', 'P-003', 'P-001·B']);
    const again = mergeProjects([
      proj('P-002', { author: 'ana' }),
      proj('P-001', { author: 'ana', label: 'Ana' }),
      proj('P-003', { author: 'ana' }),
      proj('P-001', { author: 'luis', label: 'Luis' }),
    ]);
    expect(again).toEqual(r);
  });

  it('el ID se compara exacto: P-001 y p-001 no son el mismo', () => {
    const r = mergeProjects([proj('P-001', { author: 'a' }), proj('p-001', { author: 'b' })]);
    expect(keys(r)).toEqual(['P-001', 'p-001']);
    expect(r.warnings).toEqual([]);
  });

  it('conserva los avisos que ya traía el proyecto y suma el de la fusión', () => {
    const r = mergeProjects([
      proj('P-001', { author: 'a', warnings: ['previo'] }),
      proj('P-001', { author: 'b' }),
    ]);
    expect(r.projects[0]?.warnings).toEqual(['previo', r.warnings[0]]);
  });

  it('no muta la entrada', () => {
    const input = [
      proj('P-001', { author: 'a', warnings: ['previo'] }),
      proj('P-001', { author: 'b' }),
      proj('P-002', { author: 'a', format: 'json' }),
      proj('P-002', { author: 'a', format: 'xlsx' }),
    ];
    const snapshot = structuredClone(input);
    const frozen = input.map((p) => Object.freeze(p));
    mergeProjects(frozen);
    expect(input).toEqual(snapshot);
  });
});
