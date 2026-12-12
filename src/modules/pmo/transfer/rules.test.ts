import { describe, expect, it } from 'vitest';
import { addDays } from '../schedule/dates';
import { schedule, task } from '../schedule/test-fixtures';
import { digest } from './digest';
import { addPoint, removePhase, removePoint, setModality } from './edit';
import { summarize } from './summary';
import { newTransfer } from './template';
import { allCriticalDone, contract, ctx, createRng, must, punch, randomTransfer } from './test-fixtures';
import type { Point, TransferData } from './types';
import { transferIssues } from './validate';

// Cierra lagunas halladas por la revisión de pruebas del bloque B1 (mutantes que sobrevivían).

const signedPhases = (t: TransferData): TransferData => ({
  ...t,
  phases: t.phases.map((f) => ({ ...f, transferActSigned: true })),
});
const finalOk = (t: TransferData = newTransfer()): TransferData => signedPhases(allCriticalDone(t));

describe('veredictos: casos límite', () => {
  it('el final con exactamente 1 pendiente Alta abierto es NO', () => {
    const t: TransferData = { ...finalOk(), punchList: [punch({ itemId: 'P-01', severity: 'Alta' })] };
    expect(summarize(t, ctx()).verdictFinal.text).toBe(
      'NO todavía · pendientes de severidad Alta abiertos: 1',
    );
  });

  it('el final sin pendientes abiertos dice «SÍ: se puede firmar» a secas', () => {
    expect(summarize(finalOk(), ctx()).verdictFinal).toEqual({
      ok: true,
      text: 'SÍ: se puede firmar',
      reasons: [],
    });
  });

  it('el pendiente «En proceso» cuenta como abierto y cada severidad en su cubeta', () => {
    const t: TransferData = {
      ...newTransfer(),
      punchList: [
        punch({ itemId: 'P-01', severity: 'Alta', status: 'En proceso' }),
        punch({ itemId: 'P-02', severity: 'Media' }),
        punch({ itemId: 'P-03', severity: 'Baja' }),
        punch({ itemId: 'P-04', severity: 'Baja', status: 'Cerrado' }),
      ],
    };
    const s = summarize(t, ctx());
    expect(s.open).toEqual({ total: 3, high: 1, medium: 1, low: 1 });
    expect(s.closedPunch).toBe(1);
  });

  it('un punto no crítico cumplido no cuenta como crítico cumplido', () => {
    const t = newTransfer();
    const nonCritical = must(t.points.find((p) => !p.critical));
    const marked: TransferData = {
      ...t,
      points: t.points.map((p) => (p.pointId === nonCritical.pointId ? { ...p, status: 'cumplido' } : p)),
    };
    expect(summarize(marked, ctx()).critical).toEqual({ active: 28, done: 0, pending: 28 });
  });

  it('el avance se redondea al entero más cercano (1/3 ⇒ 33, 2/3 ⇒ 67)', () => {
    const pts = newTransfer().points.slice(0, 3);
    const mk = (done: number): TransferData => ({
      ...newTransfer(),
      points: pts.map((p, i): Point => ({ ...p, status: i < done ? 'cumplido' : 'pendiente' })),
    });
    expect(summarize(mk(1), ctx()).packagePct).toBe(33);
    expect(summarize(mk(2), ctx()).packagePct).toBe(67);
  });

  it('la variación del costo lleva un decimal y signo', () => {
    const at = (cost: number) =>
      summarize(
        { ...newTransfer(), indicators: { ...newTransfer().indicators, actualCost: cost } },
        ctx({ approvedBudgetUsd: 100_000 }),
      ).costVariationPct;
    expect(at(103_333)).toBe(3.3);
    expect(at(95_000)).toBe(-5);
  });

  it('summarize usa el cronograma: línea base de 200 días y +20 ⇒ 91 % (CT-17)', () => {
    const start = '2027-01-01';
    const end = addDays(start, 200);
    const s = schedule([
      task({ id: '1', baselineStart: start, baselineEnd: end, plannedEnd: addDays(end, 20) }),
    ]);
    expect(summarize(newTransfer(), ctx({ schedule: s })).scheduleCompliance).toEqual({
      pct: 91,
      source: 'cronograma',
    });
  });

  it('con el único crítico activo siendo el del Acta Final, el final no dice «sin críticos»', () => {
    const base = signedPhases(newTransfer());
    const t: TransferData = {
      ...base,
      points: base.points.map((p) =>
        p.isFinalActPoint
          ? { ...p, critical: true, status: 'pendiente' }
          : p.critical
            ? { ...p, status: 'na' }
            : p,
      ),
    };
    expect(summarize(t, ctx()).verdictFinal.ok).toBe(true);
  });
});

describe('digest: campos copiados con datos no triviales', () => {
  it('trae servicios sin monitoreo, pendientes, firmas, actas y modalidad del resumen', () => {
    const base = signedPhases(newTransfer());
    const t: TransferData = {
      ...base,
      delivery: { ...base.delivery, modality: 'Parcial' },
      signatures: base.signatures.map((s, i) => ({ ...s, signed: i < 2 })) as TransferData['signatures'],
      punchList: [punch({ itemId: 'P-01', severity: 'Alta' }), punch({ itemId: 'P-02', severity: 'Baja' })],
      contracts: [
        contract({
          contractId: 'C-01',
          type: 'Servicio con monitoreo',
          deliveryDate: '2027-02-10',
          monitored: 'No',
        }),
      ],
    };
    const d = digest(t);
    expect(d).toMatchObject({
      unmonitored: 1,
      open: { total: 2, high: 1, medium: 0, low: 1 },
      signaturesDone: 2,
      phasesSigned: 1,
      phases: 1,
      modalityLabel: 'Entrega parcial',
    });
    const s = summarize(t, ctx());
    expect(d.verdictTransfer).toEqual(s.verdictTransfer);
  });
});

describe('edición: efectos exactos', () => {
  it('removePoint quita ese punto y solo ese', () => {
    const out = removePoint(newTransfer(), 'T-44');
    expect(out.points).toHaveLength(43);
    expect(out.points.some((p) => p.pointId === 'T-44')).toBe(false);
    expect(addPoint(out, 'G-07').t.points).toHaveLength(44);
  });

  it('removePhase deja intactos los elementos de otras fases y cuenta solo los de la quitada', () => {
    const base = newTransfer();
    const t: TransferData = {
      ...base,
      phases: [
        { ...must(base.phases[0]), phaseId: 'F-01' },
        { ...must(base.phases[0]), phaseId: 'F-02', name: 'Otra' },
      ],
      points: base.points.map((p, i) =>
        i === 0 ? { ...p, phaseId: 'F-01' } : i === 1 ? { ...p, phaseId: 'F-02' } : p,
      ),
      punchList: [
        punch({ itemId: 'P-01', phaseId: 'F-01' }),
        punch({ itemId: 'P-02', phaseId: 'F-02' }),
        punch({ itemId: 'P-03' }),
      ],
    };
    const { t: out, orphaned } = removePhase(t, 'F-01');
    expect(orphaned).toEqual({ points: 1, punch: 1 });
    expect(out.points[1]?.phaseId).toBe('F-02');
    expect(out.punchList.map((i) => i.phaseId)).toEqual([null, 'F-02', null]);
  });

  it('Definitiva conserva la fase «Proyecto completo» aunque esté en segunda posición', () => {
    const base = newTransfer();
    const t: TransferData = {
      ...base,
      phases: [
        { ...must(base.phases[0]), phaseId: 'F-01', name: 'Fase 1', transferActSigned: true },
        { ...must(base.phases[0]), phaseId: 'F-02' },
      ],
    };
    const out = setModality(t, 'Definitiva');
    expect(out.phases.map((f) => f.phaseId)).toEqual(['F-02']);
    expect(out.phases[0]?.transferActSigned).toBe(false);
  });
});

describe('validate: campos por separado', () => {
  const bad = '2027-02-30';
  const long = 'a'.repeat(2001);
  const base = newTransfer();
  const cases: [string, TransferData][] = [
    ['punchList[0].closeDate', { ...base, punchList: [punch({ itemId: 'P-01', closeDate: bad })] }],
    ['punchList[0].commitDate', { ...base, punchList: [punch({ itemId: 'P-01', commitDate: bad })] }],
    ['punchList[0].description', { ...base, punchList: [punch({ itemId: 'P-01', description: long })] }],
    [
      'contracts[0].monitoringDate',
      { ...base, contracts: [contract({ contractId: 'C-01', monitoringDate: bad })] },
    ],
    [
      'contracts[0].deliveryDate',
      { ...base, contracts: [contract({ contractId: 'C-01', deliveryDate: bad })] },
    ],
    [
      'contracts[0].notes',
      { ...base, contracts: [contract({ contractId: 'C-01', notes: 'a'.repeat(5001) })] },
    ],
    ['phases[0].finalActDate', { ...base, phases: [{ ...must(base.phases[0]), finalActDate: bad }] }],
    ['phases[0].transferActDate', { ...base, phases: [{ ...must(base.phases[0]), transferActDate: bad }] }],
    [
      'signatures[0].date',
      {
        ...base,
        signatures: base.signatures.map((s, i) =>
          i === 0 ? { ...s, date: bad } : s,
        ) as TransferData['signatures'],
      },
    ],
    ['lessons[0].lesson', { ...base, lessons: [{ topic: 'a', lesson: long, owner: null, date: null }] }],
    ['delivery.documentVersion', { ...base, delivery: { ...base.delivery, documentVersion: long } }],
  ];
  it.each(cases)('señala %s', (path, t) => {
    expect(transferIssues(t).map((i) => i.path)).toEqual([path]);
  });

  it('el cumplimiento del cronograma de 0 días con desviación no es automático', () => {
    const s = schedule([
      task({ id: '1', baselineStart: '2027-01-01', baselineEnd: '2027-01-01', plannedEnd: '2027-01-06' }),
    ]);
    expect(summarize(newTransfer(), ctx({ schedule: s })).scheduleCompliance.source).toBe('manual');
  });
});

describe('propiedad: el veredicto SÍ se produce y coincide con su frase', () => {
  it('con críticos cumplidos y actas firmadas, ok ⇔ «SÍ» en los dos veredictos', () => {
    const rng = createRng(411);
    let okTransfer = 0;
    let okFinal = 0;
    for (let i = 0; i < 200; i++) {
      const raw = randomTransfer(rng);
      const t: TransferData = {
        ...raw,
        points: raw.points.map((p) =>
          p.critical && p.status === 'pendiente' ? { ...p, status: 'cumplido' } : p,
        ),
        phases: raw.phases.map((f) => ({ ...f, transferActSigned: true })),
      };
      const s = summarize(t, ctx());
      for (const v of [s.verdictTransfer, s.verdictFinal]) expect(v.ok).toBe(v.text.startsWith('SÍ'));
      if (s.verdictTransfer.ok) okTransfer += 1;
      if (s.verdictFinal.ok) okFinal += 1;
    }
    expect(okTransfer).toBeGreaterThan(5);
    expect(okFinal).toBeGreaterThan(5);
  });
});
