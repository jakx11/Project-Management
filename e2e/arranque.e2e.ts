import { copyFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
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

  // T365 (CR-18, L-5 del análisis): una base v2 (la de las 7 personas) migra a v3 con respaldo previo, sin pasar de 5 s.
  it('migra una base v2 a v3 con respaldo previo y arranca en 5 s o menos, también la segunda vez', async () => {
    const userData = sandbox.make('perfil-v2');
    const teamFolder = sandbox.make('equipo-v2');
    copyFileSync(
      path.join(import.meta.dirname, '..', 'fixtures', 'base-v2', 'pulse.db'),
      path.join(userData, 'pulse.db'),
    );
    const backups = (): string[] => readdirSync(userData).filter((n) => /^pulse\.antes-v3-.*\.db$/.test(n));
    const versionOf = (): number => {
      const db = new DatabaseSync(path.join(userData, 'pulse.db'), { readOnly: true });
      try {
        return (db.prepare('SELECT version FROM schema_version WHERE id = 1').get() as { version: number })
          .version;
      } finally {
        db.close();
      }
    };

    const first = await launch({ userData, teamFolder });
    await closeGracefully(first);
    expect(versionOf()).toBe(3);
    expect(backups()).toHaveLength(1);
    // El respaldo es la base v2 intacta: abre, sigue en v2 y tiene las mismas tablas de datos que la original.
    const tablesOf = (file: string): { version: number; tables: string[] } => {
      const db = new DatabaseSync(file, { readOnly: true });
      try {
        const version = (
          db.prepare('SELECT version FROM schema_version WHERE id = 1').get() as { version: number }
        ).version;
        const tables = (
          db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all() as {
            name: string;
          }[]
        ).map((t) => t.name);
        return { version, tables };
      } finally {
        db.close();
      }
    };
    const original = tablesOf(path.join(import.meta.dirname, '..', 'fixtures', 'base-v2', 'pulse.db'));
    const backup = tablesOf(path.join(userData, backups()[0] ?? ''));
    expect(original.version).toBe(2);
    expect(backup).toEqual(original);

    const second = await launch({ userData, teamFolder });
    await closeGracefully(second);
    expect(backups()).toHaveLength(1);

    process.stdout.write(
      `arranque con migración: base v2 → v3 ${Math.round(first.startupMs)} ms; segundo arranque (ya v3) ${Math.round(second.startupMs)} ms (límite ${String(LIMIT_MS)} ms)
`,
    );
    expect(first.startupMs).toBeLessThanOrEqual(LIMIT_MS);
    expect(second.startupMs).toBeLessThanOrEqual(LIMIT_MS);
  });
});
