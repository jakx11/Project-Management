import { classify, type ClassificationInput } from './classify';
import { levelChangeNotice } from './level-change';
import { ANNEX_A_PARAMS, type TeamParams } from './types';

// Factores 5,3,4,3,4,3,4,4,3,3 (orden del Anexo B): Presupuesto 3 = 300.000 USD, Duración 3 = 6,0 meses.
const project: ClassificationInput = {
  factors: {
    businessImpact: 5,
    techComplexity: 4,
    implementationComplexity: 4,
    dependencies: 3,
    operationalCriticality: 4,
    areasInvolved: 4,
    vendorCount: 3,
    residualRisk: 3,
  },
  techChecklist: null,
  techForced: true,
  anchors: { cyber: 1, ot: 1, regulatory: 1, continuity: 1 },
  approvedBudgetUsd: 300_000,
  startDate: '2027-01-04',
  plannedEndDate: '2027-07-03',
};

const teamParams: TeamParams = {
  ...ANNEX_A_PARAMS,
  weights: { ...ANNEX_A_PARAMS.weights, businessImpact: 20, vendorCount: 3 },
};

describe('levelChangeNotice — aviso de cambio de nivel por parámetros', () => {
  it('CA-27: 3,70 Estándar con el Anexo A → 3,80 Estratégico con Impacto 20 % y Proveedores 3 %, con el aviso exacto', () => {
    const before = classify(project, ANNEX_A_PARAMS);
    expect(before.kind === 'classified' && [before.weightedScore, before.level]).toEqual([3.7, 'Estándar']);

    const after = classify(project, teamParams);
    expect(after.kind === 'classified' && [after.weightedScore, after.level]).toEqual([3.8, 'Estratégico']);

    const notice = levelChangeNotice(
      { paramsUsed: ANNEX_A_PARAMS, lastLevel: 'Estándar', weightedScore: 3.7 },
      after,
    );
    expect(notice).toBe('El nivel pasó de Estándar a Estratégico por cambio de parámetros');
  });

  it('CA-27: si el nivel no cambia, no hay aviso', () => {
    const same = classify(project, ANNEX_A_PARAMS);
    expect(
      levelChangeNotice({ paramsUsed: teamParams, lastLevel: 'Estándar', weightedScore: 3.8 }, same),
    ).toBeNull();
  });

  it('CA-27: si antes no tenía nivel, no hay aviso', () => {
    const now = classify(project, ANNEX_A_PARAMS);
    expect(
      levelChangeNotice({ paramsUsed: ANNEX_A_PARAMS, lastLevel: null, weightedScore: null }, now),
    ).toBeNull();
  });

  it('CA-27: si los nuevos parámetros dejan el proyecto sin clasificar, lo dice', () => {
    const broken: TeamParams = {
      ...ANNEX_A_PARAMS,
      weights: { ...ANNEX_A_PARAMS.weights, residualRisk: 10 },
    };
    const now = classify(project, broken);
    expect(
      levelChangeNotice({ paramsUsed: ANNEX_A_PARAMS, lastLevel: 'Estándar', weightedScore: 3.7 }, now),
    ).toBe('El nivel pasó de Estándar a Sin clasificar por cambio de parámetros');
  });
});
