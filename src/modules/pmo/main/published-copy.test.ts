import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  COPY_MODULE,
  COPY_SCHEMAS,
  type PublishedCopyV2,
  publishedCopyV1Schema,
  readCopy,
  SECTION_SCHEMAS,
  upgradeV1,
  versionFor,
} from './published-copy';
import { baseProject, BROKEN, copyJsonOf, sampleTransfer, withoutScheduleFields } from './test-copy-v3';
import { ANNEX_A_PARAMS } from '../domain/types';
import type { Project } from '../model';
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
        'Clasificación: la lista de verificación de complejidad tecnológica debe tener las seis casillas, cada una en sí o no.',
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

// ── Copia publicada v3: la transferencia y cierre (plan pmo-transferencia-cierre T420, CT-18, CT-25) ──────────────
const V2_FIXTURE = path.resolve(
  __dirname,
  '../../../../fixtures/copia-publicada-v2/ana/pmo-proyecto/P-001.json',
);
const V3_DIR = path.resolve(__dirname, '../../../../fixtures/copia-publicada-v3/ana/pmo-proyecto');
const v3File = (id: string): unknown => JSON.parse(readFileSync(path.join(V3_DIR, `${id}.json`), 'utf8'));

/** El cuerpo de `buildPublishedCopy` antes de la v3 (v2 sin transferencia): referencia congelada para CT-18. */
function legacyBuild(project: Project, computed: PublishedCopyV2['computed']): PublishedCopyV2 {
  return {
    meta: {
      module: COPY_MODULE,
      schemaVersion: 2,
      projectId: project.id,
      author: baseProject().meta.author,
      publishedAt: baseProject().meta.publishedAt,
      appVersion: '0.1.0',
    },
    paramsUsed: {
      weights: { ...ANNEX_A_PARAMS.weights },
      budgetRanges: [...ANNEX_A_PARAMS.budgetRanges],
      durationRanges: [...ANNEX_A_PARAMS.durationRanges],
    },
    computed,
    data: {
      general: withoutScheduleFields(project.general) as PublishedCopyV2['data']['general'],
      classification: project.classification,
      controlPoints: project.controlPoints,
      milestones: project.milestones,
      raid: project.raid,
      // Las fechas vacías no viajan (2.4): la copia sin ellas queda como antes.
      tests: project.tests.map((t) => {
        const { scheduledDate, executedDate, ...rest } = t;
        expect([scheduledDate, executedDate]).toEqual([null, null]);
        return rest;
      }) as PublishedCopyV2['data']['tests'],
      benefits: project.benefits,
      schedule: project.schedule,
    },
  };
}

describe('copia publicada v3 — la tabla única de versiones', () => {
  it('la app lee de la v1 a la v6, y ninguna posterior', () => {
    expect(Object.keys(COPY_SCHEMAS).sort()).toEqual(['1', '2', '3', '4', '5', '6']);
  });

  it('`versionFor`: 3 solo si el proyecto tiene transferencia; si no, la v2 de siempre', () => {
    const { project } = baseProject();
    expect(versionFor(project)).toBe(2);
    expect(versionFor({ ...project, transfer: sampleTransfer() })).toBe(3);
  });

  it('CT-18: un proyecto sin transferencia publica la v2 **byte a byte igual** que antes', () => {
    const { project } = baseProject();
    const built = copyJsonOf(project, '2027-03-01');
    // Lo que escribía `buildPublishedCopy` antes de la v3 (copia congelada de su cuerpo).
    const legacy = legacyBuild(project, built.computed as PublishedCopyV2['computed']);
    expect(JSON.stringify(built)).toBe(JSON.stringify(legacy));
    expect((built.meta as { schemaVersion: number }).schemaVersion).toBe(2);
    expect('transfer' in (built.data as object)).toBe(false);
    expect('transfer' in (built.computed as object)).toBe(false);
  });

  it('CT-18: y tiene las mismas claves y en el mismo orden que el ejemplo de fixtures/copia-publicada-v2', () => {
    const { project } = baseProject();
    const built = copyJsonOf(project, '2027-03-01');
    const stored = JSON.parse(readFileSync(V2_FIXTURE, 'utf8')) as Record<string, Record<string, unknown>>;
    expect(Object.keys(built)).toEqual(Object.keys(stored));
    for (const part of ['meta', 'paramsUsed', 'computed'])
      expect(Object.keys(built[part] as object)).toEqual(Object.keys(stored[part] ?? {}));
    // `data`: las mismas secciones (el ejemplo es anterior a la lista de verificación y no trae sus dos campos).
    expect(Object.keys(built.data as object)).toEqual(Object.keys(stored.data ?? {}));
  });

  it('con transferencia publica la v3: `data.transfer` es el documento y `computed.transfer` el resumen informativo', () => {
    const { project } = baseProject();
    const built = copyJsonOf({ ...project, transfer: sampleTransfer() }) as {
      meta: { schemaVersion: number };
      data: { transfer: unknown };
      computed: { transfer: Record<string, unknown> };
    };
    expect(built.meta.schemaVersion).toBe(3);
    expect(built.data.transfer).toEqual(sampleTransfer());
    expect(Object.keys(built.computed.transfer).sort()).toEqual(
      [
        'contractsDueSoon',
        'contractsExpired',
        'criticalPending',
        'openHigh',
        'packagePct',
        'started',
        'verdictFinal',
        'verdictTransfer',
      ].sort(),
    );
  });
});

describe('copia publicada v3 — leer en dos pasos (`readCopy`)', () => {
  it('el ejemplo con transferencia se lee, con la transferencia igual y sin motivo', () => {
    const read = readCopy(v3File('P-001'));
    if (!read.ok) throw new Error(read.reason);
    expect(read.transferIssue).toBeNull();
    expect(read.copy.transfer).toEqual(sampleTransfer());
    expect(read.copy.meta.schemaVersion).toBe(3);
    // La transferencia no se queda también dentro de `data`: `data` son las secciones de siempre.
    expect('transfer' in read.copy.data).toBe(false);
  });

  it.each(BROKEN.map(([id, label]) => [id, label] as const))(
    'CT-25: el ejemplo ilegible «%s» (%s) se lee: el proyecto está, sin transferencia y con el motivo en español',
    (id) => {
      const read = readCopy(v3File(id));
      if (!read.ok) throw new Error(read.reason);
      expect(read.copy.transfer).toBeNull();
      expect(read.transferIssue).toMatch(/transferencia/i);
      expect(read.transferIssue).not.toMatch(/zod|Expected|Invalid|undefined|\bnull\b/i);
      expect(read.copy.data.general.name).toBe(baseProject().project.general.name);
      expect(read.copy.data.schedule.tasks.length).toBeGreaterThan(0);
    },
  );

  it('el texto largo se explica con la regla de T409, no con un error de forma', () => {
    const read = readCopy(v3File('P-006'));
    if (!read.ok) throw new Error(read.reason);
    expect(read.transferIssue).toContain('demasiado largo');
  });

  it('una v3 con `transfer: null` se lee sin transferencia y sin motivo', () => {
    const read = readCopy(v3File('P-007'));
    if (!read.ok) throw new Error(read.reason);
    expect(read.copy.transfer).toBeNull();
    expect(read.transferIssue).toBeNull();
  });

  it('una v3 con un campo inválido FUERA de la transferencia sigue siendo ilegible entera', () => {
    const bad = v3File('P-001') as { data: { general: { startDate: unknown } } };
    bad.data.general.startDate = 'ayer';
    expect(readCopy(bad).ok).toBe(false);
    const extra = v3File('P-001') as { data: Record<string, unknown> };
    extra.data.inventado = 1;
    expect(readCopy(extra).ok).toBe(false);
    const meta = v3File('P-001') as { meta: { projectId: string } };
    meta.meta.projectId = 'proyecto uno';
    expect(readCopy(meta).ok).toBe(false);
  });

  it('una v3 sin la clave `transfer` en `data` es ilegible entera (no se confunde con «sin transferencia»)', () => {
    const bad = v3File('P-001') as { data: Record<string, unknown> };
    delete bad.data.transfer;
    expect(readCopy(bad).ok).toBe(false);
  });

  it('una v3 con `transfer` que no es objeto ni null (texto, lista) es ilegible entera', () => {
    for (const weird of ['texto', 7, [], true]) {
      const bad = v3File('P-001') as { data: Record<string, unknown> };
      bad.data.transfer = weird;
      expect(readCopy(bad).ok).toBe(false);
    }
  });

  it('una v2 y una v1 siguen leyéndose, sin transferencia y sin motivo', () => {
    for (const file of [V2_FIXTURE, FIXTURE]) {
      const read = readCopy(JSON.parse(readFileSync(file, 'utf8')));
      if (!read.ok) throw new Error(read.reason);
      expect(read.copy.transfer).toBeNull();
      expect(read.transferIssue).toBeNull();
    }
  });

  it('una versión desconocida o un texto que no es una copia no se lee, con motivo en español', () => {
    const future = v3File('P-001') as { meta: { schemaVersion: number } };
    future.meta.schemaVersion = 4;
    const read = readCopy(future);
    expect(read.ok).toBe(false);
    if (!read.ok) expect(read.reason).toMatch(/versión/i);
    expect(readCopy('hola').ok).toBe(false);
    expect(readCopy(null).ok).toBe(false);
  });

  it('el contador de la transferencia que no cubre sus IDs la vuelve ilegible (un alta reutilizaría un ID)', () => {
    const bad = v3File('P-001') as { data: { transfer: { counters: { point: number } } } };
    bad.data.transfer.counters.point = 3;
    const read = readCopy(bad);
    if (!read.ok) throw new Error(read.reason);
    expect(read.copy.transfer).toBeNull();
    expect(read.transferIssue).toMatch(/contador/i);
  });
});

describe('copia publicada — modo de cronograma y fechas reales (S7 de la 1.2)', () => {
  const SIN = { scheduleMode: 'sin', actualStartDate: '2027-01-10', actualEndDate: '2027-06-30' } as const;

  it('las copias anteriores (sin los campos) se leen con el defecto: «con» y sin fechas reales', () => {
    for (const version of [1, 2, 3] as const) {
      const file = path.resolve(
        __dirname,
        `../../../../fixtures/copia-publicada-v${String(version)}/ana/pmo-proyecto/P-001.json`,
      );
      const read = readCopy(JSON.parse(readFileSync(file, 'utf8')));
      expect(read.ok).toBe(true);
      if (read.ok)
        expect(read.copy.data.general).toMatchObject({
          scheduleMode: 'con',
          actualStartDate: null,
          actualEndDate: null,
        });
    }
  });

  it('un proyecto «con» y sin fechas reales publica sin las claves nuevas (queda como antes)', () => {
    const { project } = baseProject();
    const built = copyJsonOf(project);
    const general = (built.data as { general: Record<string, unknown> }).general;
    expect('scheduleMode' in general).toBe(false);
    expect('actualStartDate' in general).toBe(false);
    expect('actualEndDate' in general).toBe(false);
  });

  it('un proyecto «sin» cronograma escribe el modo y las fechas, y se lee igual (ida y vuelta)', () => {
    const { project } = baseProject();
    const sin: Project = { ...project, general: { ...project.general, ...SIN } };
    const built = copyJsonOf(sin);
    expect((built.data as { general: object }).general).toMatchObject(SIN);
    const read = readCopy(built);
    expect(read.ok && read.copy.data.general).toEqual(sin.general);
  });

  it('la forma sigue siendo estricta: un modo desconocido o una fecha mal escrita no se aceptan', () => {
    const { project } = baseProject();
    const built = copyJsonOf(project) as { data: { general: Record<string, unknown> } };
    expect(
      readCopy({ ...built, data: { ...built.data, general: { ...built.data.general, scheduleMode: 'x' } } })
        .ok,
    ).toBe(false);
    expect(
      readCopy({
        ...built,
        data: { ...built.data, general: { ...built.data.general, actualStartDate: '10/01/2027' } },
      }).ok,
    ).toBe(false);
  });

  it('validación: acepta los campos nuevos y rechaza un fin real anterior al inicio real', () => {
    const { project } = baseProject();
    expect(validateSection('general', { ...project.general, ...SIN }).ok).toBe(true);
    const bad = validateSection('general', { ...project.general, ...SIN, actualEndDate: '2027-01-01' });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.issues.map((i) => i.field)).toEqual(['general.actualEndDate']);
    const badMode = validateSection('general', { ...project.general, scheduleMode: 'otro' });
    expect(badMode.ok).toBe(false);
  });
});

describe('CR-07 y CR-08: fechas de las pruebas en la copia publicada (v5)', () => {
  it('con una prueba fechada publica la v5 y al leerla las fechas vuelven', () => {
    const { project } = baseProject();
    const tests = project.tests.map((t, i) =>
      i === 0 ? { ...t, scheduledDate: '2027-04-01', executedDate: '2027-04-03' } : t,
    );
    const built = copyJsonOf({ ...project, tests }, '2027-03-01');
    expect((built.meta as { schemaVersion: number }).schemaVersion).toBe(5);
    const read = readCopy(built);
    if (!read.ok) throw new Error(read.reason);
    expect(read.copy.data.tests).toEqual(tests);
    expect(read.copy.plant).toBeNull();
  });

  it('las copias 1 a 4 se leen con las fechas vacías', () => {
    const stored: unknown = JSON.parse(readFileSync(V2_FIXTURE, 'utf8'));
    const read = readCopy(stored);
    if (!read.ok) throw new Error(read.reason);
    expect(read.copy.data.tests.length).toBeGreaterThan(0);
    for (const test of read.copy.data.tests)
      expect([test.scheduledDate, test.executedDate]).toEqual([null, null]);
  });
});

describe('copia publicada v5 — no pierde lo demás del proyecto (CR-07)', () => {
  it('con una prueba fechada lleva también la transferencia y el Levantamiento', () => {
    const { project } = baseProject();
    const plant = { marca: 'levantamiento de ejemplo' } as unknown as NonNullable<Project['plant']>;
    const dated: Project = {
      ...project,
      transfer: sampleTransfer(),
      plant,
      tests: [
        {
          testId: 'T-01',
          name: 'Prueba de ejemplo',
          result: null,
          severity: null,
          comment: null,
          scheduledDate: '2027-04-01',
          executedDate: null,
        },
      ],
    };
    const built = copyJsonOf(dated) as {
      meta: { schemaVersion: number };
      data: { transfer: unknown; plant: unknown };
    };
    expect(built.meta.schemaVersion).toBe(5);
    expect(built.data.transfer).toEqual(sampleTransfer());
    expect(built.data.plant).toEqual(plant);
  });
});
