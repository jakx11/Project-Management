import { describe, expect, it } from 'vitest';
import { summarize } from './summary';
import { TODAY, allCriticalDone, contract, ctx, must, punch, withPoints, withPunch } from './test-fixtures';
import { newTransfer } from './template';
import type { Point, TransferData } from './types';

// T405/T406 · CT-02 a CT-12b con los datos literales de la spec. Reloj fijo: «hoy» es TODAY (2027-03-01).

const setPoints = (t: TransferData, pick: (p: Point) => boolean, patch: Partial<Point>): TransferData => ({
  ...t,
  points: t.points.map((p) => (pick(p) ? { ...p, ...patch } : p)),
});

const withContracts = (t: TransferData, contracts: TransferData['contracts']): TransferData => ({
  ...t,
  contracts,
});

describe('summarize · resumen', () => {
  it('CT-01: la plantilla da 0 % de avance con 44 puntos activos', () => {
    const s = summarize(newTransfer(), ctx());
    expect(s.activePoints).toBe(44);
    expect(s.donePoints).toBe(0);
    expect(s.packagePct).toBe(0);
    expect(s.critical).toEqual({ active: 28, done: 0, pending: 28 });
  });

  it('CT-02: 4 en N/A (ninguno crítico) y 20 cumplidos ⇒ 40 activos y 50 %', () => {
    const t = newTransfer();
    const nonCritical = t.points.filter((p) => !p.critical);
    const na = new Set(nonCritical.slice(0, 4).map((p) => p.pointId));
    const done = new Set(
      t.points
        .filter((p) => !na.has(p.pointId))
        .slice(0, 20)
        .map((p) => p.pointId),
    );
    const marked: TransferData = {
      ...t,
      points: t.points.map((p) =>
        na.has(p.pointId) ? { ...p, status: 'na' } : done.has(p.pointId) ? { ...p, status: 'cumplido' } : p,
      ),
    };
    const s = summarize(marked, ctx());
    expect(s.activePoints).toBe(40);
    expect(s.donePoints).toBe(20);
    expect(s.packagePct).toBe(50);
  });

  it('CT-03: 28 críticos activos con 27 cumplidos ⇒ 1 pendiente y veredicto NO', () => {
    const t = allCriticalDone();
    const firstCritical = must(t.points.find((p) => p.critical));
    const s = summarize(
      setPoints(t, (p) => p.pointId === firstCritical.pointId, { status: 'pendiente' }),
      ctx(),
    );
    expect(s.critical).toEqual({ active: 28, done: 27, pending: 1 });
    expect(s.verdictTransfer.ok).toBe(false);
    expect(s.verdictTransfer.text).toBe(
      'NO todavía · puntos críticos sin cumplir: 1 · pendientes de severidad Alta abiertos: 0',
    );
  });

  it('CT-04: críticos cumplidos y un pendiente Media abierto ⇒ SÍ con pendientes registrados', () => {
    const t = withPunch(allCriticalDone(), punch({ itemId: 'P-01', severity: 'Media' }));
    const s = summarize(t, ctx());
    expect(s.verdictTransfer).toMatchObject({
      ok: true,
      text: 'SÍ: se puede firmar (con pendientes registrados)',
    });
    expect(s.open).toEqual({ total: 1, high: 0, medium: 1, low: 0 });
  });

  it('críticos cumplidos y sin pendientes ⇒ «SÍ: se puede firmar» a secas', () => {
    const s = summarize(allCriticalDone(), ctx());
    expect(s.verdictTransfer).toEqual({ ok: true, text: 'SÍ: se puede firmar', reasons: [] });
  });

  it('un pendiente cerrado no cuenta como abierto', () => {
    const t = withPunch(allCriticalDone(), punch({ itemId: 'P-01', severity: 'Alta', status: 'Cerrado' }));
    const s = summarize(t, ctx());
    expect(s.open.total).toBe(0);
    expect(s.closedPunch).toBe(1);
    expect(s.verdictTransfer.text).toBe('SÍ: se puede firmar');
  });

  it('CT-05: críticos cumplidos y un pendiente Alta abierto ⇒ NO todavía con Alta: 1', () => {
    const t = withPunch(allCriticalDone(), punch({ itemId: 'P-01', severity: 'Alta', status: 'En proceso' }));
    const s = summarize(t, ctx());
    expect(s.verdictTransfer.ok).toBe(false);
    expect(s.verdictTransfer.text).toContain('NO todavía');
    expect(s.verdictTransfer.text).toContain('pendientes de severidad Alta abiertos: 1');
  });

  it('CT-06: todos los críticos en N/A ⇒ NO todavía y no hay puntos críticos activos', () => {
    const t = withPoints('na', newTransfer(), (p) => p.critical);
    const s = summarize(t, ctx());
    expect(s.critical.active).toBe(0);
    expect(s.verdictTransfer.ok).toBe(false);
    expect(s.verdictTransfer.text.startsWith('NO todavía')).toBe(true);
    expect(s.verdictTransfer.reasons).toContain('no hay puntos críticos activos');
    expect(s.verdictTransfer.text).toContain('no hay puntos críticos activos');
  });

  it('CT-07: con hoy 2027-03-01, por vencer 2 (primeros dos) y vencidos 1; sin fin no cuenta', () => {
    const t = withContracts(newTransfer(), [
      contract({ contractId: 'C-01', end: '2027-03-01' }),
      contract({ contractId: 'C-02', end: '2027-05-30' }),
      contract({ contractId: 'C-03', end: '2027-05-31' }),
      contract({ contractId: 'C-04', end: '2027-02-28' }),
      contract({ contractId: 'C-05', end: null }),
    ]);
    const s = summarize(t, ctx());
    expect(s.contracts).toEqual({ total: 5, dueSoon: 2, expired: 1 });
  });

  it('CT-08: tres servicios (entregado y «Sí», entregado y «No», sin entrega) ⇒ entregados 2, sin monitoreo 1', () => {
    const svc = 'Servicio con monitoreo' as const;
    const t = withContracts(newTransfer(), [
      contract({ contractId: 'C-01', type: svc, deliveryDate: '2027-02-10', monitored: 'Sí' }),
      contract({ contractId: 'C-02', type: svc, deliveryDate: '2027-02-10', monitored: 'No' }),
      contract({ contractId: 'C-03', type: svc, deliveryDate: null, monitored: 'No' }),
      contract({
        contractId: 'C-04',
        type: 'Garantía de equipos',
        deliveryDate: '2027-02-10',
        monitored: 'No',
      }),
      contract({ contractId: 'C-05', type: svc, deliveryDate: '2027-02-10', monitored: 'N/A' }),
    ]);
    const s = summarize(t, ctx());
    expect(s.services).toEqual({ delivered: 2, monitored: 1, unmonitored: 1 });
  });

  it('CT-09: etiqueta de la modalidad', () => {
    const label = (modality: 'Parcial' | 'Definitiva' | null) =>
      summarize({ ...newTransfer(), delivery: { ...newTransfer().delivery, modality } }, ctx()).modalityLabel;
    expect(label(null)).toBe('Modalidad por definir');
    expect(label('Parcial')).toBe('Entrega parcial');
    expect(label('Definitiva')).toBe('Entrega definitiva (one-shot)');
  });

  it('CT-10: presupuesto 100.000 y costo real 105.000 ⇒ +5,0 %; sin presupuesto o en 0 ⇒ vacía', () => {
    const t = { ...newTransfer(), indicators: { ...newTransfer().indicators, actualCost: 105_000 } };
    expect(summarize(t, ctx({ approvedBudgetUsd: 100_000 })).costVariationPct).toBe(5);
    expect(summarize(t, ctx({ approvedBudgetUsd: 0 })).costVariationPct).toBeNull();
    expect(summarize(t, ctx({ approvedBudgetUsd: null })).costVariationPct).toBeNull();
    expect(summarize(newTransfer(), ctx({ approvedBudgetUsd: 100_000 })).costVariationPct).toBeNull();
  });
});

const twoPhases = (signedFirst: boolean, signedSecond: boolean): TransferData => {
  const t = newTransfer();
  const base = must(t.phases[0]);
  return {
    ...t,
    phases: [
      { ...base, phaseId: 'F-01', name: 'Fase 1', transferActSigned: signedFirst },
      { ...base, phaseId: 'F-02', name: 'Fase 2', transferActSigned: signedSecond },
    ],
  };
};

/** Críticos cumplidos salvo el punto del Acta Final (que se vuelve crítico y queda pendiente). */
const finalActPending = (t: TransferData): TransferData =>
  setPoints(allCriticalDone(t), (p) => p.isFinalActPoint, { critical: true, status: 'pendiente' });

describe('summarize · veredicto del Acta de Aceptación Final', () => {
  it('CT-11: dos fases con el acta firmada solo en una ⇒ NO todavía con «actas de transferencia sin firmar: 1»', () => {
    const s = summarize(finalActPending(twoPhases(true, false)), ctx());
    expect(s.verdictFinal.ok).toBe(false);
    expect(s.verdictFinal.text).toBe('NO todavía · actas de transferencia sin firmar: 1');
    expect(s.verdictFinal.reasons).toEqual(['actas de transferencia sin firmar: 1']);
  });

  it('CT-12: todas las actas firmadas, solo T-36 pendiente y un pendiente Baja ⇒ SÍ con observaciones menores', () => {
    const t = withPunch(finalActPending(twoPhases(true, true)), punch({ itemId: 'P-01', severity: 'Baja' }));
    const s = summarize(t, ctx());
    expect(s.critical.pending).toBe(1);
    expect(s.verdictFinal).toMatchObject({
      ok: true,
      text: 'SÍ: se puede firmar (con observaciones menores registradas)',
    });
  });

  it('CT-12b: actas firmadas, sin pendientes, punto del Acta Final quitado y demás críticos en N/A ⇒ NO, sin críticos', () => {
    const base = twoPhases(true, true);
    const t: TransferData = {
      ...base,
      points: base.points
        .filter((p) => !p.isFinalActPoint)
        .map((p) => (p.critical ? { ...p, status: 'na' } : p)),
    };
    const s = summarize(t, ctx());
    expect(s.verdictFinal.ok).toBe(false);
    expect(s.verdictFinal.text.startsWith('NO todavía')).toBe(true);
    expect(s.verdictFinal.reasons).toContain('no hay puntos críticos activos');
  });

  it('sin fases ⇒ «sin fases o módulos definidos»', () => {
    const s = summarize({ ...allCriticalDone(), phases: [] }, ctx());
    expect(s.verdictFinal.ok).toBe(false);
    expect(s.verdictFinal.reasons).toContain('sin fases o módulos definidos');
  });

  it('lista cada motivo con su número, en orden', () => {
    const t = withPunch(
      twoPhases(false, false),
      punch({ itemId: 'P-01', severity: 'Alta' }),
      punch({ itemId: 'P-02', severity: 'Alta' }),
    );
    const s = summarize(t, ctx());
    expect(s.verdictFinal.reasons).toEqual([
      'actas de transferencia sin firmar: 2',
      'puntos críticos sin cumplir: 28',
      'pendientes de severidad Alta abiertos: 2',
    ]);
    expect(s.verdictFinal.text).toBe(
      'NO todavía · actas de transferencia sin firmar: 2 · puntos críticos sin cumplir: 28 · pendientes de severidad Alta abiertos: 2',
    );
  });

  it('el punto del Acta Final se reconoce por la marca, no por el número ni el texto', () => {
    const base = twoPhases(true, true);
    const moved: TransferData = {
      ...allCriticalDone(base),
      points: allCriticalDone(base).points.map((p) =>
        p.isFinalActPoint
          ? { ...p, pointId: 'T-99', text: 'Otro texto', critical: true, status: 'pendiente' }
          : p,
      ),
    };
    expect(summarize(moved, ctx()).verdictFinal.ok).toBe(true);
    const unmarked: TransferData = {
      ...moved,
      points: moved.points.map((p) => (p.pointId === 'T-99' ? { ...p, isFinalActPoint: false } : p)),
    };
    expect(summarize(unmarked, ctx()).verdictFinal.ok).toBe(false);
  });
});

describe('summarize · otras reglas', () => {
  it('las firmas marcadas no cambian ningún veredicto', () => {
    const base = finalActPending(twoPhases(true, true));
    const signed: TransferData = {
      ...base,
      signatures: base.signatures.map((s) => ({
        ...s,
        signed: true,
        name: 'X',
        date: TODAY,
      })) as typeof base.signatures,
    };
    const a = summarize(base, ctx());
    const b = summarize(signed, ctx());
    expect(b.verdictTransfer).toEqual(a.verdictTransfer);
    expect(b.verdictFinal).toEqual(a.verdictFinal);
    expect(a.signaturesDone).toBe(0);
    expect(b.signaturesDone).toBe(6);
  });

  it('actas firmadas contra fases y avance por grupo y por fase', () => {
    const base = twoPhases(true, false);
    const t = setPoints(base, (p) => p.groupId === 'G-01', { status: 'cumplido', phaseId: 'F-01' });
    const s = summarize(t, ctx());
    expect(s.phases).toBe(2);
    expect(s.phasesSigned).toBe(1);
    expect(s.byGroup).toHaveLength(7);
    expect(s.byGroup[0]).toMatchObject({ id: 'G-01', active: 10, done: 10, pct: 100 });
    expect(s.byGroup[1]).toMatchObject({ id: 'G-02', done: 0, pct: 0 });
    expect(s.byPhase.map((b) => b.id)).toEqual(['F-01', 'F-02']);
    expect(s.byPhase[0]).toMatchObject({ active: 10, done: 10, pct: 100 });
    expect(s.byPhase[1]).toMatchObject({ active: 0, done: 0, pct: 0 });
  });

  it('el cumplimiento del cronograma sin cronograma queda manual', () => {
    expect(summarize(newTransfer(), ctx()).scheduleCompliance).toEqual({ pct: null, source: 'manual' });
  });

  it('sin puntos activos el avance es 0 %', () => {
    const s = summarize(withPoints('na'), ctx());
    expect(s.activePoints).toBe(0);
    expect(s.packagePct).toBe(0);
  });

  it('la variación del costo nunca es -0', () => {
    const t = { ...newTransfer(), indicators: { ...newTransfer().indicators, actualCost: 99_999.99 } };
    expect(Object.is(summarize(t, ctx({ approvedBudgetUsd: 100_000 })).costVariationPct, -0)).toBe(false);
  });
});
