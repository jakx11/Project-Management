import { describe, expect, it } from 'vitest';
import type { Project } from '../model';
import { emptySchedule } from '../schedule/types';
import { sampleProject } from '../portfolio/test-fixtures';
import { sameProjectData } from './test-compare';

// El comparador de §5 (deshacer y round-trip): siete secciones con igualdad profunda y orden de filas; ignora lo
// que no es dato capturado; solo acepta las diferencias (a)–(c) cuando se piden.

function project(id = 'P-001'): Project {
  // Mismo nombre para cualquier ID: solo el ID difiere entre proyecto('P-001') y proyecto('P-002').
  const sample = sampleProject('P-001');
  const rows = {
    general: sample.general,
    classification: sample.classification,
    controlPoints: sample.controlPoints,
    milestones: sample.milestones,
    raid: sample.raid,
    tests: sample.tests,
    benefits: sample.benefits,
    schedule: emptySchedule(),
    transfer: null,
    plant: null,
  };
  return {
    id,
    ...structuredClone(rows),
    publicationStatus: 'Publicado',
    lastPublishedAt: '2027-01-01T00:00:00Z',
    paramsSnapshot: null,
    lastLevel: 'Estándar',
    createdAt: '2027-01-01T00:00:00Z',
    updatedAt: '2027-01-01T00:00:00Z',
  };
}

describe('sameProjectData (§5)', () => {
  it('iguales en las siete secciones → equal, aunque difieran fechas, publicación, instantánea y nivel', () => {
    const a = project();
    const b: Project = {
      ...project(),
      publicationStatus: 'Pendiente de publicar',
      lastPublishedAt: null,
      paramsSnapshot: null,
      lastLevel: null,
      createdAt: 'otra',
      updatedAt: 'otra',
    };
    expect(sameProjectData(a, b)).toEqual({ equal: true, differences: [] });
  });

  it('cualquier campo distinto de cualquier sección hace fallar y nombra la ruta', () => {
    const b = project();
    b.general.phase = 'Cierre';
    b.raid[0] = { ...b.raid[0], owner: 'Otro' } as Project['raid'][number];
    b.classification.anchors.cyber = 5;
    const result = sameProjectData(project(), b);
    expect(result.equal).toBe(false);
    expect(result.differences).toEqual([
      'general.phase: "Ejecución" ≠ "Cierre"',
      'classification.anchors.cyber: 2 ≠ 5',
      'raid[0].owner: "Gerente Uno" ≠ "Otro"',
    ]);
  });

  it('el orden de las filas cuenta, y una fila de más o de menos también', () => {
    const b = project();
    b.milestones.reverse();
    expect(sameProjectData(project(), b).equal).toBe(false);
    const c = project();
    c.tests.pop();
    expect(sameProjectData(project(), c).differences).toContain('tests.length: 2 ≠ 1');
  });

  it('el ID cuenta salvo con ignoreId (round-trip con «newId»)', () => {
    expect(sameProjectData(project('P-001'), project('P-002')).differences).toEqual([
      'id: "P-001" ≠ "P-002"',
    ]);
    expect(sameProjectData(project('P-001'), project('P-002'), { ignoreId: true }).equal).toBe(true);
  });

  it('(a) aprobador sugerido = null solo se acepta con «approverSuggested»; otro aprobador nunca', () => {
    const a = project();
    a.controlPoints[0] = {
      ...a.controlPoints[0],
      approver: 'Patrocinador + TI',
    } as Project['controlPoints'][number];
    const b = project();
    b.controlPoints[0] = { ...b.controlPoints[0], approver: null } as Project['controlPoints'][number];
    expect(sameProjectData(a, b).equal).toBe(false);
    expect(sameProjectData(a, b, { accept: ['approverSuggested'] }).equal).toBe(true);
    const c = project();
    c.controlPoints[0] = { ...c.controlPoints[0], approver: 'Ana Pérez' } as Project['controlPoints'][number];
    expect(sameProjectData(c, b, { accept: ['approverSuggested'] }).equal).toBe(false);
  });

  it('(b) un techForced igual a la lista que vuelve como no forzado solo se acepta con «techForcedEqualsDerived»', () => {
    const a = project();
    // Dos marcadas → 3 (1 + n); forzado a 3 = igual a lo derivado.
    a.classification = {
      ...a.classification,
      techChecklist: [true, true, false, false, false, false],
      techForced: true,
      factors: { ...a.classification.factors, techComplexity: 3 },
    };
    const b = project();
    b.classification = {
      ...b.classification,
      techChecklist: [true, true, false, false, false, false],
      techForced: false,
      factors: { ...b.classification.factors, techComplexity: null },
    };
    expect(sameProjectData(a, b).equal).toBe(false);
    expect(sameProjectData(a, b, { accept: ['techForcedEqualsDerived'] }).equal).toBe(true);
    // Forzado a 4 con lista que da 3: la marca sí importa.
    const c = structuredClone(a);
    c.classification.factors.techComplexity = 4;
    expect(sameProjectData(c, b, { accept: ['techForcedEqualsDerived'] }).equal).toBe(false);
  });

  it('(c) el «Estado del beneficio» libre solo se acepta con «benefitStatusFree», y solo ese campo', () => {
    const a = project();
    const b = project();
    b.benefits[0] = { ...b.benefits[0], status: 'Logrado' } as Project['benefits'][number];
    expect(sameProjectData(a, b).equal).toBe(false);
    expect(sameProjectData(a, b, { accept: ['benefitStatusFree'] }).equal).toBe(true);
    b.benefits[0] = { ...b.benefits[0], target: 999 } as Project['benefits'][number];
    expect(sameProjectData(a, b, { accept: ['benefitStatusFree'] }).equal).toBe(false);
  });
});
