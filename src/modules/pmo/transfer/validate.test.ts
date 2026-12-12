import { describe, expect, it } from 'vitest';
import { newTransfer } from './template';
import { contract, must, punch } from './test-fixtures';
import type { TransferData } from './types';
import { transferIssues } from './validate';

// T409 · CT-29 y reglas de §5 del modelo. Solo datos: sin reloj.

const messages = (t: TransferData) => transferIssues(t).map((i) => i.message);
const paths = (t: TransferData) => transferIssues(t).map((i) => i.path);

describe('transferIssues', () => {
  it('la plantilla no tiene problemas', () => {
    expect(transferIssues(newTransfer())).toEqual([]);
  });

  it('CT-29: el fin del contrato antes del inicio ⇒ mensaje en español', () => {
    const t: TransferData = {
      ...newTransfer(),
      contracts: [contract({ contractId: 'C-01', start: '2027-02-01', end: '2027-01-10' })],
    };
    expect(transferIssues(t)).toEqual([
      {
        path: 'contracts[0].end',
        message: 'El fin (2027-01-10) es anterior al inicio. Corrige una de las dos fechas.',
      },
    ]);
  });

  it('fin igual al inicio es válido', () => {
    const t: TransferData = {
      ...newTransfer(),
      contracts: [contract({ contractId: 'C-01', start: '2027-02-01', end: '2027-02-01' })],
    };
    expect(transferIssues(t)).toEqual([]);
  });

  it('fecha inexistente (2027-02-30) y con formato malo', () => {
    const t: TransferData = {
      ...newTransfer(),
      delivery: { ...newTransfer().delivery, goLive: '2027-02-30' },
      lessons: [{ topic: 'a', lesson: 'b', owner: null, date: '01/02/2027' }],
    };
    expect(paths(t)).toEqual(['delivery.goLive', 'lessons[0].date']);
    expect(messages(t)[0]).toBe('La fecha 2027-02-30 no es válida. Usa el formato AAAA-MM-DD.');
  });

  it('porcentajes fuera de 0–100 e incidentes negativos o no enteros', () => {
    const base = newTransfer();
    const t: TransferData = {
      ...base,
      indicators: {
        ...base.indicators,
        availabilityPct: 101,
        budgetCompliancePct: -1,
        scheduleCompliancePct: 100.5,
        cyberIncidents: -1,
      },
    };
    expect(paths(t)).toEqual([
      'indicators.availabilityPct',
      'indicators.scheduleCompliancePct',
      'indicators.budgetCompliancePct',
      'indicators.cyberIncidents',
    ]);
    expect(messages(t)[0]).toBe('La disponibilidad debe estar entre 0 y 100.');
    expect(messages(t)[3]).toBe('Los incidentes deben ser un número entero de 0 o más.');
  });

  it('100 % y 0 % son válidos; 1,5 incidentes no', () => {
    const base = newTransfer();
    const ok: TransferData = {
      ...base,
      indicators: { ...base.indicators, availabilityPct: 100, budgetCompliancePct: 0 },
    };
    expect(transferIssues(ok)).toEqual([]);
    const bad: TransferData = { ...base, indicators: { ...base.indicators, cyberIncidents: 1.5 } };
    expect(paths(bad)).toEqual(['indicators.cyberIncidents']);
  });

  it('el costo real debe ser un número finito', () => {
    const base = newTransfer();
    const t: TransferData = {
      ...base,
      indicators: { ...base.indicators, actualCost: Number.POSITIVE_INFINITY },
    };
    expect(paths(t)).toEqual(['indicators.actualCost']);
  });

  it('IDs repetidos en puntos, pendientes, contratos, fases y grupos', () => {
    const base = newTransfer();
    const t: TransferData = {
      ...base,
      points: [...base.points, { ...must(base.points[0]) }],
      punchList: [punch({ itemId: 'P-01' }), punch({ itemId: 'P-01' })],
      contracts: [contract({ contractId: 'C-01' }), contract({ contractId: 'C-01' })],
      phases: [must(base.phases[0]), { ...must(base.phases[0]) }],
      groups: [must(base.groups[0]), { ...must(base.groups[0]) }],
    };
    const dup = messages(t).filter((m) => m.includes('repetido'));
    expect(dup).toHaveLength(5);
    expect(dup).toContain('El ID T-01 está repetido.');
  });

  it('exige exactamente 6 firmas', () => {
    const base = newTransfer();
    const t = { ...base, signatures: base.signatures.slice(0, 5) } as unknown as TransferData;
    expect(messages(t)).toEqual(['Debe haber exactamente 6 firmas (hay 5).']);
  });

  it('la fase, el grupo y el contrato deben existir', () => {
    const base = newTransfer();
    const t: TransferData = {
      ...base,
      points: base.points.map((p, i) => (i === 0 ? { ...p, phaseId: 'F-09', groupId: 'G-09' } : p)),
      punchList: [punch({ itemId: 'P-01', phaseId: 'F-08' })],
    };
    expect(paths(t)).toEqual(['points[0].groupId', 'points[0].phaseId', 'punchList[0].phaseId']);
    expect(messages(t)[1]).toBe('La fase F-09 no existe.');
  });

  it('textos de 2 000 caracteres pasan; de 2 001 no; las notas admiten 5 000', () => {
    const base = newTransfer();
    const text = (n: number) => 'a'.repeat(n);
    const ok: TransferData = {
      ...base,
      delivery: { ...base.delivery, system: text(2000) },
      points: base.points.map((p, i) => (i === 0 ? { ...p, notes: text(5000) } : p)),
    };
    expect(transferIssues(ok)).toEqual([]);
    const bad: TransferData = {
      ...base,
      delivery: { ...base.delivery, system: text(2001) },
      points: base.points.map((p, i) => (i === 0 ? { ...p, notes: text(5001) } : p)),
    };
    expect(paths(bad)).toEqual(['delivery.system', 'points[0].notes']);
    expect(messages(bad)[0]).toBe('El texto es demasiado largo (2001 caracteres; el máximo es 2000).');
    expect(messages(bad)[1]).toBe('Las notas son demasiado largas (5001 caracteres; el máximo es 5000).');
  });

  it('acepta años de 1 a 99 como el cronograma', () => {
    const t: TransferData = {
      ...newTransfer(),
      delivery: { ...newTransfer().delivery, goLive: '0050-01-01' },
    };
    expect(transferIssues(t)).toEqual([]);
  });
});
