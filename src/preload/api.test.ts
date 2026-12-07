import { describe, expect, it } from 'vitest';
import { OPERATIONS } from '../shared/ipc/channels';
import { createPulseApi } from './api';

describe('window.pulse (preload)', () => {
  it('cada operación de plan §3.2 existe y reenvía sus argumentos a su canal', async () => {
    const calls: unknown[][] = [];
    const api = createPulseApi((channel, ...args) => {
      calls.push([channel, ...args]);
      return Promise.resolve({ ok: true, value: channel });
    });

    for (const operation of OPERATIONS) {
      const [group, name] = operation.split('.') as [string, string];
      const method = (
        api as unknown as Record<string, Record<string, (...a: unknown[]) => Promise<unknown>>>
      )[group]?.[name];
      expect(method, operation).toBeTypeOf('function');
      expect(await method?.('a', 2)).toEqual({ ok: true, value: `pulse:${operation}` });
    }
    expect(calls).toEqual(OPERATIONS.map((op) => [`pulse:${op}`, 'a', 2]));
  });

  it('no expone nada más que las operaciones del contrato', () => {
    const api = createPulseApi(() => Promise.resolve(null));
    const exposed = Object.entries(api).flatMap(([group, methods]) =>
      Object.keys(methods as object).map((name) => `${group}.${name}`),
    );
    expect(exposed.sort()).toEqual([...OPERATIONS].sort());
  });
});
