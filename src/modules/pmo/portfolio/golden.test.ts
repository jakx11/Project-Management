import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { createProjectService } from '../main/service';
import type { IdService } from '../main/ids';
import type { Publisher } from '../main/publisher';
import type { ProjectRepository } from '../main/repository';
import { classify } from '../domain/classify';
import { ALL_APPROVED_MESSAGE } from '../domain/control-points';
import { ANNEX_A_PARAMS, type Rating } from '../domain/types';
import type { Project } from '../model';
import { schedule as scheduleOf, task } from '../schedule/test-fixtures';
import { digest } from '../schedule/vigentes';
import { kpiFigures } from '../ui/kpi-figures';
import { scadaProject, TODAY } from '../ui/test-fixtures';
import { NO_FILTERS, type SummaryOptions } from './aggregate-types';
import { summarize } from './aggregate';
import type { PortfolioProject } from './model';
import { fromWorkbook } from './normalize';
import { readWorkbook } from './read-workbook';
import { buildWorkbook, sampleProject, type SyntheticProject } from './test-fixtures';
import { classificationInputOf, standardRanges, standardWeights, teamParamsOf } from './team-params';

// Golden de reglas (T112): el Tablero no inventa ninguna regla. (1) Los cuatro casos del Anexo B de `pmo-proyecto`
// recorren el camino completo (libro → lector → modelo → agregados) y dan el nivel y el puntaje del dominio.
// (2) Para el mismo proyecto, las cifras del Tablero son las de «Mis proyectos» (`projects.get` + sus indicadores).
// (3) Casos del formato de lectura (§12) que las demás pruebas no cubrían: 4 y 30.

const opts = (cutoff = TODAY): SummaryOptions => ({ cutoff, filters: NO_FILTERS, includeClosed: true });

// ---------- 1. Anexo B ---------------------------------------------------------------------------------------------

// Presupuesto y fechas que dan cada puntaje con el Anexo A (los casos del Anexo B vienen ya convertidos).
const BUDGET_FOR: Record<number, number> = { 1: 40_000, 2: 100_000, 3: 300_000, 4: 1_000_000, 5: 3_000_000 };
const END_FOR: Record<number, string> = {
  1: '2027-02-15',
  2: '2027-04-04',
  3: '2027-07-03',
  4: '2027-12-30',
  5: '2028-07-02',
};

type Ten = [Rating, Rating, Rating, Rating, Rating, Rating, Rating, Rating, Rating, Rating];
type Four = [Rating, Rating, Rating, Rating];

function annexProject(id: string, f: Ten, a: Four): SyntheticProject {
  const [impact, budget, tech, duration, impl, deps, crit, areas, vendors, residual] = f;
  const base = sampleProject(id);
  return {
    ...base,
    general: {
      ...base.general,
      startDate: '2027-01-04',
      approvedBudgetUsd: BUDGET_FOR[budget as number] ?? null,
      plannedEndDate: END_FOR[duration as number] ?? null,
    },
    classification: {
      factors: {
        businessImpact: impact,
        techComplexity: tech,
        implementationComplexity: impl,
        dependencies: deps,
        operationalCriticality: crit,
        areasInvolved: areas,
        vendorCount: vendors,
        residualRisk: residual,
      },
      techChecklist: null,
      techForced: true,
      anchors: { cyber: a[0], ot: a[1], regulatory: a[2], continuity: a[3] },
    },
    raid: [],
    tests: [],
  };
}

const ANNEX_B = [
  ['Firmware de switches en oficina', [1, 1, 1, 1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1], 1.0, 'Simple', 'Simple'],
  [
    'Aplicación con proveedor nuevo',
    [3, 2, 3, 2, 3, 2, 3, 3, 4, 2],
    [2, 1, 1, 2],
    2.71,
    'Estándar',
    'Estándar',
  ],
  [
    'Modernización SCADA Planta Umaña',
    [4, 3, 4, 3, 3, 3, 4, 3, 3, 3],
    [4, 4, 2, 3],
    3.37,
    'Estándar',
    'Estratégico',
  ],
  [
    'Migración del ERP corporativo',
    [5, 5, 4, 4, 5, 4, 5, 5, 4, 3],
    [3, 1, 3, 4],
    4.5,
    'Estratégico',
    'Estratégico',
  ],
] as const;

async function throughTablero(layout: 'original' | 'app', project: SyntheticProject) {
  const bytes = await buildWorkbook({ layout, projects: [project] });
  const read = await readWorkbook(bytes, 'libro.xlsx');
  if ('unreadable' in read) throw new Error(read.unreadable);
  const [portfolio] = fromWorkbook(read, {
    file: 'libro.xlsx',
    modifiedAt: '2027-03-01T00:00:00.000Z',
  }).projects;
  if (portfolio === undefined) throw new Error('sin proyecto');
  return portfolio;
}

describe('golden — Anexo B de pmo-proyecto a través del Tablero', () => {
  it.each(ANNEX_B.flatMap((c) => (['original', 'app'] as const).map((layout) => [layout, ...c] as const)))(
    '%s · «%s»: puntaje %s y nivel final',
    async (layout, name, factors, anchors, score, _byScore, level) => {
      const portfolio = await throughTablero(layout, annexProject('P-100', [...factors], [...anchors]));
      const classification = classify(classificationInputOf(portfolio), teamParamsOf(portfolio));
      if (classification.kind !== 'classified') throw new Error(`${name}: sin clasificar`);
      expect(classification.weightedScore).toBe(score);
      const row = summarize([portfolio], opts()).rows[0];
      expect(row?.level).toBe(level);
      expect(row?.unclassifiedReason).toBeNull();
    },
  );

  it('SCADA: el nivel por puntaje es Estándar y lo eleva el ancla OT; el ERP queda Estratégico por puntaje', async () => {
    const scada = await throughTablero(
      'original',
      annexProject('P-100', [4, 3, 4, 3, 3, 3, 4, 3, 3, 3], [4, 4, 2, 3]),
    );
    const c = classify(classificationInputOf(scada), teamParamsOf(scada));
    expect(c.kind === 'classified' && [c.levelByScore, c.level, c.decidedBy]).toEqual([
      'Estándar',
      'Estratégico',
      'ot',
    ]);
    const erp = await throughTablero(
      'original',
      annexProject('P-101', [5, 5, 4, 4, 5, 4, 5, 5, 4, 3], [3, 1, 3, 4]),
    );
    const e = classify(classificationInputOf(erp), teamParamsOf(erp));
    expect(e.kind === 'classified' && [e.levelByAnchors, e.level, e.decidedBy]).toEqual([
      'Estándar',
      'Estratégico',
      'score',
    ]);
  });
});

// ---------- 2. Coherencia con «Mis proyectos» ---------------------------------------------------------------------

function toPortfolio(p: Project): PortfolioProject {
  return {
    key: p.id,
    sourceId: p.id,
    source: {
      file: 'equipo.xlsx',
      label: 'Equipo',
      author: null,
      updatedAt: '2026-12-01T00:00:00.000Z',
      format: 'xlsx',
    },
    general: p.general,
    classification: p.classification,
    weights: standardWeights(),
    weightsSource: 'estándar',
    ranges: standardRanges(),
    rangesSource: 'estándar',
    controlPoints: p.controlPoints,
    milestones: p.milestones,
    raid: p.raid,
    tests: p.tests,
    benefits: p.benefits,
    scheduleDigest: digest(p.schedule),
    transferDigest: null,
    transferIssue: null,
    warnings: [],
  };
}

/** `projects.get` de verdad (el servicio), con un repositorio que devuelve el proyecto. */
function misProyectos(p: Project) {
  const service = createProjectService({
    repo: { get: () => p } as unknown as ProjectRepository,
    ids: {} as IdService,
    publisher: {} as Publisher,
    teamParams: () => ({ params: ANNEX_A_PARAMS, source: 'por defecto (Anexo A)', notice: null }),
    author: 'prueba',
    today: () => TODAY,
  });
  const view = service.get(p.id);
  if (view === null) throw new Error('sin vista');
  return view;
}

const decisions = (...d: ('Aprobar' | 'Aprobar con condiciones' | 'Pendiente' | 'Rechazar')[]) =>
  d.map((decision, i) => ({
    n: (i + 1) as 1,
    plannedDate: `2027-0${String(i + 1)}-15`,
    actualDate: decision === 'Pendiente' ? null : `2027-0${String(i + 1)}-16`,
    decision: decision as 'Aprobar',
    approver: null,
    cyberOtConformity: 'No aplica' as const,
    notes: null,
  }));

const raidRow = (itemId: string, over: Partial<Project['raid'][number]> = {}): Project['raid'][number] => ({
  itemId,
  type: 'Riesgo',
  description: `Riesgo ${itemId}`,
  probability: 3,
  impact: 3,
  affectedAnchor: null,
  owner: null,
  mitigation: null,
  triggerEvent: null,
  contingency: null,
  reviewDate: null,
  status: 'Abierto',
  ...over,
});

const withGeneral = (patch: Partial<Project['general']>, rest: Partial<Project> = {}): Project => {
  const s = scadaProject();
  return { ...s, ...rest, general: { ...s.general, ...patch } };
};

const allOnes = {
  businessImpact: 1,
  techComplexity: 1,
  implementationComplexity: 1,
  dependencies: 1,
  operationalCriticality: 1,
  areasInvolved: 1,
  vendorCount: 1,
  residualRisk: 1,
} as const;

const CASES: [string, Project][] = [
  ['SCADA del boceto', scadaProject()],
  [
    'Simple con los siete PC aprobados y PC7 que no aplica',
    withGeneral(
      {
        approvedBudgetUsd: 40_000,
        plannedEndDate: '2027-02-15',
        startDate: '2027-01-04',
        phase: 'Realización de Beneficios',
      },
      {
        classification: {
          factors: { ...allOnes },
          techChecklist: null,
          techForced: true,
          anchors: { cyber: 1, ot: 1, regulatory: 1, continuity: 1 },
        },
        controlPoints: decisions(
          'Aprobar',
          'Aprobar',
          'Aprobar con condiciones',
          'Aprobar',
          'Aprobar',
          'Aprobar',
          'Aprobar',
        ),
        raid: [],
        milestones: [],
        benefits: [],
      },
    ),
  ],
  ['sin clasificar (falta el presupuesto aprobado)', withGeneral({ approvedBudgetUsd: null })],
  [
    'veto de Ciber/OT en PC2',
    withGeneral(
      {},
      {
        controlPoints: decisions('Aprobar', 'Aprobar', 'Pendiente').map((c, i) =>
          i === 1 ? { ...c, cyberOtConformity: 'Veto' as const } : c,
        ),
      },
    ),
  ],
  [
    'riesgos con ancla, cerrado y sin probabilidad; pruebas que no pasan',
    withGeneral(
      {},
      {
        raid: [
          raidRow('R-1', { probability: 5, impact: 5 }),
          raidRow('R-2', { affectedAnchor: 'ot', probability: 1, impact: 1 }),
          raidRow('R-3', { status: 'Cerrado', probability: 5, impact: 4 }),
          raidRow('R-4', { probability: null, impact: null }),
          raidRow('R-5', { status: null, probability: 4, impact: 4, type: 'Incidencia' }),
        ],
        tests: [
          {
            testId: 'T-1',
            name: 'Carga',
            result: 'No pasa',
            severity: 'Alta',
            comment: null,
            scheduledDate: null,
            executedDate: null,
          },
          {
            testId: 'T-2',
            name: 'Humo',
            result: null,
            severity: null,
            comment: null,
            scheduledDate: null,
            executedDate: null,
          },
        ],
      },
    ),
  ],
  [
    'hitos vencidos, sin estado y beneficios medidos',
    withGeneral(
      {},
      {
        milestones: [
          {
            milestoneId: 'H-1',
            name: 'a',
            owner: null,
            date: '2026-11-01',
            acceptanceCriteria: null,
            status: 'Atención',
          },
          {
            milestoneId: 'H-2',
            name: 'b',
            owner: null,
            date: '2026-10-01',
            acceptanceCriteria: null,
            status: null,
          },
          {
            milestoneId: 'H-3',
            name: 'c',
            owner: null,
            date: '2026-09-01',
            acceptanceCriteria: null,
            status: 'Completado',
          },
          {
            milestoneId: 'H-4',
            name: 'd',
            owner: null,
            date: null,
            acceptanceCriteria: null,
            status: 'Saludable',
          },
        ],
        benefits: [
          {
            name: 'x',
            type: 'Ahorro de costos',
            kpi: null,
            baseline: 100,
            target: 200,
            measurementDate: null,
            actual: 150,
            status: null,
          },
          {
            name: 'y',
            type: null,
            kpi: null,
            baseline: 0,
            target: 10,
            measurementDate: null,
            actual: 20,
            status: null,
          },
          {
            name: 'z',
            type: 'Incremento de margen',
            kpi: null,
            baseline: 5,
            target: 5,
            measurementDate: null,
            actual: 6,
            status: null,
          },
        ],
      },
    ),
  ],
  [
    'sin fechas, sin fase y presupuesto ejecutado pasado',
    withGeneral(
      {
        startDate: null,
        plannedEndDate: null,
        phase: null,
        executedBudgetUsd: 500_000,
        scheduleProgressPct: 10,
      },
      { controlPoints: [] },
    ),
  ],
  [
    'Estratégico con ancla en 5 y todos los PC aprobados',
    withGeneral(
      {},
      {
        classification: {
          ...scadaProject().classification,
          anchors: { cyber: 5, ot: 4, regulatory: 2, continuity: 3 },
        },
        controlPoints: decisions('Aprobar', 'Aprobar', 'Aprobar', 'Aprobar', 'Aprobar', 'Aprobar', 'Aprobar'),
        benefits: [
          {
            name: 'x',
            type: 'Ahorro de costos',
            kpi: null,
            baseline: 0,
            target: 100,
            measurementDate: null,
            actual: 40,
            status: null,
          },
        ],
      },
    ),
  ],
];

describe('coherencia — el Tablero da las cifras de «Mis proyectos» para el mismo proyecto', () => {
  it.each(CASES)('%s', (_name, project) => {
    const view = misProyectos(project);
    const kpi = kpiFigures(view, TODAY);
    const summary = summarize([toPortfolio(project)], opts());
    const row = summary.rows[0];
    if (row === undefined) throw new Error('el Tablero no listó el proyecto');
    const computed = view.computed;

    // Salud y sus cuatro señales.
    expect(row.health).toBe(computed.health.status);
    expect(row.healthCause).toBe(computed.health.cause ?? null);
    expect(row.signals).toEqual(
      computed.health.signals.map((s) => ({
        name: s.name,
        status: s.computed ? s.status : null,
        reason: s.reason,
      })),
    );
    expect(summary.kpis.health[computed.health.status]).toBe(1);

    // Nivel.
    const level = computed.classification.kind === 'classified' ? computed.classification.level : null;
    expect(row.level).toBe(level);
    expect(summary.kpis.projects.unclassified).toBe(level === null ? 1 : 0);

    // Avance.
    expect(row.progressPct).toBe(view.general.scheduleProgressPct);

    // Próximo Punto de Control y aprobados.
    const next = computed.nextControlPoint;
    const view2 = row.nextControlPoint;
    if (next === null) expect(view2.kind).toBe('none');
    else if (next.kind === 'next')
      expect(view2).toMatchObject({
        kind: 'next',
        n: next.n,
        name: next.name,
        plannedDate: next.plannedDate,
        blockedByVeto: next.blockedByVeto,
      });
    else expect(view2).toMatchObject({ kind: 'allApproved', n: null, name: ALL_APPROVED_MESSAGE });
    expect(view2.approvedCount).toBe(kpi.controlPoints?.approved ?? 0);
    // «3 de 7 que aplican» de la pestaña Proyecto: mismo criterio que «Mis proyectos».
    expect(view2.applicableCount).toBe(kpi.controlPoints?.total ?? 0);

    // Riesgos Altos vigentes, hitos vencidos y beneficios.
    expect(row.highRisks).toBe(kpi.highRisks);
    expect(summary.kpis.highRisks.count).toBe(kpi.highRisks);
    expect(row.overdueMilestones).toBe(kpi.overdueMilestones);
    expect(summary.kpis.overdueMilestones.count).toBe(kpi.overdueMilestones);
    expect(summary.kpis.benefits.averageProgressPct).toBe(
      kpi.benefits === null ? null : kpi.benefits.average,
    );
    expect(summary.kpis.benefits.projects).toBe(kpi.benefits === null ? 0 : 1);
    expect(summary.topRisks).toHaveLength(kpi.highRisks);
  });
});

describe('coherencia con cronograma — el Tablero ampliado da lo mismo que «Mis proyectos» (CR-14, CR-16; T357)', () => {
  const withSchedule = withGeneral(
    { scheduleProgressPct: 90, phase: 'Ejecución' },
    {
      milestones: [],
      schedule: scheduleOf([
        task({
          id: 'T1',
          isMilestone: true,
          plannedStart: '2026-10-01',
          plannedEnd: '2026-11-20',
          progressPct: 10,
        }),
        task({ id: 'T2', plannedStart: '2026-10-01', plannedEnd: '2027-01-10', progressPct: 20 }),
      ]),
    },
  );
  const onlyReference = withGeneral({ scheduleProgressPct: 20 }, { milestones: scadaProject().milestones });
  const nothing = withGeneral({ scheduleProgressPct: null }, { milestones: [] });
  const CASES2: [string, Project][] = [
    ['con cronograma (manda el cronograma sobre la referencia)', withSchedule],
    ['solo referencia capturada a mano', onlyReference],
    ['sin cronograma ni referencia', nothing],
  ];

  it.each(CASES2)('CR-14 y CR-16, corte = hoy: %s', (_name, project) => {
    const view = misProyectos(project);
    const row = summarize([toPortfolio(project)], opts()).rows[0];
    if (row === undefined) throw new Error('el Tablero no listó el proyecto');
    const { vigentes, health: h } = view.computed;
    expect(row.progressPct).toBe(vigentes.progressPct);
    expect(row.health).toBe(h.status);
    expect(row.healthCause).toBe(h.cause ?? null);
    expect(row.signals).toEqual(
      h.signals.map((x) => ({ name: x.name, status: x.computed ? x.status : null, reason: x.reason })),
    );
    expect(row.overdueMilestones).toBe(
      vigentes.milestones.filter((m) => m.status !== 'Completado' && m.date !== null && m.date < TODAY)
        .length,
    );
  });

  it('el cronograma cambia de verdad el resultado: el hito vencido del cronograma cuenta', () => {
    const row = summarize([toPortfolio(withSchedule)], opts()).rows[0];
    expect(row?.progressPct).not.toBe(90);
    expect(row?.overdueMilestones).toBe(1);
  });
});

// ---------- 3. Casos del formato (§12) que faltaban ---------------------------------------------------------------

describe('formato §12, caso 4 — fila del encabezado', () => {
  it.each([1, 20])('el encabezado en la fila %s se encuentra', async (headerRow) => {
    const bytes = await buildWorkbook({ layout: 'original', projects: [sampleProject('P-100')], headerRow });
    const read = await readWorkbook(bytes, 'libro.xlsx');
    expect('unreadable' in read ? read.unreadable : read.projects.map((p) => p.sourceId)).toEqual(['P-100']);
  });

  it('el encabezado en la fila 21 no se encuentra: motivo «sin encabezado»', async () => {
    const bytes = await buildWorkbook({
      layout: 'original',
      projects: [sampleProject('P-100')],
      headerRow: 21,
    });
    const read = await readWorkbook(bytes, 'libro.xlsx');
    expect('unreadable' in read ? read.unreadable : '').toMatch(/encabezado/i);
  });
});

describe('formato §12, caso 30 — el «Próximo Punto de Control» guardado no influye', () => {
  it('lo da el dominio (PC2), aunque la columna del libro diga PC7', async () => {
    const bytes = await buildWorkbook({
      layout: 'original',
      projects: [sampleProject('P-100')],
      mutate: (wb) => {
        const ws = wb.getWorksheet('Proyectos');
        if (ws === undefined) throw new Error('sin hoja');
        ws.getCell(4, 60).value = 'Próximo Punto de Control';
        ws.getCell(5, 60).value = 'PC7 Beneficios Confirmados';
      },
    });
    const read = await readWorkbook(bytes, 'libro.xlsx');
    if ('unreadable' in read) throw new Error(read.unreadable);
    const [p] = fromWorkbook(read, { file: 'libro.xlsx', modifiedAt: '2027-03-01T00:00:00.000Z' }).projects;
    expect(p).toBeDefined();
    const row = summarize(p === undefined ? [] : [p], opts('2027-03-01')).rows[0];
    expect(row?.nextControlPoint).toMatchObject({ kind: 'next', n: 2 });
  });
});

// ---------- 4. Ninguna regla fuera de `domain/` --------------------------------------------------------------------

/**
 * Busca umbrales de las reglas (cortes de nivel 2,5 y 3,8; cortes de riesgo 7 y 15; cortes de presupuesto 12 y 25
 * puntos) escritos como números en el código. Quita los comentarios antes de mirar.
 */
function thresholdHits(source: string): string[] {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  const patterns: RegExp[] = [
    /\b(2[.,]5|3[.,]8)\b/, // cortes del puntaje ponderado
    /[<>]=?\s*(7|15|12|25)\b/, // cortes de riesgo y de presupuesto frente a un valor
    /\b(7|15|12|25)\s*[<>]=?/, // y al revés
    /===?\s*(7|15)\b/,
  ];
  return code
    .split('\n')
    .filter((line) => patterns.some((p) => p.test(line)))
    .map((line) => line.trim());
}

describe('ninguna regla de negocio fuera de `domain/` (constitución 4c)', () => {
  const dir = __dirname;
  const sources = readdirSync(dir).filter(
    (f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && f !== 'test-fixtures.ts',
  );

  it('el vigilante detecta un umbral escrito a mano (prueba de que puede fallar)', () => {
    expect(thresholdHits('const alto = score >= 15;')).toHaveLength(1);
    expect(thresholdHits('if (puntaje < 2.5) return "Simple";')).toHaveLength(1);
    expect(thresholdHits('const medio = 7 <= score;')).toHaveLength(1);
    expect(thresholdHits('// score >= 15 es Alto\nconst x = 1;')).toHaveLength(0);
  });

  it.each(sources)('%s no tiene umbrales de nivel, riesgo ni presupuesto', (file) => {
    expect(thresholdHits(readFileSync(path.join(dir, file), 'utf8'))).toEqual([]);
  });

  it('el Tablero importa del dominio la clasificación, la salud, el riesgo, el próximo PC y los beneficios', () => {
    const aggregate = readFileSync(path.join(dir, 'aggregate.ts'), 'utf8');
    for (const name of ['classify', 'health', 'riskLevel', 'nextControlPoint', 'benefitProgress'])
      expect(aggregate).toMatch(new RegExp(`import[^;]*\\b${name}\\b[^;]*from '../domain/`));
  });
});
