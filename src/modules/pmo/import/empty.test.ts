import type { ClassificationData, ControlPointRecord } from '../model';
import {
  bookApprover,
  isBlank,
  isControlPointEmpty,
  isEmptyControlPointField,
  isEmptyGeneral,
  isEmptyRating,
  isTechGroupEmpty,
  sameValue,
} from './empty';

// T206 — «vacío» por campo y «mismo valor» (página importacion-excel.md §1 y §3; plan §4.2). AC4, AC5, EDGE-2.

const emptyPoint = (n: ControlPointRecord['n']): ControlPointRecord => ({
  n,
  plannedDate: null,
  actualDate: null,
  decision: 'Pendiente',
  approver: null,
  cyberOtConformity: 'No aplica',
  notes: null,
});

const classification = (over: Partial<ClassificationData> = {}): ClassificationData => ({
  factors: {
    businessImpact: null,
    techComplexity: null,
    implementationComplexity: null,
    dependencies: null,
    operationalCriticality: null,
    areasInvolved: null,
    vendorCount: null,
    residualRisk: null,
  },
  techChecklist: null,
  techForced: false,
  anchors: { cyber: null, ot: null, regulatory: null, continuity: null },
  ...over,
});

describe('AC4 — «vacío» en Datos generales', () => {
  it('un texto `null` o en blanco está vacío; con texto no', () => {
    expect(isEmptyGeneral('sponsor', null)).toBe(true);
    expect(isEmptyGeneral('sponsor', '   ')).toBe(true);
    expect(isEmptyGeneral('sponsor', 'Ana Pérez')).toBe(false);
  });

  it('0 en presupuesto o avance es un valor, no vacío', () => {
    expect(isEmptyGeneral('approvedBudgetUsd', 0)).toBe(false);
    expect(isEmptyGeneral('executedBudgetUsd', 0)).toBe(false);
    expect(isEmptyGeneral('scheduleProgressPct', 0)).toBe(false);
    expect(isEmptyGeneral('approvedBudgetUsd', null)).toBe(true);
  });

  it('`Activo` no es vacío (precisión d); solo `null` lo es', () => {
    expect(isEmptyGeneral('status', 'Activo')).toBe(false);
    expect(isEmptyGeneral('status', 'Cerrado')).toBe(false);
    expect(isEmptyGeneral('status', null)).toBe(true);
  });

  it('el nombre nunca está vacío: no se llena', () => {
    expect(isEmptyGeneral('name', '')).toBe(false);
    expect(isEmptyGeneral('name', 'Proyecto')).toBe(false);
  });
});

describe('AC4 — «vacío» en Clasificación', () => {
  it('una calificación vacía es `null`', () => {
    expect(isEmptyRating(null)).toBe(true);
    expect(isEmptyRating(3)).toBe(false);
  });

  it('el grupo de complejidad tecnológica está vacío solo con los tres en null / false / null', () => {
    expect(isTechGroupEmpty(classification())).toBe(true);
    expect(isTechGroupEmpty(classification({ techForced: true }))).toBe(false);
    expect(
      isTechGroupEmpty(classification({ techChecklist: [false, false, false, false, false, false] })),
    ).toBe(false);
    const rated = classification();
    rated.factors.techComplexity = 2;
    expect(isTechGroupEmpty(rated)).toBe(false);
  });
});

describe('AC4 — «vacío» en Puntos de Control (precisión a, L-10)', () => {
  it('decisión `Pendiente` y conformidad `No aplica` son vacías', () => {
    expect(isEmptyControlPointField('decision', 'Pendiente')).toBe(true);
    expect(isEmptyControlPointField('decision', 'Aprobar')).toBe(false);
    expect(isEmptyControlPointField('cyberOtConformity', 'No aplica')).toBe(true);
    expect(isEmptyControlPointField('cyberOtConformity', 'Pendiente')).toBe(false);
  });

  it('fechas, aprobador y notas: vacíos si son null o en blanco', () => {
    expect(isEmptyControlPointField('plannedDate', null)).toBe(true);
    expect(isEmptyControlPointField('actualDate', '2027-01-05')).toBe(false);
    expect(isEmptyControlPointField('notes', ' ')).toBe(true);
    expect(isEmptyControlPointField('approver', 'Ana Pérez')).toBe(false);
  });

  it('una casilla sin ningún campo capturado está vacía; con uno solo, no', () => {
    expect(isControlPointEmpty(emptyPoint(3))).toBe(true);
    expect(isControlPointEmpty({ ...emptyPoint(3), plannedDate: '2027-02-01' })).toBe(false);
    expect(isControlPointEmpty({ ...emptyPoint(3), cyberOtConformity: 'Pendiente' })).toBe(false);
  });
});

describe('AC4 — aprobador sugerido = no capturado (precisión b)', () => {
  it('PC3 «Patrocinador + Comité Directivo» y « patrocinador » cuentan como no capturados', () => {
    expect(bookApprover(3, 'Patrocinador + Comité Directivo')).toBeNull();
    expect(bookApprover(3, ' patrocinador ')).toBeNull();
    expect(bookApprover(5, 'Operaciones + Patrocinador + Comité Directivo')).toBeNull();
    expect(bookApprover(1, 'PATROCINADOR + TI')).toBeNull();
  });

  it('un nombre real sí es capturado, y el sugerido de otro PC también', () => {
    expect(bookApprover(3, 'Ana Pérez')).toBe('Ana Pérez');
    // «Patrocinador + TI» es sugerido en PC1, no en PC3.
    expect(bookApprover(3, 'Patrocinador + TI')).toBe('Patrocinador + TI');
    expect(bookApprover(3, null)).toBeNull();
    expect(bookApprover(3, '  ')).toBeNull();
  });
});

describe('AC5 — «mismo valor»', () => {
  it('texto recortado en los bordes, distinguiendo mayúsculas; `null` ≡ vacío', () => {
    expect(sameValue(' Hito ', 'Hito')).toBe(true);
    expect(sameValue('Hito', 'hito')).toBe(false);
    expect(sameValue(null, '')).toBe(true);
    expect(sameValue(null, 'algo')).toBe(false);
  });

  it('números y fechas exactos; listas casilla a casilla', () => {
    expect(sameValue(0, 0)).toBe(true);
    expect(sameValue(0, null)).toBe(false);
    expect(sameValue(420_000, 420_000.5)).toBe(false);
    expect(sameValue('2027-01-04', '2027-01-04')).toBe(true);
    expect(sameValue([true, false], [true, false])).toBe(true);
    expect(sameValue([true, false], [true, true])).toBe(false);
    expect(sameValue(true, false)).toBe(false);
  });

  it('0 y -0 son el mismo valor (un -0 del libro no aparece como «Distinto»)', () => {
    expect(sameValue(0, -0)).toBe(true);
    expect(sameValue(-0, 0)).toBe(true);
    expect(sameValue([0], [-0])).toBe(true);
  });

  it('isBlank: null, undefined y texto en blanco', () => {
    expect(isBlank(null)).toBe(true);
    expect(isBlank(undefined)).toBe(true);
    expect(isBlank('  ')).toBe(true);
    expect(isBlank(0)).toBe(false);
    expect(isBlank(false)).toBe(false);
  });
});
