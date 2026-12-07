import { afterEach, describe, expect, it } from 'vitest';
import { closeGracefully, launch, Sandbox, seedScada } from './harness';

// Recorrido 5 (constitución 21): del lanzamiento a la primera pantalla visible, en 5 segundos o menos.
// Se mide con perfil nuevo (la base se crea y migra) y con un perfil que ya tiene un proyecto.

const LIMIT_MS = 5000;

const sandbox = new Sandbox();
afterEach(() => sandbox.cleanup());

describe('e2e: arranque ≤ 5 s (constitución 21)', () => {
  it('muestra la primera pantalla en 5 s o menos, con perfil nuevo y con proyectos guardados', async () => {
    const userData = sandbox.make('perfil');
    const teamFolder = sandbox.make('equipo');

    const fresh = await launch({ userData, teamFolder });
    try {
      await seedScada(fresh.page);
    } finally {
      await closeGracefully(fresh);
    }

    const warm = await launch({ userData, teamFolder });
    await closeGracefully(warm);

    process.stdout.write(
      `arranque: perfil nuevo ${Math.round(fresh.startupMs)} ms; con un proyecto ${Math.round(warm.startupMs)} ms (límite ${String(LIMIT_MS)} ms)\n`,
    );
    expect(fresh.startupMs).toBeLessThanOrEqual(LIMIT_MS);
    expect(warm.startupMs).toBeLessThanOrEqual(LIMIT_MS);
  });
});
