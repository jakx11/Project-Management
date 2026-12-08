import { describe, expect, it } from 'vitest';
import { computeSchedule } from './compute';
import { createRng, randomDay, randomSchedule } from './test-fixtures';
import type { TaskStatus } from './types';
import { digest, resolve } from './vigentes';

// T312, plan pmo-cronograma §5.2 «Vigentes = cronograma»: para 200 cronogramas aleatorios (semilla fija) y cortes
// aleatorios, `resolve(digest(s), ref, c)` da el mismo estado y fecha por hito que `computeSchedule(s, c)` y el mismo %
// que `globalPct`. La correspondencia se escribe aquí, aparte de la del código: cambiarla allí (p. ej. Atrasada →
// Crítico, la mutación de control) hace fallar esta propiedad.

const EXPECTED: Record<TaskStatus, string> = {
  Completada: 'Completado',
  Atrasada: 'Atención',
  'En riesgo': 'En riesgo',
  'En curso': 'Saludable',
  'No iniciada': 'Saludable',
};

const SEED = 20_261_207;
const CASES = 200;
const REF = {
  milestones: [
    { milestoneId: 'H-9', name: 'Ref', owner: null, date: null, acceptanceCriteria: null, status: null },
  ],
  progressPct: 77,
};

describe('propiedad: vigentes = cálculo del cronograma', () => {
  it(`${String(CASES)} casos con semilla ${String(SEED)}: mismo estado, fecha y % (CR-13, CR-14, CR-15)`, () => {
    const rng = createRng(SEED);
    const seen = new Set<string>();
    for (let n = 0; n < CASES; n++) {
      const s = randomSchedule(rng, Math.floor(rng() * 30));
      const cutoff = randomDay(rng);
      const computed = computeSchedule(s, cutoff);
      const v = resolve(digest(s), REF, cutoff);
      const where = `caso ${String(n)}, corte ${cutoff}`;

      if (s.tasks.length === 0) {
        expect(v.milestonesSource, where).toBe('referencia');
        expect(v.progressPct, where).toBe(77);
        continue;
      }
      expect(v.progressPct, where).toBe(computed.globalPct);
      expect(v.progressSource, where).toBe('cronograma');
      expect(v.milestonesSource, where).toBe('cronograma');

      const expected = s.tasks.flatMap((t, i) => {
        if (!t.isMilestone) return [];
        const status = computed.tasks[i]?.status ?? 'No iniciada';
        seen.add(status);
        return [{ milestoneId: t.id, date: t.plannedEnd, status: EXPECTED[status] }];
      });
      expect(
        v.milestones.map((m) => ({ milestoneId: m.milestoneId, date: m.date, status: m.status })),
        where,
      ).toEqual(expected);
    }
    // El generador recorre los cinco estados: si no, la propiedad no probaría la correspondencia entera.
    expect([...seen].sort()).toEqual(['Atrasada', 'Completada', 'En curso', 'En riesgo', 'No iniciada']);
  });
});
