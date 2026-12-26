import { classify, type ClassificationInput, type Classification } from './classify';
import { formatDecimal } from './format';
import { ANNEX_A_PARAMS, type Rating, type TeamParams } from './types';

type Ten = [Rating, Rating, Rating, Rating, Rating, Rating, Rating, Rating, Rating, Rating];

// Presupuesto y fechas que dan cada puntaje con el Anexo A (para casos dados ya convertidos, como el Anexo B).
const BUDGET_FOR: Record<number, number> = { 1: 40_000, 2: 100_000, 3: 300_000, 4: 1_000_000, 5: 3_000_000 };
const END_FOR: Record<number, string> = {
  1: '2027-02-15', // 42 días → 1,4 meses
  2: '2027-04-04', // 90 días → 3,0
  3: '2027-07-03', // 180 días → 6,0
  4: '2027-12-30', // 360 días → 12,0
  5: '2028-07-02', // 545 días → 18,2
};

/** Factores en el orden del Anexo B; anclas en orden Ciber, OT, Reg., Cont. */
function input(factors: Ten, anchors: [Rating, Rating, Rating, Rating]): ClassificationInput {
  const [impact, budget, tech, duration, impl, deps, crit, areas, vendors, residual] = factors;
  return {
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
    anchors: { cyber: anchors[0], ot: anchors[1], regulatory: anchors[2], continuity: anchors[3] },
    // Los casos del Anexo B dan el puntaje ya hecho: van en modo forzado (el valor manual manda).
    techChecklist: null,
    techForced: true,
    approvedBudgetUsd: budget === null ? null : (BUDGET_FOR[budget] ?? null),
    startDate: '2027-01-04',
    plannedEndDate: duration === null ? null : (END_FOR[duration] ?? null),
  };
}

function expectClassified(c: Classification) {
  if (c.kind !== 'classified') throw new Error(`esperaba clasificado, llegó: ${c.reason}`);
  return c;
}

describe('classify — nivel de gobierno', () => {
  it('CA-02: 40.000 USD y 1,4 meses dan Presupuesto 1 y Duración 1; todo en 1 → Simple por puntaje (1,00)', () => {
    const c = expectClassified(classify(input([1, 1, 1, 1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1]), ANNEX_A_PARAMS));
    expect(c.budgetScore).toBe(1);
    expect(c.durationMonths).toBe(1.4);
    expect(c.durationScore).toBe(1);
    expect(c.weightedScore).toBe(1);
    expect(c.level).toBe('Simple');
    expect(c.decidedBy).toBe('score');
    expect(c.reason).toBe('Lo define el puntaje ponderado (1,00)');
  });

  it.each([
    [
      'Firmware de switches en oficina',
      [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      [1, 1, 1, 1],
      1.0,
      'Simple',
      'Simple',
      'score',
    ],
    [
      'Aplicación con proveedor nuevo',
      [3, 2, 3, 2, 3, 2, 3, 3, 4, 2],
      [2, 1, 1, 2],
      2.71,
      'Estándar',
      'Estándar',
      'score',
    ],
    [
      'Modernización SCADA Planta Umaña',
      [4, 3, 4, 3, 3, 3, 4, 3, 3, 3],
      [4, 4, 2, 3],
      3.37,
      'Estándar',
      'Estratégico',
      'ot',
    ],
    [
      'Migración del ERP corporativo',
      [5, 5, 4, 4, 5, 4, 5, 5, 4, 3],
      [3, 1, 3, 4],
      4.5,
      'Estratégico',
      'Estratégico',
      'score',
    ],
  ] as const)('CA-03: caso del Anexo B «%s»', (_name, factors, anchors, score, byScore, level, decidedBy) => {
    const c = expectClassified(classify(input([...factors], [...anchors]), ANNEX_A_PARAMS));
    expect(c.weightedScore).toBe(score);
    expect(c.levelByScore).toBe(byScore);
    expect(c.level).toBe(level);
    expect(c.decidedBy).toBe(decidedBy);
  });

  it('CA-03: el ERP da Estándar por anclas y Estratégico por puntaje; SCADA lo eleva Impacto OT', () => {
    const erp = expectClassified(
      classify(input([5, 5, 4, 4, 5, 4, 5, 5, 4, 3], [3, 1, 3, 4]), ANNEX_A_PARAMS),
    );
    expect(erp.levelByAnchors).toBe('Estándar');
    const scada = expectClassified(
      classify(input([4, 3, 4, 3, 3, 3, 4, 3, 3, 3], [4, 4, 2, 3]), ANNEX_A_PARAMS),
    );
    expect(scada.reason).toBe('Lo eleva el ancla Impacto OT (el puntaje ponderado 3,37 da Estándar)');
  });

  it('CA-04: 150.000 USD exactos → Presupuesto 2; 150.001 USD → 3', () => {
    const base = input([1, 1, 1, 1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1]);
    expect(
      expectClassified(classify({ ...base, approvedBudgetUsd: 150_000 }, ANNEX_A_PARAMS)).budgetScore,
    ).toBe(2);
    expect(
      expectClassified(classify({ ...base, approvedBudgetUsd: 150_001 }, ANNEX_A_PARAMS)).budgetScore,
    ).toBe(3);
  });

  it('CA-04: los cortes de Duración y de Presupuesto caen en el puntaje menor', () => {
    const base = input([1, 1, 1, 1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1]);
    // 2027-01-04 + 60 días = 2027-03-05 → 2,0 meses → puntaje 1; + 63 días → 2,1 → puntaje 2
    expect(
      expectClassified(classify({ ...base, plannedEndDate: '2027-03-05' }, ANNEX_A_PARAMS)).durationScore,
    ).toBe(1);
    expect(
      expectClassified(classify({ ...base, plannedEndDate: '2027-03-08' }, ANNEX_A_PARAMS)).durationScore,
    ).toBe(2);
    // 61 días = 2,03 meses → se redondea a 2,0 antes de puntuar → puntaje 1 (el spec: «a un decimal»).
    expect(
      expectClassified(classify({ ...base, plannedEndDate: '2027-03-06' }, ANNEX_A_PARAMS)).durationScore,
    ).toBe(1);
    expect(
      expectClassified(classify({ ...base, approvedBudgetUsd: 2_000_000 }, ANNEX_A_PARAMS)).budgetScore,
    ).toBe(4);
    expect(
      expectClassified(classify({ ...base, approvedBudgetUsd: 2_000_001 }, ANNEX_A_PARAMS)).budgetScore,
    ).toBe(5);
  });

  it('CA-04: meses = días ÷ 30 a un decimal (44 días → 1,5)', () => {
    const base = input([1, 1, 1, 1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1]);
    expect(
      expectClassified(classify({ ...base, plannedEndDate: '2027-02-17' }, ANNEX_A_PARAMS)).durationMonths,
    ).toBe(1.5);
  });

  it('CA-05: con 9 de 10 factores, «Sin clasificar» nombra el que falta', () => {
    const c = classify(input([3, 2, 3, 2, 3, null, 3, 3, 4, 2], [2, 1, 1, 2]), ANNEX_A_PARAMS);
    expect(c).toEqual({
      kind: 'unclassified',
      missing: ['dependencies'],
      reason: 'Sin clasificar: falta Dependencias',
    });
  });

  it('CA-05: sin presupuesto ni fecha fin, nombra los dos', () => {
    const c = classify(input([3, null, 3, null, 3, 2, 3, 3, 4, 2], [2, 1, 1, 2]), ANNEX_A_PARAMS);
    expect(c.kind).toBe('unclassified');
    expect(c.kind === 'unclassified' && c.missing).toEqual(['budget', 'plannedEndDate']);
    expect(c.reason).toBe('Sin clasificar: falta Presupuesto aprobado y Fin planificado del proyecto');
  });

  it('CA-05: pesos que no suman 100 → «Sin clasificar» con aviso y sin nivel', () => {
    const params: TeamParams = {
      ...ANNEX_A_PARAMS,
      weights: { ...ANNEX_A_PARAMS.weights, businessImpact: 20 },
    };
    const c = classify(input([1, 1, 1, 1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1]), params);
    expect(c).toEqual({
      kind: 'unclassified',
      missing: ['weights'],
      reason: 'Sin clasificar: los pesos de los factores suman 105 %, no 100 %',
    });
  });

  it('CA-22: puntaje 2,0 con Impacto OT = 4 y otras anclas vacías → Estratégico por Impacto OT', () => {
    const c = expectClassified(
      classify(input([2, 2, 2, 2, 2, 2, 2, 2, 2, 2], [null, 4, null, null]), ANNEX_A_PARAMS),
    );
    expect(c.weightedScore).toBe(2);
    expect(c.levelByScore).toBe('Simple');
    expect(c.level).toBe('Estratégico');
    expect(c.decidedBy).toBe('ot');
  });

  it('CA-22: con las cuatro anclas vacías → «Sin clasificar»', () => {
    const c = classify(input([2, 2, 2, 2, 2, 2, 2, 2, 2, 2], [null, null, null, null]), ANNEX_A_PARAMS);
    expect(c).toEqual({
      kind: 'unclassified',
      missing: ['anchors'],
      reason: 'Sin clasificar: falta calificar al menos un ancla',
    });
  });

  it('CA-22: reglas de cada ancla (regulatorio nunca da Estratégico; ancla vacía no eleva)', () => {
    const ones: Ten = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
    const lvl = (a: [Rating, Rating, Rating, Rating]) =>
      expectClassified(classify(input(ones, a), ANNEX_A_PARAMS));
    expect(lvl([5, null, null, null]).level).toBe('Estratégico');
    expect(lvl([4, null, null, null]).level).toBe('Estándar');
    expect(lvl([3, null, null, null]).level).toBe('Simple');
    expect(lvl([null, 3, null, null]).level).toBe('Estándar');
    expect(lvl([null, 5, null, null]).level).toBe('Estratégico');
    expect(lvl([null, null, 5, null]).level).toBe('Estándar');
    expect(lvl([null, null, 3, null]).level).toBe('Simple');
    expect(lvl([null, null, null, 5]).level).toBe('Estratégico');
    expect(lvl([null, null, null, 4]).level).toBe('Estándar');
    expect(lvl([null, null, null, 3]).level).toBe('Simple');
    expect(lvl([null, null, null, 3]).levelByAnchors).toBe('Simple');
  });

  it('CA-22: el corte de puntaje 2,5 y 3,8 cae en el nivel mayor (≥)', () => {
    // pesos 15/12/12/10/10/10/10/8/8/5 con factores que suman exactamente 250 y 380
    const at250 = expectClassified(
      classify(input([3, 3, 2, 3, 2, 2, 2, 3, 2, 3], [1, 1, 1, 1]), ANNEX_A_PARAMS),
    );
    expect(at250.weightedScore).toBe(2.5);
    expect(at250.levelByScore).toBe('Estándar');
    const at380 = expectClassified(
      classify(input([5, 3, 4, 3, 4, 3, 4, 4, 3, 3], [1, 1, 1, 1]), {
        ...ANNEX_A_PARAMS,
        weights: { ...ANNEX_A_PARAMS.weights, businessImpact: 20, vendorCount: 3 },
      }),
    );
    expect(at380.weightedScore).toBe(3.8);
    expect(at380.levelByScore).toBe('Estratégico');
  });
});

describe('formatDecimal', () => {
  it('usa coma decimal y punto de miles', () => {
    expect(formatDecimal(3.37, 2)).toBe('3,37');
    expect(formatDecimal(1, 2)).toBe('1,00');
    expect(formatDecimal(420000, 0)).toBe('420.000');
    expect(formatDecimal(-1234.5, 1)).toBe('-1.234,5');
  });
});

describe('classify — Complejidad tecnológica con lista de verificación', () => {
  const base = (): ClassificationInput => input([3, 3, 3, 3, 3, 3, 3, 3, 3, 3], [1, 1, 1, 1]);

  it('automático: el puntaje sale de la lista, aunque haya un valor manual guardado', () => {
    const withList = (marked: number): ClassificationInput => ({
      ...base(),
      techForced: false,
      techChecklist: [0, 1, 2, 3, 4, 5].map(
        (i) => i < marked,
      ) as unknown as ClassificationInput['techChecklist'],
    });
    const none = expectClassified(classify(withList(0), ANNEX_A_PARAMS));
    const four = expectClassified(classify(withList(4), ANNEX_A_PARAMS));
    // Los otros nueve factores valen 3: solo cambia Complejidad tecnológica (peso 12 %): 1 → 3,00 - 0,24.
    expect(none.weightedScore).toBe(2.76);
    expect(four.weightedScore).toBe(3.24);
  });

  it('automático sin lista: falta evaluar y el proyecto queda sin clasificar', () => {
    const c = classify({ ...base(), techForced: false, techChecklist: null }, ANNEX_A_PARAMS);
    expect(c.kind).toBe('unclassified');
    if (c.kind === 'unclassified') {
      expect(c.missing).toEqual(['techComplexity']);
      expect(c.reason).toBe('Sin clasificar: falta Complejidad tecnológica');
    }
  });

  it('forzado: manda el valor manual, aunque la lista diga otra cosa', () => {
    const forced = expectClassified(
      classify(
        { ...base(), techForced: true, techChecklist: [true, true, true, true, true, true] },
        ANNEX_A_PARAMS,
      ),
    );
    expect(forced.weightedScore).toBe(3);
  });

  it('forzado sin valor manual: falta Complejidad tecnológica', () => {
    const b = base();
    const c = classify(
      { ...b, techForced: true, factors: { ...b.factors, techComplexity: null } },
      ANNEX_A_PARAMS,
    );
    expect(c.kind).toBe('unclassified');
  });
});
