import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  COPY_SCHEMA_VERSION,
  COPY_SCHEMAS,
  publishedCopyV1Schema,
  SECTION_SCHEMAS,
  upgradeV1,
} from './published-copy';
import { validateSection } from './validation';

const FIXTURE = path.resolve(
  __dirname,
  '../../../../fixtures/copia-publicada-v1/ana/pmo-proyecto/P-001.json',
);
// Copia publicada antes de la lista de verificación: sin `techChecklist` ni `techForced`.
const LEGACY = JSON.parse(readFileSync(FIXTURE, 'utf8')) as {
  data: { classification: Record<string, unknown> };
};

const withClassification = (classification: unknown) => ({
  ...LEGACY,
  data: { ...LEGACY.data, classification },
});

describe('copia publicada — lista de verificación de Complejidad tecnológica', () => {
  it('una copia vieja (sin los campos nuevos) se lee con el valor manual en modo forzado y sin lista', () => {
    const parsed = publishedCopyV1Schema.safeParse(LEGACY);
    expect(parsed.success).toBe(true);
    const c = parsed.success ? parsed.data.data.classification : null;
    expect(c?.factors.techComplexity).toBe(4);
    expect(c?.techForced).toBe(true);
    expect(c?.techChecklist).toBeNull();
  });

  it('una copia vieja sin valor manual se lee en automático y sin evaluar', () => {
    const old = LEGACY.data.classification;
    const parsed = publishedCopyV1Schema.safeParse(
      withClassification({
        ...old,
        factors: { ...(old.factors as object), techComplexity: null },
      }),
    );
    const c = parsed.success ? parsed.data.data.classification : null;
    expect(c).toMatchObject({ techForced: false, techChecklist: null });
  });

  it('una copia nueva guarda y devuelve la lista y el modo tal cual', () => {
    const classification = {
      ...LEGACY.data.classification,
      techChecklist: [true, false, true, false, false, true],
      techForced: false,
    };
    const parsed = publishedCopyV1Schema.safeParse(withClassification(classification));
    expect(parsed.success && parsed.data.data.classification).toEqual(classification);
  });

  it('una copia con la lista de otra longitud no se acepta', () => {
    const bad = {
      ...LEGACY.data.classification,
      techChecklist: [true, false],
      techForced: false,
    };
    expect(publishedCopyV1Schema.safeParse(withClassification(bad)).success).toBe(false);
  });
});

describe('validación de la sección Clasificación — lista de verificación', () => {
  const ok = {
    ...LEGACY.data.classification,
    techChecklist: [false, false, false, false, false, false],
    techForced: false,
  };

  it('acepta una lista de seis casillas, vacía o sin evaluar', () => {
    expect(validateSection('classification', ok).ok).toBe(true);
    expect(validateSection('classification', { ...ok, techChecklist: null }).ok).toBe(true);
  });

  it.each([
    ['cinco casillas', [true, true, true, true, true]],
    ['siete casillas', [true, true, true, true, true, true, true]],
    ['lista vacía', []],
    ['un valor que no es sí/no', [1, 0, 1, 0, 1, 0]],
    ['un texto', '010110'],
  ])('rechaza %s con un mensaje en español, sin texto técnico', (_name, techChecklist) => {
    const result = validateSection('classification', { ...ok, techChecklist });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues).toHaveLength(1);
      expect(result.issues[0]?.field).toBe('classification.techChecklist');
      expect(result.issues[0]?.message).toBe(
        'Clasificación: la lista de verificación de Complejidad tecnológica debe tener las seis casillas, cada una en sí o no.',
      );
    }
  });

  it('rechaza un modo forzado que no es sí/no, y exige los dos campos nuevos', () => {
    expect(validateSection('classification', { ...ok, techForced: 'sí' }).ok).toBe(false);
    const withoutForced = { ...ok, techForced: undefined };
    expect(validateSection('classification', withoutForced).ok).toBe(false);
    expect(SECTION_SCHEMAS.classification.safeParse(ok).success).toBe(true);
  });
});

// T305/T325 (pmo-cronograma): una sola tabla de versiones de la copia para todos los lectores: {1, 2}.
const FIXTURE_V2 = path.resolve(
  __dirname,
  '../../../../fixtures/copia-publicada-v2/ana/pmo-proyecto/P-001.json',
);
const v2 = () =>
  JSON.parse(readFileSync(FIXTURE_V2, 'utf8')) as {
    meta: Record<string, unknown>;
    computed: Record<string, unknown>;
    data: { schedule: { tasks: Record<string, unknown>[]; keyDates: Record<string, unknown>[] } };
  };

describe('COPY_SCHEMAS', () => {
  it('la app escribe la v2, lee la v1 y la v2, y ninguna versión posterior', () => {
    expect(COPY_SCHEMA_VERSION).toBe(2);
    expect(Object.keys(COPY_SCHEMAS).sort()).toEqual(['1', '2']);
    expect(COPY_SCHEMAS[COPY_SCHEMA_VERSION]).toBeDefined();
  });

  it('CR-47: una copia v1 se lee con el cronograma vacío y sus hitos y su % como referencia', () => {
    const parsed = COPY_SCHEMAS[1]?.safeParse(JSON.parse(readFileSync(FIXTURE, 'utf8')));
    if (parsed?.success !== true) throw new Error('la copia v1 de ejemplo debe leerse');
    expect(parsed.data.meta.schemaVersion).toBe(1);
    expect(parsed.data.data.schedule).toEqual({ cutoffDate: null, baseline: null, tasks: [], keyDates: [] });
    expect(parsed.data.computed).toMatchObject({
      scheduleProgressPct: 30,
      progressSource: 'referencia',
      milestonesSource: 'referencia',
    });
  });

  it('CR-47: la copia v2 de ejemplo se lee tal cual, con su cronograma', () => {
    const parsed = COPY_SCHEMAS[2]?.safeParse(v2());
    if (parsed?.success !== true) throw new Error(JSON.stringify(parsed?.error?.issues));
    expect(parsed.data.meta.schemaVersion).toBe(2);
    expect(parsed.data.data.schedule.tasks.map((t) => t.id)).toEqual(['T-01', 'T-02', 'H-01']);
    expect(parsed.data.computed.progressSource).toBe('cronograma');
  });

  it('el esquema v2 es estricto: sin cronograma, con un campo de más o con una versión equivocada no pasa', () => {
    const noSchedule = v2() as { data: Record<string, unknown> };
    delete noSchedule.data.schedule;
    expect(COPY_SCHEMAS[2]?.safeParse(noSchedule).success).toBe(false);
    const extra = v2();
    extra.data.schedule.tasks[0] = { ...extra.data.schedule.tasks[0], inventado: 1 };
    expect(COPY_SCHEMAS[2]?.safeParse(extra).success).toBe(false);
    const wrong = v2();
    wrong.meta.schemaVersion = 1;
    expect(COPY_SCHEMAS[2]?.safeParse(wrong).success).toBe(false);
  });

  it('el límite de tareas (250), de fechas clave (12) y los IDs repetidos se rechazan con un texto en español', () => {
    const base = v2();
    const task = (i: number) => ({ ...(base.data.schedule.tasks[0] as object), id: `T-${String(i)}` });
    const many = v2();
    many.data.schedule.tasks = Array.from({ length: 251 }, (_, i) => task(i));
    const tooMany = COPY_SCHEMAS[2]?.safeParse(many);
    expect(tooMany?.success).toBe(false);
    expect(JSON.stringify(tooMany?.error?.issues)).toContain('250');

    const exact = v2();
    exact.data.schedule.tasks = Array.from({ length: 250 }, (_, i) => task(i));
    expect(COPY_SCHEMAS[2]?.safeParse(exact).success).toBe(true);

    const dup = v2();
    dup.data.schedule.tasks = [task(1), { ...task(2), id: ' t-1 ' }];
    const repeated = COPY_SCHEMAS[2]?.safeParse(dup);
    expect(repeated?.success).toBe(false);
    expect(JSON.stringify(repeated?.error?.issues)).toContain('repet');

    const keys = v2();
    const key = keys.data.schedule.keyDates[0] as object;
    keys.data.schedule.keyDates = Array.from({ length: 13 }, () => ({ ...key }));
    expect(COPY_SCHEMAS[2]?.safeParse(keys).success).toBe(false);

    const twelve = v2();
    twelve.data.schedule.keyDates = Array.from({ length: 12 }, (_, i) => ({
      ...key,
      name: `Fecha ${String(i)}`,
    })) as never;
    expect(COPY_SCHEMAS[2]?.safeParse(twelve).success).toBe(true);

    const extraKey = v2();
    extraKey.data.schedule.keyDates[0] = { ...key, inventado: 1 } as never;
    expect(COPY_SCHEMAS[2]?.safeParse(extraKey).success).toBe(false);
  });

  it('CR-47: una copia v2 con valores imposibles se rechaza con el mensaje en español de la validación', () => {
    const bad = (mutate: (t: Record<string, unknown>) => void) => {
      const copy = v2();
      const t = { ...(copy.data.schedule.tasks[0] as Record<string, unknown>) };
      mutate(t);
      copy.data.schedule.tasks[0] = t as never;
      return COPY_SCHEMAS[2]?.safeParse(copy);
    };
    for (const mutate of [
      (t: Record<string, unknown>) => (t.progressPct = 101),
      (t: Record<string, unknown>) => (t.durationDays = 2.5),
      (t: Record<string, unknown>) => (t.durationDays = -1),
      (t: Record<string, unknown>) => (t.durationDays = 36501),
      (t: Record<string, unknown>) => (t.plannedStart = '2027-02-30'),
    ]) {
      const result = bad(mutate);
      expect(result?.success).toBe(false);
      expect(JSON.stringify(result?.error?.issues)).toMatch(/[áéíóúñ]|debe|entre|fecha|días|%/i);
    }
  });

  it('upgradeV1: sin % de referencia el origen del avance es null; con %, «referencia»', () => {
    const v1 = JSON.parse(readFileSync(FIXTURE, 'utf8')) as {
      data: { general: { scheduleProgressPct: number | null } };
    };
    expect(upgradeV1(publishedCopyV1Schema.parse(v1)).computed.progressSource).toBe('referencia');
    v1.data.general.scheduleProgressPct = null;
    expect(upgradeV1(publishedCopyV1Schema.parse(v1)).computed.progressSource).toBeNull();
  });
});
