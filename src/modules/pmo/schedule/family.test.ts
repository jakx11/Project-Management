import { describe, expect, it } from 'vitest';
import { normalizeSchedule } from './tree';
import { emptySchedule, type Task } from './types';

describe('códigos hechos a propósito', () => {
  it('250 códigos de 5000 dígitos no congelan la app', () => {
    const tasks = Array.from(
      { length: 250 },
      (_, i) => ({ id: `${'1'.repeat(5000)}${String(i)}x`, phase: 4 }) as unknown as Task,
    );
    const start = performance.now();
    normalizeSchedule({ ...emptySchedule(), tasks });
    expect(performance.now() - start).toBeLessThan(5000);
  });
});
