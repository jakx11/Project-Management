import { describe, expect, it } from 'vitest';
import { daysBetween } from '../schedule/dates';
import { digest, resolveTransfer } from './digest';
import { addPoint, removePoint } from './edit';
import { summarize } from './summary';
import { createRng, ctx, must, randomTransfer } from './test-fixtures';

// T410 · propiedades con semilla fija (200 casos, sin librería): el generador es el de `test-fixtures`.

const CASES = 200;
const SEED = 410;

describe('propiedades del dominio', () => {
  const rng = createRng(SEED);
  const cases = Array.from({ length: CASES }, () => randomTransfer(rng));
  const today = '2027-03-01';

  it('summarize es idempotente (mismo dato, mismo resultado, sin mutar)', () => {
    for (const t of cases) {
      const before = JSON.stringify(t);
      const a = summarize(t, ctx({ today }));
      expect(summarize(t, ctx({ today }))).toEqual(a);
      expect(JSON.stringify(t)).toBe(before);
    }
  });

  it('ok ⇔ la frase empieza con «SÍ», en los dos veredictos', () => {
    for (const t of cases) {
      const s = summarize(t, ctx({ today }));
      for (const v of [s.verdictTransfer, s.verdictFinal]) {
        expect(v.ok).toBe(v.text.startsWith('SÍ'));
        expect(v.reasons.length === 0).toBe(v.ok);
      }
    }
  });

  it('tras agregar y quitar, los puntos quedan seguidos y sin repetidos', () => {
    for (const t0 of cases) {
      const g = must(t0.groups[0]).groupId;
      const added = addPoint(t0, g);
      const removed = removePoint(added.t, added.pointId);
      expect(removed.points.map((p) => Number(p.pointId.slice(2)))).toEqual(
        removed.points.map((_, i) => i + 1),
      );
      expect(removed.counters.point).toBe(removed.points.length + 1);
    }
  });

  it('digest + resolveTransfer = los contratos de summarize con el mismo corte', () => {
    for (const t of cases) {
      const s = summarize(t, ctx({ today }));
      const d = digest(t);
      expect(resolveTransfer(d, today)).toEqual({
        dueSoon: s.contracts.dueSoon,
        expired: s.contracts.expired,
      });
      expect(d.verdictTransfer).toEqual(s.verdictTransfer);
      expect(d.verdictFinal).toEqual(s.verdictFinal);
      expect(d.contractsTotal).toBe(s.contracts.total);
      const gaps = t.contracts.flatMap((c) => (c.end === null ? [] : [daysBetween(today, c.end)]));
      expect(s.contracts.dueSoon).toBe(gaps.filter((g) => g >= 0 && g <= 90).length);
      expect(s.contracts.expired).toBe(gaps.filter((g) => g < 0).length);
    }
  });
});
