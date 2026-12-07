import type { BenefitType } from './benefits';
import {
  ALL_APPROVED_MESSAGE,
  COMMITTEE_SUFFIX,
  controlPoints,
  nextControlPoint,
  suggestedApproversFor,
  VETO_MESSAGE,
  type ControlPointDecision,
  type ControlPointNumber,
} from './control-points';
import type { AnchorName, Level, Rating } from './types';

const anchors = (
  cyber: Rating,
  ot: Rating,
  regulatory: Rating,
  continuity: Rating,
): Record<AnchorName, Rating> => ({
  cyber,
  ot,
  regulatory,
  continuity,
});
const NO_ANCHORS = anchors(1, 1, 1, 1);
const benefits = (...types: BenefitType[]) => types.map((type) => ({ type }));
const byN = (points: ReturnType<typeof controlPoints>, n: number) => {
  const p = points.find((x) => x.n === n);
  if (!p) throw new Error(`falta PC${n}`);
  return p;
};
const decisions = (
  approved: number[],
  rest: Partial<Record<number, Partial<ControlPointDecision>>> = {},
): ControlPointDecision[] =>
  [1, 2, 3, 4, 5, 6, 7].map((n) => ({
    n,
    plannedDate: null,
    decision: approved.includes(n) ? 'Aprobar' : 'Pendiente',
    cyberOtConformity: 'No aplica',
    ...rest[n],
  }));

describe('controlPoints — matriz de Puntos de Control', () => {
  it('devuelve los 7 PC con su fase y nombre PULSE', () => {
    const points = controlPoints('Estándar', NO_ANCHORS, []);
    expect(points.map((p) => `${p.n} ${p.phase} · ${p.name}`)).toEqual([
      '1 Descubrimiento · PC1 Listo para el kickoff',
      '2 Inicio · PC2 Listo para iniciar la planificación',
      '3 Planificación · PC3 Listo para Ejecutar',
      '4 Ejecución · PC4 Listo para Desplegar',
      '5 Despliegue · PC5 Listo para Operar',
      '6 Cierre · PC6 Listo para Cerrar',
      '7 Realización de Beneficios · PC7 Beneficios Confirmados',
    ]);
  });

  it('CA-06: Estándar sin anclas activas → PC1, PC6, PC7 ágil; PC2-PC5 breve; sin conformidad Ciber/OT', () => {
    const points = controlPoints('Estándar', NO_ANCHORS, []);
    expect(points.map((p) => p.mode)).toEqual(['Ágil', 'Breve', 'Breve', 'Breve', 'Breve', 'Ágil', 'Ágil']);
    expect(points.every((p) => !p.cyberOtVeto)).toBe(true);
    expect(points.every((p) => p.applies)).toBe(true);
  });

  it('CA-06: Simple → los 7 ágil; Estratégico → los 7 formales', () => {
    expect(controlPoints('Simple', NO_ANCHORS, benefits('Ahorro de costos')).map((p) => p.mode)).toEqual(
      Array(7).fill('Ágil'),
    );
    expect(controlPoints('Estratégico', NO_ANCHORS, []).map((p) => p.mode)).toEqual(Array(7).fill('Formal'));
  });

  it('CA-07: Simple con Ciberseguridad = 3 → PC2-PC5 breve con conformidad Ciber/OT y veto', () => {
    const points = controlPoints('Simple', anchors(3, 1, 1, 1), []);
    expect(points.map((p) => p.mode)).toEqual(['Ágil', 'Breve', 'Breve', 'Breve', 'Breve', 'Ágil', 'Ágil']);
    expect(points.map((p) => p.cyberOtVeto)).toEqual([false, true, true, true, true, false, false]);
  });

  it('CA-07: Impacto OT = 3 también activa el ancla; Estratégico con ancla activa sigue formal', () => {
    expect(controlPoints('Simple', anchors(null, 3, null, null), []).map((p) => p.cyberOtVeto)).toEqual([
      false,
      true,
      true,
      true,
      true,
      false,
      false,
    ]);
    const strategic = controlPoints('Estratégico', anchors(4, 1, 1, 1), []);
    expect(strategic.map((p) => p.mode)).toEqual(Array(7).fill('Formal'));
    expect(byN(strategic, 3).cyberOtVeto).toBe(true);
  });

  it('CA-07: Regulatorio o Continuidad en 3 no activan la conformidad Ciber/OT', () => {
    expect(controlPoints('Simple', anchors(1, 1, 3, 3), []).some((p) => p.cyberOtVeto)).toBe(false);
  });

  it('CA-08: Simple sin beneficio en dinero → PC7 «no aplica» con el motivo', () => {
    const pc7 = byN(controlPoints('Simple', NO_ANCHORS, []), 7);
    expect(pc7.applies).toBe(false);
    expect(pc7.notApplicableReason).toBe(
      'No aplica: el proyecto Simple no tiene un beneficio en dinero que medir',
    );
  });

  it('CA-08: en Estándar y Estratégico PC7 aplica aunque no haya beneficio en dinero', () => {
    expect(byN(controlPoints('Estándar', NO_ANCHORS, []), 7).applies).toBe(true);
    expect(byN(controlPoints('Estratégico', NO_ANCHORS, []), 7).applies).toBe(true);
  });

  it('CA-29: Simple con solo Reducción de ineficiencias → PC7 no aplica; con Ahorro de costos, aplica', () => {
    expect(byN(controlPoints('Simple', NO_ANCHORS, benefits('Reducción de ineficiencias')), 7).applies).toBe(
      false,
    );
    const withMoney = byN(
      controlPoints('Simple', NO_ANCHORS, benefits('Reducción de ineficiencias', 'Ahorro de costos')),
      7,
    );
    expect(withMoney.applies).toBe(true);
    expect(withMoney).not.toHaveProperty('notApplicableReason');
  });

  it('regla: aprobadores del Anexo C por nivel', () => {
    const approvers = (level: 'Simple' | 'Estándar' | 'Estratégico') =>
      controlPoints(level, NO_ANCHORS, benefits('Ahorro de costos')).map((p) => p.approvers);
    expect(approvers('Simple')).toEqual([
      'Patrocinador + TI',
      'Patrocinador + TI',
      'Patrocinador',
      'Patrocinador + TI',
      'Operaciones + Patrocinador',
      'Patrocinador',
      'Dueño del Negocio',
    ]);
    expect(approvers('Estándar')).toEqual([
      'Patrocinador + TI',
      'Patrocinador + TI',
      'Patrocinador',
      'Patrocinador + Arquitectura',
      'Operaciones + Patrocinador',
      'Patrocinador + Dueño del Negocio',
      'Dueño del Negocio + Finanzas',
    ]);
    expect(approvers('Estratégico')).toEqual([
      'Patrocinador + TI; Comité informado',
      'Patrocinador + TI + Finanzas',
      'Comité Directivo',
      'Patrocinador + Arquitectura',
      'Operaciones + Patrocinador + Comité',
      'Patrocinador + Dueño del Negocio',
      'Dueño del Negocio + Finanzas; Comité informado',
    ]);
  });

  it('regla: algún ancla en 5 → el Comité Directivo aprueba PC3 y PC5 aunque el nivel no sea Estratégico', () => {
    for (const a of [anchors(1, 1, 5, 1), anchors(1, 1, 1, 5), anchors(5, 1, 1, 1)]) {
      const points = controlPoints('Estándar', a, []);
      expect(byN(points, 3).approvers).toBe('Patrocinador + Comité Directivo');
      expect(byN(points, 5).approvers).toBe('Operaciones + Patrocinador + Comité Directivo');
      expect(byN(points, 4).approvers).toBe('Patrocinador + Arquitectura');
    }
    expect(byN(controlPoints('Simple', anchors(1, 1, 4, 1), []), 3).approvers).toBe('Patrocinador');
    // En Estratégico el Comité ya aprueba: no se duplica.
    const strategic = controlPoints('Estratégico', anchors(5, 1, 1, 1), []);
    expect(byN(strategic, 3).approvers).toBe('Comité Directivo');
    expect(byN(strategic, 5).approvers).toBe('Operaciones + Patrocinador + Comité');
  });
});

describe('suggestedApproversFor — textos que controlPoints() puede escribir como aprobador (T203)', () => {
  const LEVELS: readonly Level[] = ['Simple', 'Estándar', 'Estratégico'];
  const NUMBERS: readonly ControlPointNumber[] = [1, 2, 3, 4, 5, 6, 7];

  it('PC3 trae los tres niveles y la variante con « + Comité Directivo»', () => {
    const pc3 = suggestedApproversFor(3);
    expect(pc3).toContain('Patrocinador');
    expect(pc3).toContain('Comité Directivo');
    expect(pc3).toContain('Patrocinador + Comité Directivo');
  });

  it('la variante con Comité Directivo solo existe en PC3 y PC5', () => {
    expect(suggestedApproversFor(5)).toContain('Operaciones + Patrocinador + Comité Directivo');
    for (const n of [1, 2, 4, 6, 7] as const) {
      expect(suggestedApproversFor(n).some((a) => a.endsWith(COMMITTEE_SUFFIX))).toBe(false);
    }
    expect(COMMITTEE_SUFFIX).toBe(' + Comité Directivo');
  });

  it('cada aprobador posible de controlPoints() (tres niveles, con y sin ancla en 5) está en la lista de su PC', () => {
    for (const level of LEVELS) {
      for (const a of [NO_ANCHORS, anchors(5, 1, 1, 1), anchors(1, 1, 1, 5)]) {
        for (const point of controlPoints(level, a, benefits('Ahorro de costos'))) {
          expect(suggestedApproversFor(point.n)).toContain(point.approvers);
        }
      }
    }
  });

  it('no trae textos repetidos ni de más: exactamente los posibles', () => {
    for (const n of NUMBERS) {
      const possible = new Set<string>();
      for (const level of LEVELS) {
        for (const a of [NO_ANCHORS, anchors(1, 1, 5, 1)]) {
          const point = byN(controlPoints(level, a, []), n);
          possible.add(point.approvers);
        }
      }
      const list = suggestedApproversFor(n);
      expect(new Set(list).size).toBe(list.length);
      expect([...list].sort()).toEqual([...possible].sort());
    }
  });
});

describe('nextControlPoint — próximo Punto de Control', () => {
  it('CA-14: PC1-PC4 aprobados y PC5 pendiente con fecha 2027-01-15 → PC5 con esa fecha', () => {
    const points = controlPoints('Estándar', NO_ANCHORS, []);
    const next = nextControlPoint(points, decisions([1, 2, 3, 4], { 5: { plannedDate: '2027-01-15' } }));
    expect(next).toEqual({
      kind: 'next',
      n: 5,
      name: 'PC5 Listo para Operar',
      plannedDate: '2027-01-15',
      blockedByVeto: false,
    });
  });

  it('CA-14: «Aprobar con condiciones» cuenta como aprobado; «En espera» y «No aprobar» no', () => {
    const points = controlPoints('Estándar', NO_ANCHORS, []);
    const conditional = decisions([1], {
      2: { decision: 'Aprobar con condiciones' },
      3: { decision: 'En espera' },
    });
    expect(nextControlPoint(points, conditional)).toMatchObject({ kind: 'next', n: 3 });
    expect(nextControlPoint(points, decisions([1], { 2: { decision: 'No aprobar' } }))).toMatchObject({
      n: 2,
    });
  });

  it('CA-14: un PC sin fila capturada cuenta como pendiente', () => {
    const points = controlPoints('Estándar', NO_ANCHORS, []);
    expect(nextControlPoint(points, [])).toMatchObject({ kind: 'next', n: 1, plannedDate: null });
  });

  it('CA-21: Simple sin beneficio en dinero, PC1-PC6 aprobados y PC7 no aplica → todos aprobados', () => {
    const points = controlPoints('Simple', NO_ANCHORS, []);
    expect(nextControlPoint(points, decisions([1, 2, 3, 4, 5, 6]))).toEqual({ kind: 'allApproved' });
    expect(ALL_APPROVED_MESSAGE).toBe('Todos los Puntos de Control aplicables aprobados');
  });

  it('CA-21: con PC6 pendiente, el próximo es PC6 (PC7 no aplica y no cuenta)', () => {
    const points = controlPoints('Simple', NO_ANCHORS, []);
    expect(nextControlPoint(points, decisions([1, 2, 3, 4, 5]))).toMatchObject({ kind: 'next', n: 6 });
  });

  it('regla: un PC aprobado con conformidad «Veto» sigue siendo el próximo, bloqueado por veto', () => {
    const points = controlPoints('Simple', anchors(3, 1, 1, 1), []);
    const next = nextControlPoint(
      points,
      decisions([1, 2, 3], { 2: { cyberOtConformity: 'Veto', plannedDate: '2027-02-01' } }),
    );
    expect(next).toEqual({
      kind: 'next',
      n: 2,
      name: 'PC2 Listo para iniciar la planificación',
      plannedDate: '2027-02-01',
      blockedByVeto: true,
    });
    expect(VETO_MESSAGE).toBe('Bloqueado por veto Ciber/OT');
  });
});
