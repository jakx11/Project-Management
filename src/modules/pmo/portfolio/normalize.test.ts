import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { benefitProgress } from '../domain/benefits';
import { classify } from '../domain/classify';
import { controlPoints, nextControlPoint } from '../domain/control-points';
import { health } from '../domain/health';
import { ANNEX_A_PARAMS, type TeamParams } from '../domain/types';
import { buildPublishedCopy, publishedCopyV2Schema, type PublishedCopy } from '../main/published-copy';
import type { ClassificationData, Project } from '../model';
import { COPY_SCHEMAS, readCopy, type PublishedCopyV1 } from '../main/published-copy';
import { digest } from '../schedule/vigentes';
import { schedule as scheduleOf, task } from '../schedule/test-fixtures';
import { emptySchedule } from '../schedule/types';
import { digest as transferDigestOf } from '../transfer/digest';
import { fileLabel, fromPublishedCopy, fromWorkbook } from './normalize';
import type { PortfolioProject } from './model';
import { readWorkbook } from './read-workbook';
import { classificationInputOf, teamParamsOf } from './team-params';
import { buildWorkbook, sampleProject, type SyntheticProject } from './test-fixtures';

// Modelo unificado, adaptador desde la copia JSON y equivalencia xlsx ↔ JSON (T105, casos 3 y 29; cierra Q19).

const CUSTOM: TeamParams = {
  weights: { ...ANNEX_A_PARAMS.weights, businessImpact: 20, budget: 10, residualRisk: 5, vendorCount: 5 },
  budgetRanges: [100_000, 200_000, 300_000, 400_000],
  durationRanges: [1, 2, 3, 4],
};
const MODIFIED = '2027-03-05T08:00:00.000Z';

/** Un proyecto completo con los siete PC capturados (el libro exportado escribe siete filas). */
const fullProject = (over: Partial<SyntheticProject> = {}): SyntheticProject => {
  const base = sampleProject('P-001');
  return {
    ...base,
    controlPoints: ([1, 2, 3, 4, 5, 6, 7] as const).map((n) => ({
      n,
      plannedDate: `2027-0${String(n)}-10`,
      actualDate: n < 3 ? `2027-0${String(n)}-11` : null,
      decision: n < 3 ? ('Aprobar' as const) : ('Pendiente' as const),
      approver: `Aprobador ${String(n)}`,
      cyberOtConformity: n === 2 ? ('Conforme' as const) : ('No aplica' as const),
      notes: n === 3 ? 'Una observación' : null,
    })),
    raid: base.raid.map((r) => ({ ...r, affectedAnchor: r.affectedAnchor })),
    ...over,
  };
};

const asProject = (p: SyntheticProject): Project => {
  const { id, params, ...data } = p;
  return {
    id,
    ...data,
    schedule: emptySchedule(),
    transfer: null,
    plant: null,
    publicationStatus: 'Publicado',
    lastPublishedAt: null,
    paramsSnapshot: params ?? ANNEX_A_PARAMS,
    lastLevel: null,
    createdAt: MODIFIED,
    updatedAt: MODIFIED,
  };
};

/** La copia v2 tal como la entregan los lectores: sin transferencia (la v3 es de T439). */
const copyOf = (p: SyntheticProject, author = 'ana.prueba'): PublishedCopy => ({
  ...publishedCopyV2Schema.parse(
    buildPublishedCopy(asProject(p), {
      computed: {
        level: null,
        weightedScore: null,
        health: null,
        nextControlPoint: null,
        scheduleProgressPct: null,
        progressSource: null,
        milestonesSource: 'referencia',
      },
      paramsUsed: p.params ?? ANNEX_A_PARAMS,
      author,
      publishedAt: '2027-03-01T10:00:00.000Z',
      appVersion: '0.1.0',
    }),
  ),
  transfer: null,
  transferIssue: null,
  plant: null,
  plantIssue: null,
});

async function fromBook(layout: 'app' | 'original', p: SyntheticProject): Promise<PortfolioProject> {
  const bytes = await buildWorkbook({ layout, projects: [p], author: 'ana.prueba' });
  const read = await readWorkbook(bytes, 'libro.xlsx');
  if ('unreadable' in read) throw new Error(read.unreadable);
  const [project] = fromWorkbook(read, { file: 'libro.xlsx', modifiedAt: MODIFIED }).projects;
  if (project === undefined) throw new Error('sin proyecto');
  return project;
}

const fromJson = (p: SyntheticProject): PortfolioProject => {
  const [project] = fromPublishedCopy(copyOf(p), 'ana/pmo-proyecto/P-001.json').projects;
  if (project === undefined) throw new Error('sin proyecto');
  return project;
};

/** Todo menos el origen (archivo, autor, fecha, de dónde salieron pesos y rangos) y los avisos de calidad. */
const modelOf = ({
  source: _source,
  warnings: _warnings,
  weightsSource: _weightsSource,
  rangesSource: _rangesSource,
  scheduleDigest: _scheduleDigest,
  ...rest
}: PortfolioProject) => {
  void _source;
  void _warnings;
  void _weightsSource;
  void _rangesSource;
  void _scheduleDigest;
  return rest;
};

/** Nivel, salud y PC con el dominio, tal como los calculará el Tablero. */
function derived(p: PortfolioProject) {
  const level = classify(classificationInputOf(p), teamParamsOf(p));
  const lvl = level.kind === 'classified' ? level.level : null;
  const points = controlPoints(lvl ?? 'Estratégico', p.classification.anchors, p.benefits.filter(hasType));
  return {
    level,
    next: lvl === null ? null : nextControlPoint(points, p.controlPoints),
    points,
    health: health(
      {
        phase: p.general.phase,
        risks: p.raid.map((r) => ({ ...r, status: r.status ?? 'Abierto' })),
        milestones: p.milestones.map((m) => ({ status: m.status ?? 'Saludable', date: m.date })),
        tests: p.tests.map((t) => ({ result: t.result ?? 'Pendiente', severity: t.severity })),
        approvedBudgetUsd: p.general.approvedBudgetUsd,
        executedBudgetUsd: p.general.executedBudgetUsd,
        scheduleProgressPct: p.general.scheduleProgressPct,
      },
      '2027-04-01',
    ),
    progress: p.benefits.map((b) => benefitProgress(b.baseline, b.target, b.actual)),
  };
}
const hasType = <T extends { type: unknown }>(b: T): b is T & { type: NonNullable<T['type']> } =>
  b.type !== null;

describe('fromPublishedCopy', () => {
  it('arma el modelo con su origen: autor, fecha de publicación, formato json y pesos como fracción', () => {
    const { projects, info } = fromPublishedCopy(
      copyOf(fullProject({ params: CUSTOM })),
      'ana/pmo-proyecto/P-001.json',
    );
    const [p] = projects;
    expect(p).toMatchObject({
      key: 'P-001',
      sourceId: 'P-001',
      source: {
        file: 'ana/pmo-proyecto/P-001.json',
        label: 'ana.prueba',
        author: 'ana.prueba',
        updatedAt: '2027-03-01T10:00:00.000Z',
        format: 'json',
      },
      weightsSource: 'copia',
      rangesSource: 'copia',
      warnings: [],
    });
    expect(p?.weights).toEqual([0.2, 0.1, 0.12, 0.1, 0.1, 0.1, 0.1, 0.08, 0.05, 0.05]);
    expect(p?.ranges).toEqual({ budget: [100_000, 200_000, 300_000, 400_000], duration: [1, 2, 3, 4] });
    expect(info).toEqual({
      file: 'ana/pmo-proyecto/P-001.json',
      label: 'ana.prueba',
      author: 'ana.prueba',
      updatedAt: '2027-03-01T10:00:00.000Z',
      format: 'json',
      kind: 'proyectos',
      projectCount: 1,
      idRange: null,
    });
  });

  it('pesos que no suman 100 o rangos que no crecen: estándar con aviso', () => {
    const badWeights = copyOf(fullProject());
    badWeights.paramsUsed.weights.businessImpact = 50;
    const badRanges = copyOf(fullProject());
    badRanges.paramsUsed.budgetRanges = [5, 4, 3, 2];
    const [w] = fromPublishedCopy(badWeights, 'a.json').projects;
    const [r] = fromPublishedCopy(badRanges, 'a.json').projects;
    expect(w?.weights).toEqual([0.15, 0.12, 0.12, 0.1, 0.1, 0.1, 0.1, 0.08, 0.08, 0.05]);
    expect(w?.weightsSource).toBe('estándar');
    expect(r?.weightsSource).toBe('copia');
    expect(w?.warnings).toEqual([
      'Los pesos de los factores de la copia no suman 100 %; se usaron los pesos estándar de la metodología.',
    ]);
    expect(r?.ranges.budget).toEqual([50_000, 150_000, 500_000, 2_000_000]);
    expect(r?.rangesSource).toBe('estándar');
    expect(r?.warnings).toEqual([
      'Los rangos de Presupuesto o Duración de la copia no son válidos; se usaron los estándar.',
    ]);
  });

  it('el valor manual de Complejidad tecnológica solo cuenta si está forzado: si no, se guarda vacío', () => {
    const base = sampleProject('P-001');
    const stale: ClassificationData = {
      ...base.classification,
      factors: { ...base.classification.factors, techComplexity: 3 },
      techChecklist: [true, false, false, false, false, false],
      techForced: false,
    };
    expect(fromJson({ ...base, classification: stale }).classification.factors.techComplexity).toBeNull();
  });

  it('no incluye nivel, puntaje, salud ni riesgo en el modelo', () => {
    const p = fromJson(fullProject());
    for (const calculated of ['level', 'weightedScore', 'health', 'risk', 'computed']) {
      expect(p).not.toHaveProperty(calculated);
    }
  });
});

describe('fromWorkbook', () => {
  it('arma el modelo con su origen: autor, fecha interna del exportado y formato xlsx', async () => {
    const p = await fromBook('app', fullProject());
    expect(p.source).toEqual({
      file: 'libro.xlsx',
      label: 'ana.prueba',
      author: 'ana.prueba',
      updatedAt: '2027-03-02T09:30:00.000Z',
      format: 'xlsx',
    });
    expect(p.key).toBe('P-001');
    expect(p.rangesSource).toBe('libro');
  });

  it('un libro original usa la fecha de modificación del archivo y el rango de «Archivo»', async () => {
    const bytes = await buildWorkbook({
      layout: 'original',
      projects: [fullProject(), fullProject({ id: 'P-002' })],
      author: 'Nombre Apellido',
      idRange: [1, 99],
    });
    const read = await readWorkbook(bytes, 'PULSE_Datos_de_Proyectos_Equipo_Uno.xlsx');
    if ('unreadable' in read) throw new Error(read.unreadable);
    const { projects, info } = fromWorkbook(read, {
      file: 'PULSE_Datos_de_Proyectos_Equipo_Uno.xlsx',
      modifiedAt: MODIFIED,
    });
    expect(projects.map((p) => [p.key, p.source.updatedAt, p.source.label])).toEqual([
      ['P-001', MODIFIED, 'Nombre Apellido'],
      ['P-002', MODIFIED, 'Nombre Apellido'],
    ]);
    expect(info).toEqual({
      file: 'PULSE_Datos_de_Proyectos_Equipo_Uno.xlsx',
      label: 'Nombre Apellido',
      author: 'Nombre Apellido',
      updatedAt: MODIFIED,
      format: 'xlsx',
      kind: 'proyectos',
      projectCount: 2,
      idRange: ['P-1', 'P-99'],
    });
  });

  it('sin autor la etiqueta sale del nombre del archivo y el autor es null', async () => {
    const bytes = await buildWorkbook({
      layout: 'original',
      projects: [fullProject()],
      omitSheets: ['Archivo'],
    });
    const read = await readWorkbook(bytes, 'PULSE_Datos_de_Proyectos_Equipo_Uno.xlsx');
    if ('unreadable' in read) throw new Error(read.unreadable);
    const { projects, info } = fromWorkbook(read, {
      file: 'PULSE_Datos_de_Proyectos_Equipo_Uno.xlsx',
      modifiedAt: MODIFIED,
    });
    expect(projects[0]?.source).toMatchObject({ author: null, label: 'Equipo Uno' });
    expect(info).toMatchObject({ author: null, label: 'Equipo Uno', idRange: null });
  });
});

describe('scheduleDigest (CR-14, CR-16, CR-47; T356)', () => {
  const withTasks = (): PublishedCopy => {
    const copy = copyOf(fullProject());
    return {
      ...copy,
      data: {
        ...copy.data,
        schedule: scheduleOf([
          task({ id: 'T1', isMilestone: true, plannedEnd: '2027-03-15', progressPct: 40 }),
          task({ id: 'T2', plannedEnd: '2027-04-01', progressPct: 100 }),
        ]),
      },
    };
  };

  it('CR-16 / CR-14: una copia v2 con tareas trae el digest con el % y las tareas hito', () => {
    const copy = withTasks();
    const [p] = fromPublishedCopy(copy, 'a/P-001.json').projects;
    expect(p?.scheduleDigest).toEqual(digest(copy.data.schedule));
    expect(p?.scheduleDigest?.taskCount).toBe(2);
    expect(p?.scheduleDigest?.globalPct).not.toBeNull();
    expect(p?.scheduleDigest?.milestones.map((m) => m.id)).toEqual(['T1']);
  });

  it('una copia v2 sin tareas trae un digest vacío (taskCount 0), no null', () => {
    const [p] = fromPublishedCopy(copyOf(fullProject()), 'a/P-001.json').projects;
    expect(p?.scheduleDigest).toMatchObject({ taskCount: 0, milestones: [] });
  });

  it('CR-47: una copia v1 trae scheduleDigest null (sus hitos y % quedan como referencia)', () => {
    const v1 = JSON.parse(
      readFileSync(
        path.resolve(__dirname, '../../../../fixtures/copia-publicada-v1/ana/pmo-proyecto/P-001.json'),
        'utf8',
      ),
    ) as PublishedCopyV1;
    const parsed = COPY_SCHEMAS[1]?.safeParse(v1);
    if (parsed?.success !== true) throw new Error('la copia v1 de ejemplo no se lee');
    expect(parsed.data.meta.schemaVersion).toBe(1);
    const [p] = fromPublishedCopy(parsed.data, 'a/P-001.json').projects;
    expect(p?.scheduleDigest).toBeNull();
  });

  it('un libro (original o exportado) trae scheduleDigest null', async () => {
    expect((await fromBook('original', sampleProject('P-001'))).scheduleDigest).toBeNull();
    expect((await fromBook('app', sampleProject('P-001'))).scheduleDigest).toBeNull();
  });
});

describe('fromWorkbook — libro de cronograma (CR-45, T355)', () => {
  it('CR-45: kind «cronograma», sin proyectos y sin rango; el autor y la fecha salen del libro', () => {
    const { projects, info } = fromWorkbook(
      {
        projects: [],
        author: 'Ana',
        idRange: null,
        generatedAt: '2027-03-02T09:30:00.000Z',
        warnings: [],
        scheduleBook: { author: 'Ana', generatedAt: '2027-03-02T09:30:00.000Z' },
      },
      { file: '25.xlsx', modifiedAt: MODIFIED },
    );
    expect(projects).toEqual([]);
    expect(info).toEqual({
      file: '25.xlsx',
      label: 'Ana',
      author: 'Ana',
      updatedAt: '2027-03-02T09:30:00.000Z',
      format: 'xlsx',
      kind: 'cronograma',
      projectCount: 0,
      idRange: null,
    });
  });
});

describe('fileLabel', () => {
  it.each([
    ['PULSE_Datos_de_Proyectos_Equipo_Uno.xlsx', null, 'Equipo Uno'],
    ['03_PULSE_Herramienta_de_Datos_de_Proyectos_Ana_Prueba.xlsx', null, 'Ana Prueba'],
    ['carpeta\\sub/P-001.xlsx', null, 'P-001'],
    ['PULSE_Datos_de_Proyectos.xlsx', null, 'PULSE Datos de Proyectos'],
    ['cualquiera.xlsx', 'Nombre Apellido', 'Nombre Apellido'],
  ])('«%s» con autor %j da «%s»', (file, author, label) => {
    expect(fileLabel(file, author)).toBe(label);
  });
});

describe('equivalencia xlsx ↔ JSON (caso 3)', () => {
  it.each([
    ['con los parámetros estándar', fullProject()],
    ['con parámetros propios', fullProject({ params: CUSTOM })],
    [
      'con lista de complejidad y puntaje igual al derivado',
      fullProject({
        classification: {
          ...fullProject().classification,
          techChecklist: [true, true, false, false, false, false],
          techForced: false,
        },
      }),
    ],
    [
      'con lista y puntaje forzado distinto del derivado',
      fullProject({
        classification: {
          ...fullProject().classification,
          factors: { ...fullProject().classification.factors, techComplexity: 5 },
          techChecklist: [true, false, false, false, false, false],
          techForced: true,
        },
      }),
    ],
    [
      'sin lista y sin puntaje (sin evaluar)',
      fullProject({
        classification: {
          ...fullProject().classification,
          factors: { ...fullProject().classification.factors, techComplexity: null },
          techChecklist: null,
          techForced: false,
        },
      }),
    ],
  ])(
    'el libro exportado y la copia JSON dan el mismo modelo, nivel, salud y PC (%s)',
    async (_name, project) => {
      const book = await fromBook('app', project);
      const json = fromJson(project);
      expect(modelOf(book)).toEqual(modelOf(json));
      expect(derived(book)).toEqual(derived(json));
      // Sin lista ni puntaje la complejidad no se evaluó: sin clasificar, igual en los dos orígenes.
      expect(derived(book).level.kind).toBe(_name.startsWith('sin lista') ? 'unclassified' : 'classified');
    },
  );

  it('un libro original equivalente da lo mismo que la copia (sin Patrocinador ni Ubicación ni lista)', async () => {
    const base = fullProject();
    const project = fullProject({
      general: { ...base.general, sponsor: null, location: null },
      classification: {
        ...base.classification,
        factors: { ...base.classification.factors, techComplexity: 4 },
        techChecklist: null,
        techForced: true,
      },
      raid: base.raid.map((r) => ({ ...r, affectedAnchor: null })),
    });
    const book = await fromBook('original', project);
    const json = fromJson(project);
    expect(modelOf(book)).toEqual(modelOf(json));
    expect(derived(book)).toEqual(derived(json));
  });
});

describe('Complejidad tecnológica desde un libro (caso 29, Q19)', () => {
  const base = fullProject();
  const withTech = (tech: Partial<ClassificationData>): SyntheticProject =>
    fullProject({ classification: { ...base.classification, ...tech } });

  it('una lista de 5 caracteres es sin evaluar y avisa; el puntaje manda como forzado', async () => {
    const bytes = await buildWorkbook({
      layout: 'app',
      projects: [withTech({ techChecklist: [true, false, true, false, false, false], techForced: false })],
      mutate: (wb) => {
        const ws = wb.getWorksheet('Clasificación');
        if (ws === undefined) throw new Error('falta Clasificación');
        ws.getCell(5, 22).value = '01011';
      },
    });
    const read = await readWorkbook(bytes, 'libro.xlsx');
    if ('unreadable' in read) throw new Error(read.unreadable);
    expect(read.warnings).toContain(
      'En la hoja «Clasificación», 1 fila tiene un valor de «Lista de complejidad tecnológica» que no se reconoce; se lee como vacía.',
    );
    // Sin lista válida y con puntaje (3 = lo que la lista daba): se toma como forzado con ese puntaje.
    expect(read.projects[0]?.classification).toMatchObject({
      techChecklist: null,
      techForced: true,
      factors: { techComplexity: 3 },
    });
  });

  it('limitación conocida: forzado con el mismo valor que daría la lista se lee como no forzado', async () => {
    const project = withTech({
      factors: { ...base.classification.factors, techComplexity: 3 },
      techChecklist: [true, false, true, false, false, false], // la lista da 3
      techForced: true,
    });
    const book = await fromBook('app', project);
    const json = fromJson(project);
    expect(json.classification.techForced).toBe(true);
    expect(book.classification.techForced).toBe(false);
    // El nivel es el mismo: lo único que se pierde es la marca de «forzado».
    expect(derived(book).level).toEqual(derived(json).level);
  });

  it('limitación conocida: forzado sin valor y con lista marcada se lee con el puntaje de la lista', async () => {
    const project = withTech({
      factors: { ...base.classification.factors, techComplexity: null },
      techChecklist: [true, false, true, false, false, false],
      techForced: true,
    });
    const book = await fromBook('app', project);
    const json = fromJson(project);
    expect(derived(json).level.kind).toBe('unclassified');
    // El libro no puede saber que el valor estaba forzado: toma el puntaje de la lista.
    expect(derived(book).level.kind).toBe('classified');
  });
});

describe('transferDigest y transferIssue (CT-25, T439)', () => {
  const v3 = (id: string): unknown =>
    JSON.parse(
      readFileSync(
        path.resolve(__dirname, `../../../../fixtures/copia-publicada-v3/ana/pmo-proyecto/${id}.json`),
        'utf8',
      ),
    );
  const read = (raw: unknown): PublishedCopy => {
    const out = readCopy(raw);
    if (!out.ok) throw new Error(out.reason);
    return out.copy;
  };

  it('una copia v3 con transferencia trae el digest de esa transferencia y ningún motivo', () => {
    const copy = read(v3('P-001'));
    if (copy.transfer === null) throw new Error('la copia de ejemplo debe traer transferencia');
    const [p] = fromPublishedCopy(copy, 'ana/pmo-proyecto/P-001.json').projects;
    expect(p?.transferDigest).toEqual(transferDigestOf(copy.transfer));
    expect(p?.transferIssue).toBeNull();
  });

  it('CT-25: una transferencia ilegible deja el proyecto, con el motivo en español y sin digest', () => {
    const raw = v3('P-001') as { data: { transfer: Record<string, unknown> } };
    raw.data.transfer = { ...raw.data.transfer, inventado: true };
    const [p] = fromPublishedCopy(read(raw), 'ana/pmo-proyecto/P-001.json').projects;
    expect(p?.key).toBe('P-001');
    expect(p?.transferDigest).toBeNull();
    expect(p?.transferIssue).toMatch(/^La transferencia de esta copia no se puede leer/);
  });

  it('una copia v3 sin transferencia (null) trae ambos en null', () => {
    const [p] = fromPublishedCopy(read(v3('P-007')), 'ana/pmo-proyecto/P-007.json').projects;
    expect(p?.transferDigest).toBeNull();
    expect(p?.transferIssue).toBeNull();
  });

  it('una copia v2 y una v1 traen ambos en null', () => {
    const [v2] = fromPublishedCopy(copyOf(fullProject()), 'a/P-001.json').projects;
    expect(v2?.transferDigest).toBeNull();
    expect(v2?.transferIssue).toBeNull();
    const v1 = JSON.parse(
      readFileSync(
        path.resolve(__dirname, '../../../../fixtures/copia-publicada-v1/ana/pmo-proyecto/P-001.json'),
        'utf8',
      ),
    ) as PublishedCopyV1;
    const [p1] = fromPublishedCopy(read(v1), 'a/P-001.json').projects;
    expect(p1?.transferDigest).toBeNull();
    expect(p1?.transferIssue).toBeNull();
  });

  it('un libro (original o exportado) trae ambos en null', async () => {
    for (const layout of ['original', 'app'] as const) {
      const p = await fromBook(layout, sampleProject('P-001'));
      expect(p.transferDigest).toBeNull();
      expect(p.transferIssue).toBeNull();
    }
  });
});

describe('fechas clave hacia el Tablero (reportes-pantallas, CR-09)', () => {
  const read = (copy: PublishedCopy) => fromPublishedCopy(copy, 'a.json').projects[0];

  it('la copia las entrega; sin ninguna, el modelo queda como el del libro', () => {
    const base = copyOf(fullProject());
    const keyDates = [{ name: 'Visita', plannedDate: '2027-01-10', actualDate: null, linkedTaskId: null }];
    expect(
      read({ ...base, data: { ...base.data, schedule: { ...base.data.schedule, keyDates } } })?.keyDates,
    ).toEqual(keyDates);
    expect(read(base)).not.toHaveProperty('keyDates');
  });
});
