import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { energyPlantPort } from '../modules/energy-plants/domain/port';
import { createLoaderState, loadPortfolio } from '../modules/pmo/portfolio/loader';
import { NO_PLANT_FILTERS, plantsView } from '../modules/pmo/portfolio/plants';
import { plantCopyText } from './plant-report-fixtures';

// T903: medida con 50 plantas (riesgo del plan: el Tablero se relee cada 3 minutos).

const team = mkdtempSync(path.join(tmpdir(), 'pulse-plantas-perf-'));
afterAll(() => {
  rmSync(team, { recursive: true, force: true });
});

describe('rendimiento: 50 plantas', () => {
  it('lee y calcula el reporte en menos de 3 s; el recálculo por filtros, en menos de 200 ms', async () => {
    const dir = path.join(team, 'ana', 'pmo-proyecto');
    mkdirSync(dir, { recursive: true });
    for (let i = 1; i <= 50; i++) {
      const id = `P-${String(i).padStart(3, '0')}`;
      writeFileSync(path.join(dir, `${id}.json`), plantCopyText(id));
    }
    const state = createLoaderState();
    const started = performance.now();
    const loaded = await loadPortfolio(team, { state, plant: energyPlantPort });
    const readMs = performance.now() - started;
    const again = performance.now();
    const view = plantsView(loaded.projects, {
      cutoff: '2027-03-01',
      includeClosed: false,
      filters: NO_PLANT_FILTERS,
    });
    const viewMs = performance.now() - again;
    const size = JSON.stringify(loaded).length;
    process.stdout.write(
      `50 plantas: lectura ${readMs.toFixed(0)} ms, reporte ${viewMs.toFixed(0)} ms, ${(size / 1_048_576).toFixed(1)} MB al renderer\n`,
    );
    expect(view.totals.plants).toBe(50);
    expect(readMs).toBeLessThan(3000);
    expect(viewMs).toBeLessThan(200);
  });
});
