// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { expectNoViolations } from '../../../../renderer/test-utils';
import { createProjectService } from '../../main/service';
import type { IdService } from '../../main/ids';
import type { Publisher } from '../../main/publisher';
import type { ProjectRepository } from '../../main/repository';
import { classify } from '../../domain/classify';
import { ANNEX_A_PARAMS } from '../../domain/types';
import type { Project } from '../../model';
import { summarize } from '../../portfolio/aggregate';
import { NO_FILTERS } from '../../portfolio/aggregate-types';
import type { PortfolioProject } from '../../portfolio/model';
import { classificationInputOf, teamParamsOf } from '../../portfolio/team-params';
import { digest as transferDigestOf } from '../../transfer/digest';
import { newTransfer } from '../../transfer/template';
import type { TransferDigest, Verdict } from '../../transfer/types';
import { kpiFigures } from '../kpi-figures';
import { scadaProject, TODAY } from '../test-fixtures';
import { ProjectTab } from './ProjectTab';
import type { TabProps } from './tab-types';
import { highRisk, loadResult, portfolioProject } from './test-fixtures';

// T117: pestaña Proyecto del Tablero (boceto aprobado 2026-12-06; AC2 y AC10): solo lectura, con lo que calcula el
// dominio, sin reglas propias. El estado va siempre en texto y glifo.

afterEach(cleanup);

const CUTOFF = TODAY;

function propsFor(projects: PortfolioProject[], projectKey: string | null, cutoff = CUTOFF): TabProps {
  return {
    summary: summarize(projects, { cutoff, filters: NO_FILTERS, includeClosed: false }),
    projects,
    load: loadResult(projects),
    cutoff,
    filters: NO_FILTERS,
    includeClosed: false,
    projectKey,
    openProject: () => undefined,
    goTab: () => undefined,
  };
}

function show(projects: PortfolioProject[], projectKey: string | null, cutoff = CUTOFF) {
  return render(
    <main>
      <ProjectTab {...propsFor(projects, projectKey, cutoff)} />
    </main>,
  );
}

const panel = (name: RegExp | string) => screen.getByRole('region', { name });

// --- «Mis proyectos» de verdad (como la golden de T112) ------------------------------------------------------------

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
    weights: portfolioProject('X').weights,
    weightsSource: 'estándar',
    ranges: portfolioProject('X').ranges,
    rangesSource: 'estándar',
    controlPoints: p.controlPoints,
    milestones: p.milestones,
    raid: p.raid,
    tests: p.tests,
    benefits: p.benefits,
    scheduleDigest: null,
    transferDigest: null,
    transferIssue: null,
    warnings: [],
  };
}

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

// --- Datos de prueba -----------------------------------------------------------------------------------------------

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

const decision = (
  n: number,
  value: 'Aprobar' | 'Aprobar con condiciones' | 'Pendiente' | 'En espera',
  conformity: 'No aplica' | 'Conforme' | 'Veto' = 'No aplica',
  plannedDate: string | null = null,
) => ({
  n: n as 1,
  plannedDate,
  actualDate: null,
  decision: value,
  approver: null,
  cyberOtConformity: conformity,
  notes: null,
});

/** Simple con ancla Ciber 3: hay veto Ciber/OT en PC2-PC5 y PC7 no aplica (sin beneficio en dinero). */
function simpleWithVeto(conformity: 'Veto' | 'Conforme'): PortfolioProject {
  return portfolioProject('P-020', {
    general: {
      name: 'Proyecto Simple con veto',
      startDate: '2027-01-04',
      plannedEndDate: '2027-02-15',
      approvedBudgetUsd: 40_000,
      executedBudgetUsd: 10_000,
      scheduleProgressPct: 25,
    },
    classification: {
      factors: { ...allOnes },
      techChecklist: null,
      techForced: true,
      anchors: { cyber: 3, ot: 1, regulatory: 1, continuity: 1 },
    },
    controlPoints: [
      decision(1, 'Aprobar'),
      decision(2, 'Aprobar con condiciones', 'Conforme'),
      decision(3, 'Pendiente', conformity, '2026-12-10'),
      decision(4, 'En espera'),
    ],
  });
}

const scada = toPortfolio(scadaProject());

// --- Pruebas -------------------------------------------------------------------------------------------------------

describe('T117: sin proyecto elegido', () => {
  it('sin proyectos muestra un estado vacío claro, sin botones', () => {
    show([], null);
    expect(screen.getByRole('heading', { level: 2, name: 'Proyecto' })).toBeTruthy();
    expect(screen.getByText(/Elija un proyecto en el selector de la barra de filtros/)).toBeTruthy();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('una clave que ya no existe en la lectura da el mismo estado vacío con su nombre', () => {
    show([scada], 'P-999');
    expect(screen.getByText(/El proyecto P-999 no está en la última lectura/)).toBeTruthy();
    expect(screen.queryByRole('region', { name: /Salud/ })).toBeNull();
  });
});

describe('T117 · AC2: lo mostrado coincide con «Mis proyectos»', () => {
  const view = misProyectos(scadaProject());
  const computed = view.computed;
  const kpi = kpiFigures(view, TODAY);

  it('salud, causa y las cuatro señales con su texto son las del servicio', () => {
    show([scada], 'P-014');
    const salud = panel(/Salud: la peor de cuatro señales/);
    expect(
      within(salud).getByText(computed.health.status, { selector: '.healthbig .state-text' }),
    ).toBeTruthy();
    if (computed.health.cause !== undefined) {
      expect(within(salud).getByText(`La define la señal de ${computed.health.cause}`)).toBeTruthy();
    }
    const items = within(salud).getAllByRole('listitem');
    expect(items).toHaveLength(4);
    computed.health.signals.forEach((s, i) => {
      const li = items[i];
      if (li === undefined) throw new Error('falta la señal');
      expect(within(li).getByText(s.name)).toBeTruthy();
      expect(within(li).getByText(s.reason)).toBeTruthy();
      expect(within(li).getByText(s.computed ? s.status : 'Sin calcular')).toBeTruthy();
    });
  });

  it('cada estado de salud lleva glifo además del texto', () => {
    const { container } = show([scada], 'P-014');
    const pills = container.querySelectorAll('.pill');
    expect(pills.length).toBeGreaterThanOrEqual(5);
    pills.forEach((pill) => {
      expect(pill.querySelector('svg.ico')).not.toBeNull();
    });
  });

  it('nivel con el puntaje y el ancla que lo decide, tal como lo explica el dominio', () => {
    show([scada], 'P-014');
    const c = classify(classificationInputOf(scada), teamParamsOf(scada));
    if (c.kind !== 'classified' || computed.classification.kind !== 'classified')
      throw new Error('sin nivel');
    expect(c.level).toBe(computed.classification.level);
    const nivel = panel(/Nivel de gobierno y cómo se obtuvo/);
    expect(within(nivel).getAllByText(c.level).length).toBeGreaterThan(0);
    expect(within(nivel).getByText(c.reason)).toBeTruthy();
    expect(within(nivel).getByText('Por puntaje').nextElementSibling?.textContent).toBe(c.levelByScore);
    expect(within(nivel).getByText('Por anclas').nextElementSibling?.textContent).toContain(c.levelByAnchors);
    expect(within(nivel).getByRole('img', { name: /Puntaje ponderado/ })).toBeTruthy();
  });

  it('«N de M que aplican» y el próximo PC son los de kpiFigures y el servicio', () => {
    show([scada], 'P-014');
    const ruta = panel(/Ruta de Puntos de Control/);
    expect(kpi.controlPoints).not.toBeNull();
    expect(
      within(ruta).getByText(
        `${String(kpi.controlPoints?.approved)} de ${String(kpi.controlPoints?.total)} que aplican, aprobados`,
      ),
    ).toBeTruthy();
    const next = computed.nextControlPoint;
    if (next === null || next.kind !== 'next') throw new Error('se esperaba un próximo PC');
    const siguiente = within(ruta)
      .getAllByRole('listitem')
      .filter((li) => within(li).queryByText('Siguiente') !== null);
    expect(siguiente).toHaveLength(1);
    expect(siguiente[0]?.textContent).toContain(next.name.slice(0, 3));
  });
});

describe('T117: ruta de Puntos de Control', () => {
  it('muestra PC1 a PC7 con aprobado, pendiente, no aplica y bloqueado por veto, y la nota de salud', () => {
    show([simpleWithVeto('Veto')], 'P-020');
    const ruta = panel(/Ruta de Puntos de Control/);
    const items = within(ruta).getAllByRole('listitem');
    expect(items).toHaveLength(7);
    const stateOf = (i: number) => items[i]?.querySelector('.stx')?.textContent;
    expect(stateOf(0)).toBe('Aprobado');
    expect(stateOf(1)).toBe('Aprobado con condiciones');
    expect(stateOf(2)).toBe('Bloqueado por veto Ciber/OT');
    expect(stateOf(3)).toBe('En espera');
    expect(stateOf(4)).toBe('Pendiente');
    expect(stateOf(5)).toBe('Pendiente');
    expect(stateOf(6)).toBe('No aplica');
    expect(within(ruta).getByText('2 de 6 que aplican, aprobados')).toBeTruthy();
    expect(within(ruta).getByText(/no entran en la salud/i)).toBeTruthy();
    // El siguiente es el vetado, con su fecha prevista.
    const siguiente = items.filter((li) => within(li).queryByText('Siguiente') !== null);
    expect(siguiente).toHaveLength(1);
    expect(siguiente[0]?.textContent).toContain('PC3');
    expect(siguiente[0]?.textContent).toContain('Fecha planificada: 10 dic 2026');
  });

  it('cada estado de PC lleva glifo o marca además del texto (veto y aprobado)', () => {
    show([simpleWithVeto('Veto')], 'P-020');
    const items = within(panel(/Ruta de Puntos de Control/)).getAllByRole('listitem');
    for (const i of [0, 1, 2, 6]) expect(items[i]?.querySelector('.st svg.ico')).not.toBeNull();
  });

  it('el veto Ciber/OT se muestra pero no cambia la salud', () => {
    const veto = simpleWithVeto('Veto');
    const conforme = simpleWithVeto('Conforme');
    const rowVeto = summarize([veto], { cutoff: CUTOFF, filters: NO_FILTERS, includeClosed: true }).rows[0];
    const rowOk = summarize([conforme], { cutoff: CUTOFF, filters: NO_FILTERS, includeClosed: true }).rows[0];
    expect(rowVeto?.health).toBe(rowOk?.health);
    expect(rowVeto?.signals).toEqual(rowOk?.signals);

    const a = show([veto], 'P-020');
    const saludVeto = panel(/Salud: la peor de cuatro señales/).textContent;
    expect(within(panel(/Ruta de Puntos/)).getByText('Bloqueado por veto Ciber/OT')).toBeTruthy();
    a.unmount();
    show([conforme], 'P-020');
    expect(panel(/Salud: la peor de cuatro señales/).textContent).toBe(saludVeto);
    expect(within(panel(/Ruta de Puntos/)).queryByText('Bloqueado por veto Ciber/OT')).toBeNull();
  });

  it('con todos los PC aprobados dice que no hay siguiente', () => {
    const p = portfolioProject('P-021', {
      controlPoints: [1, 2, 3, 4, 5, 6, 7].map((n) => decision(n, 'Aprobar')),
    });
    show([p], 'P-021');
    const ruta = panel(/Ruta de Puntos de Control/);
    expect(within(ruta).getByText('Todos los Puntos de Control aplicables aprobados')).toBeTruthy();
    expect(within(ruta).queryByText('Siguiente')).toBeNull();
  });
});

describe('T117: hitos, RAID, pruebas y beneficios', () => {
  const rich = portfolioProject('P-030', {
    milestones: [
      {
        milestoneId: 'H-01',
        name: 'Entrega fase 1',
        owner: 'Ana',
        date: '2026-11-24',
        acceptanceCriteria: null,
        status: 'Atención',
      },
      {
        milestoneId: 'H-02',
        name: 'Entrega hecha',
        owner: 'Ana',
        date: '2026-10-01',
        acceptanceCriteria: null,
        status: 'Completado',
      },
      {
        milestoneId: 'H-03',
        name: 'Salida a producción',
        owner: null,
        date: '2027-02-26',
        acceptanceCriteria: null,
        status: 'Saludable',
      },
    ],
    raid: [
      { ...highRisk('R-01'), description: 'Falla del enlace', owner: 'Beto' },
      {
        ...highRisk('R-02'),
        description: 'Cambio de alcance',
        probability: 3,
        impact: 3,
        status: 'Cerrado',
      },
      {
        ...highRisk('R-03'),
        type: 'Supuesto',
        description: 'Solo por ancla',
        probability: null,
        impact: null,
        affectedAnchor: 'cyber',
      },
    ],
    tests: [
      {
        testId: 'T-1',
        name: 'a',
        result: 'Pasa',
        severity: 'Crítica',
        comment: null,
        scheduledDate: null,
        executedDate: null,
      },
      {
        testId: 'T-2',
        name: 'b',
        result: 'No pasa',
        severity: 'Alta',
        comment: null,
        scheduledDate: null,
        executedDate: null,
      },
      {
        testId: 'T-3',
        name: 'c',
        result: 'No pasa',
        severity: 'Alta',
        comment: null,
        scheduledDate: null,
        executedDate: null,
      },
      {
        testId: 'T-4',
        name: 'd',
        result: 'Pendiente',
        severity: 'Baja',
        comment: null,
        scheduledDate: null,
        executedDate: null,
      },
    ],
    benefits: [
      {
        name: 'Menos horas de paro',
        type: 'Ahorro de costos',
        kpi: 'Horas de paro',
        baseline: 100,
        target: 20,
        measurementDate: null,
        actual: 60,
        status: null,
      },
      {
        name: 'Beneficio sin medir',
        type: 'Cumplimiento normativo',
        kpi: null,
        baseline: 14,
        target: 0,
        measurementDate: null,
        actual: null,
        status: null,
      },
    ],
  });

  it('hitos con fecha, estado y «vencido hace N d» según el corte; los completados no vencen', () => {
    show([rich], 'P-030');
    const hitos = panel('Hitos');
    const row = (id: string) => within(hitos).getByText(id).closest('tr') as HTMLElement;
    // 2026-11-24 al corte 2026-12-02 son 8 días.
    expect(within(row('H-01')).getByText('vencido hace 8 d')).toBeTruthy();
    expect(within(row('H-01')).getByText('Atención')).toBeTruthy();
    expect(within(row('H-02')).queryByText(/vencido/)).toBeNull();
    expect(within(row('H-02')).getByText('Completado')).toBeTruthy();
    expect(within(row('H-03')).queryByText(/vencido/)).toBeNull();
    expect(within(row('H-03')).getByText('Sin responsable')).toBeTruthy();
    expect(within(hitos).getByText('3')).toBeTruthy();
  });

  it('el mismo hito deja de estar vencido con un corte anterior', () => {
    show([rich], 'P-030', '2026-11-20');
    expect(within(panel('Hitos')).queryByText(/vencido/)).toBeNull();
  });

  it('RAID: mayor puntaje primero, nivel con glifo, ancla afectada y estado', () => {
    show([rich], 'P-030');
    const raid = panel('RAID');
    expect(within(raid).getByText('3 elementos')).toBeTruthy();
    const rows = within(raid).getAllByRole('row').slice(1);
    expect(rows.map((r) => within(r).getAllByRole('cell')[0]?.textContent)).toEqual(['R-01', 'R-02', 'R-03']);
    const r01 = rows[0] as HTMLElement;
    expect(within(r01).getByText('20')).toBeTruthy();
    const nivel = within(r01).getByText('Alto');
    expect(nivel.querySelector('svg.ico')).not.toBeNull();
    const r03 = rows[2] as HTMLElement;
    expect(within(r03).getByText('Alto')).toBeTruthy();
    expect(within(r03).getByText(/Ancla afectada: Ciberseguridad/)).toBeTruthy();
    const r02 = rows[1] as HTMLElement;
    expect(within(r02).getByText('Cerrado')).toBeTruthy();
    expect(within(r02).getByText('Medio')).toBeTruthy();
  });

  it('pruebas por severidad con las cuentas de Pasa, No pasa y Pendiente', () => {
    show([rich], 'P-030');
    const t = panel('Pruebas por severidad');
    expect(within(t).getByText('4 pruebas')).toBeTruthy();
    const grid = within(t).getByRole('table', { name: 'Pruebas por severidad y resultado' });
    const rowOf = (sev: string) =>
      within(grid)
        .getAllByRole('row')
        .find((r) => within(r).queryByRole('rowheader', { name: sev }) !== null) as HTMLElement;
    const cells = (sev: string) =>
      within(rowOf(sev))
        .getAllByRole('cell')
        .map((c) => c.textContent);
    expect(cells('Crítica')).toEqual(['1', '0', '0']);
    expect(cells('Alta')).toEqual(['0', '2 ✕', '0']);
    expect(cells('Media')).toEqual(['0', '0', '0']);
    expect(cells('Baja')).toEqual(['0', '0', '1']);
  });

  it('beneficios con base, meta, real y avance; sin medir cuando falta el real', () => {
    show([rich], 'P-030');
    const b = panel('Beneficios');
    expect(within(b).getByText('avance promedio 50 %')).toBeTruthy();
    const medido = within(b).getByText('Menos horas de paro').closest('tr') as HTMLElement;
    expect(within(medido).getByText(/100 → 20/)).toBeTruthy();
    expect(within(medido).getByText(/real: 60/)).toBeTruthy();
    expect(within(medido).getByText('50 %')).toBeTruthy();
    const sinMedir = within(b).getByText('Beneficio sin medir').closest('tr') as HTMLElement;
    expect(within(sinMedir).getByText('Sin medir')).toBeTruthy();
  });

  it('un proyecto sin hitos, RAID, pruebas ni beneficios lo dice en cada bloque', () => {
    show([portfolioProject('P-031')], 'P-031');
    expect(within(panel('Hitos')).getByText('Este proyecto no tiene hitos.')).toBeTruthy();
    expect(within(panel('RAID')).getByText('Sin elementos en el RAID.')).toBeTruthy();
    expect(within(panel('Pruebas por severidad')).getByText(/no tiene pruebas registradas/)).toBeTruthy();
    expect(within(panel('Beneficios')).getByText(/no tiene beneficios registrados/)).toBeTruthy();
    expect(within(panel('Beneficios')).getByText('sin medir')).toBeTruthy();
  });
});

describe('T117: encabezado, avisos y solo lectura', () => {
  it('el encabezado trae ID, nombre, salud, nivel, estado, gerente, fase, tipo, archivo y fechas', () => {
    show([scada], 'P-014');
    const head = screen.getByRole('heading', { level: 2, name: /P-014\s*Modernización SCADA Planta Umaña/ });
    const wrap = head.parentElement as HTMLElement;
    expect(within(wrap).getByText('Estratégico')).toBeTruthy();
    expect(within(wrap).getByText('Activo')).toBeTruthy();
    expect(within(wrap).getByText('Lucía Andino')).toBeTruthy();
    expect(within(wrap).getByText('Planificación')).toBeTruthy();
    expect(within(wrap).getByText('Infraestructura OT')).toBeTruthy();
    expect(within(wrap).getByText('Archivo: equipo.xlsx')).toBeTruthy();
    expect(within(wrap).getByText('6 jul 2026 a 26 feb 2027')).toBeTruthy();
  });

  it('un proyecto cerrado muestra «Cerrado» con glifo en vez de la salud', () => {
    const closed = portfolioProject('P-040', { general: { status: 'Cerrado' } });
    const { container } = show([closed], 'P-040');
    const pill = container.querySelector('.prj-head .pill') as HTMLElement;
    expect(pill.textContent).toBe('Cerrado');
    expect(pill.querySelector('svg.ico')).not.toBeNull();
  });

  it('sin clasificar y sin fechas: avisa, sin nivel ni matriz de PC y con las señales que sí se calculan', () => {
    const p = portfolioProject('P-041', {
      general: { startDate: null, plannedEndDate: null },
      warnings: ['La hoja Hitos tiene una fila sin nombre'],
    });
    const row = summarize([p], { cutoff: CUTOFF, filters: NO_FILTERS, includeClosed: true }).rows[0];
    expect(row?.level).toBeNull();
    show([p], 'P-041');
    const nivel = panel(/Nivel de gobierno/);
    expect(within(nivel).getByText('Sin clasificar')).toBeTruthy();
    expect(within(nivel).getByText(new RegExp(row?.unclassifiedReason as string))).toBeTruthy();
    expect(within(nivel).queryByRole('img', { name: /Puntaje ponderado/ })).toBeNull();
    expect(screen.getByText('Sin fechas de inicio y fin')).toBeTruthy();
    expect(document.querySelector('.prj-head .tag')?.textContent).toBe('Sin clasificar');
    expect(
      within(panel(/Ruta de Puntos de Control/)).getByText(
        /Sin clasificar: no hay matriz de Puntos de Control/,
      ),
    ).toBeTruthy();
    expect(within(panel(/Salud: la peor/)).getAllByRole('listitem')).toHaveLength(4);
    expect(screen.getByText('La hoja Hitos tiene una fila sin nombre')).toBeTruthy();
  });

  it('una señal que no se pudo calcular se ve como «Sin calcular» con su motivo', () => {
    const p = portfolioProject('P-042', { general: { executedBudgetUsd: null } });
    show([p], 'P-042');
    const li = within(panel(/Salud: la peor/))
      .getAllByRole('listitem')
      .find((x) => within(x).queryByText('Presupuesto') !== null) as HTMLElement;
    expect(within(li).getByText('Sin calcular')).toBeTruthy();
    expect(within(li).getByText(/no calculada: falta presupuesto ejecutado/)).toBeTruthy();
  });

  it('es solo lectura: ni botones ni campos', () => {
    show([scada], 'P-014');
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.queryAllByRole('textbox')).toHaveLength(0);
    expect(screen.queryAllByRole('combobox')).toHaveLength(0);
  });

  it('no deja violaciones de accesibilidad (axe), con datos completos y sin clasificar', async () => {
    const { container, unmount } = show([scada], 'P-014');
    await expectNoViolations(container);
    unmount();
    const sin = show([portfolioProject('P-043', { general: { startDate: null } })], 'P-043');
    await expectNoViolations(sin.container);
    sin.unmount();
    const vacio = show([], null);
    await expectNoViolations(vacio.container);
  });
});

describe('T450: ficha «Transferencia y cierre» de solo lectura (D-11; CT-25, CT-26)', () => {
  const OK: Verdict = { ok: true, text: 'SÍ: se puede firmar (con pendientes registrados)', reasons: [] };
  const NO: Verdict = { ok: false, text: 'NO todavía', reasons: ['Faltan 6 puntos críticos por cumplir'] };
  const digest: TransferDigest = {
    ...transferDigestOf(newTransfer()),
    packagePct: 63,
    critical: { active: 20, done: 14, pending: 6 },
    open: { total: 3, high: 2, medium: 1, low: 0 },
    unmonitored: 2,
    phases: 3,
    phasesSigned: 1,
    signaturesDone: 4,
    contractEnds: ['2027-02-20', '2027-03-15'],
    contractsTotal: 2,
    verdictTransfer: NO,
    verdictFinal: OK,
  };
  const withTransfer = (): PortfolioProject => portfolioProject('P-050', { transferDigest: digest });
  const section = () => screen.getByRole('region', { name: 'Transferencia y cierre' });

  it('con transferencia: «Solo lectura», los dos veredictos con sus motivos y las cifras del Tablero', () => {
    const project = withTransfer();
    show([project], 'P-050', '2027-03-01');
    const row = summarize([project], { cutoff: '2027-03-01', filters: NO_FILTERS, includeClosed: true })
      .rows[0];
    const t = row?.transfer;
    if (t === null || t === undefined) throw new Error('sin fila de transferencia');
    const text = section().textContent ?? '';
    expect(within(section()).getByText('Solo lectura')).toBeTruthy();
    expect(text).toContain(NO.text);
    expect(text).toContain('Faltan 6 puntos críticos por cumplir');
    expect(text).toContain(OK.text);
    expect(text).toContain(`${String(t.packagePct)} %`);
    expect(within(section()).getByText('Críticos pendientes').nextElementSibling?.textContent).toBe(
      String(t.criticalPending),
    );
    expect(within(section()).getByText('Pendientes Altos abiertos').nextElementSibling?.textContent).toBe(
      String(t.openHigh),
    );
    expect(within(section()).getByText('Contratos por vencer').nextElementSibling?.textContent).toBe(
      String(t.dueSoon),
    );
    expect(within(section()).getByText('Contratos vencidos').nextElementSibling?.textContent).toBe(
      String(t.expired),
    );
    expect(within(section()).getByText('Servicios sin monitoreo').nextElementSibling?.textContent).toBe('2');
    expect(within(section()).getByText('Fases firmadas').nextElementSibling?.textContent).toBe('1 de 3');
    expect(within(section()).getByText('Firmas').nextElementSibling?.textContent).toBe('4');
  });

  it('la ficha sigue el corte: los contratos por vencer y vencidos cambian con la fecha de corte', () => {
    show([withTransfer()], 'P-050', '2027-04-01');
    expect(within(section()).getByText('Contratos vencidos').nextElementSibling?.textContent).toBe('2');
    expect(within(section()).getByText('Contratos por vencer').nextElementSibling?.textContent).toBe('0');
  });

  it('no tiene ningún control: ni botones, ni campos, ni enlaces', () => {
    show([withTransfer()], 'P-050');
    expect(within(section()).queryAllByRole('button')).toHaveLength(0);
    expect(within(section()).queryAllByRole('link')).toHaveLength(0);
    expect(within(section()).queryAllByRole('textbox')).toHaveLength(0);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('sin transferencia: «Sin transferencia guardada.»', () => {
    show([portfolioProject('P-051')], 'P-051');
    expect(within(section()).getByText('Sin transferencia guardada.')).toBeTruthy();
  });

  it('CT-25: con la transferencia ilegible, la ficha dice el motivo en español', () => {
    const issue = 'La transferencia de esta copia no se puede leer: el campo «points» no es válido.';
    show([portfolioProject('P-052', { transferIssue: issue })], 'P-052');
    expect(within(section()).getByText(issue)).toBeTruthy();
    expect(within(section()).queryByText('Sin transferencia guardada.')).toBeNull();
  });

  it('CT-26: 0 violaciones de axe en los tres estados', async () => {
    for (const project of [
      withTransfer(),
      portfolioProject('P-051'),
      portfolioProject('P-052', { transferIssue: 'La transferencia no se puede leer.' }),
    ]) {
      const { container, unmount } = show([project], project.key);
      await expectNoViolations(container);
      unmount();
    }
  });
});
