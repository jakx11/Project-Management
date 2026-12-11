import { ANNEX_A_PARAMS } from '../domain/types';
import { planImport } from './plan';
import { CASES, createRng, randomCase } from './test-generator';
import { applyComplete, checkElements, checkFields, checkValid, planFor, view } from './test-oracle';

// T212 — propiedad AC4, capa pura: «ningún valor existente cambia» (plan §5, las seis afirmaciones), con un
// generador de semilla fija. Si falla, el mensaje dice la semilla y el caso para reproducirlo. El oráculo (vacío e
// identidad copiados de la página, sin importar `empty`/`keys`) vive en `test-oracle.ts`, compartido con T222.

const SEED = 20261206;

describe('AC4, AC5, EDGE-2 — propiedad: ningún valor existente cambia (200 casos, semilla fija)', () => {
  it(`las seis afirmaciones de §5 se cumplen en ${String(CASES)} casos (semilla ${String(SEED)})`, () => {
    const rng = createRng(SEED);
    let completed = 0;
    for (let i = 0; i < CASES; i += 1) {
      const { app, book } = randomCase(rng);
      try {
        const plan = planFor(app, book);
        const result = applyComplete(app, plan);
        if (result !== app) completed += 1;
        checkFields(app, result); // (1) y (4)
        checkElements(app, result); // (2) y (3)
        checkValid(app, plan.complete?.sections ?? {}); // (6)
        // (5) idempotencia: el mismo libro sobre el resultado no tiene nada que importar.
        expect(planFor(result, book).state, 'segunda importación').toBe('upToDate');
        // Al crear, el proyecto entero también valida.
        const [created] = planImport([book], view([]), ANNEX_A_PARAMS, 'create');
        if (created?.create != null) checkValid(created.create, created.create);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(`Falla con la semilla ${String(SEED)}, caso ${String(i)}: ${message}`, {
          cause: error,
        });
      }
    }
    // El generador produce casos que de verdad importan algo (no todos «Sin cambios»).
    expect(completed).toBeGreaterThan(CASES / 2);
  });
});
