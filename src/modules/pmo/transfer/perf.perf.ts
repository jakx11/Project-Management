import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';
import { summarize } from './summary';
import { createRng, ctx, randomTransfer } from './test-fixtures';

// T412 · plan pmo-transferencia-cierre §5.3 (CT-20): resumen de una transferencia de 80 puntos, 60 pendientes y
// 60 contratos ≤ 2 ms (mediana de 100 corridas), con semilla fija.

const RUNS = 100;
const BUDGET_MS = 2;

function median(fn: () => unknown): number {
  for (let i = 0; i < 5; i++) fn();
  const times: number[] = [];
  for (let i = 0; i < RUNS; i++) {
    const start = performance.now();
    fn();
    times.push(performance.now() - start);
  }
  times.sort((a, b) => a - b);
  return ((times[RUNS / 2 - 1] ?? 0) + (times[RUNS / 2] ?? 0)) / 2;
}

describe('rendimiento de la transferencia (CT-20)', () => {
  const big = randomTransfer(createRng(20), { points: 80, punch: 60, contracts: 60 });

  it(`summarize de 80 puntos, 60 pendientes y 60 contratos ≤ ${String(BUDGET_MS)} ms (mediana de ${String(RUNS)})`, () => {
    expect(big.points).toHaveLength(80);
    expect(big.punchList).toHaveLength(60);
    expect(big.contracts).toHaveLength(60);
    const ms = median(() => summarize(big, ctx()));
    console.log(
      `[perf transferencia] summarize 80/60/60: mediana ${ms.toFixed(3)} ms (presupuesto ${String(BUDGET_MS)} ms)`,
    );
    expect(ms).toBeLessThanOrEqual(BUDGET_MS);
  });
});
