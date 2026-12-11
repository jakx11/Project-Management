import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';
import { computeSchedule } from './compute';
import { model } from './gantt';
import { createRng, randomSchedule } from './test-fixtures';
import { digest, resolve } from './vigentes';

// T316, plan pmo-cronograma §5.3 (CR-46): presupuestos del recálculo. Mediana de 100 corridas de cada medida, con
// cronogramas de 250 tareas (el tope) generados con semilla fija. Las cifras reales se imprimen en la salida.

const RUNS = 100;
const TASKS = 250;
const PROJECTS = 200;
const CUT = '2027-03-10';
const BUDGET_MS = { compute: 5, gantt: 10, resolve: 50 } as const;

function median(fn: () => unknown): number {
  for (let i = 0; i < 5; i++) fn(); // calentamiento del JIT
  const times: number[] = [];
  for (let i = 0; i < RUNS; i++) {
    const start = performance.now();
    fn();
    times.push(performance.now() - start);
  }
  times.sort((a, b) => a - b);
  return ((times[RUNS / 2 - 1] ?? 0) + (times[RUNS / 2] ?? 0)) / 2;
}

const report = (name: string, ms: number, budget: number) => {
  console.log(`[perf cronograma] ${name}: mediana ${ms.toFixed(3)} ms (presupuesto ${String(budget)} ms)`);
};

describe('rendimiento del cronograma (CR-46)', () => {
  const rng = createRng(46);
  const big = randomSchedule(rng, TASKS);

  it(`computeSchedule de ${String(TASKS)} tareas ≤ ${String(BUDGET_MS.compute)} ms (mediana de ${String(RUNS)})`, () => {
    expect(big.tasks).toHaveLength(TASKS);
    const ms = median(() => computeSchedule(big, CUT));
    report('computeSchedule 250 tareas', ms, BUDGET_MS.compute);
    expect(ms).toBeLessThanOrEqual(BUDGET_MS.compute);
  });

  it(`gantt.model de ${String(TASKS)} tareas ≤ ${String(BUDGET_MS.gantt)} ms (mediana de ${String(RUNS)})`, () => {
    const computed = computeSchedule(big, CUT);
    const ms = median(() => model(big, computed, CUT));
    report('gantt.model 250 tareas', ms, BUDGET_MS.gantt);
    expect(ms).toBeLessThanOrEqual(BUDGET_MS.gantt);
  });

  it(`resolve de ${String(PROJECTS)} digests ≤ ${String(BUDGET_MS.resolve)} ms (mediana de ${String(RUNS)})`, () => {
    const digests = Array.from({ length: PROJECTS }, () => digest(randomSchedule(rng, TASKS)));
    const ref = { milestones: [], progressPct: null };
    const ms = median(() => digests.map((d) => resolve(d, ref, CUT)));
    report('resolve 200 digests', ms, BUDGET_MS.resolve);
    expect(ms).toBeLessThanOrEqual(BUDGET_MS.resolve);
  });
});
