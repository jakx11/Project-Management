import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { energyPlantPort } from '../modules/energy-plants/domain/port';
import { createLoaderState, loadPortfolio } from '../modules/pmo/portfolio/loader';
import { NO_PLANT_FILTERS, plantsView } from '../modules/pmo/portfolio/plants';
import { plantCopyText } from './plant-report-fixtures';

// T903: el reporte sale de las copias publicadas de la carpeta del equipo, sin tocarlas (CR-01, CR-12, CR-13).

let team: string;
beforeEach(() => {
  team = mkdtempSync(path.join(tmpdir(), 'pulse-plantas-'));
});
afterEach(() => {
  rmSync(team, { recursive: true, force: true });
});

const put = (author: string, id: string, text: string) => {
  const dir = path.join(team, author, 'pmo-proyecto');
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, `${id}.json`), text);
};

const snapshot = () =>
  readdirSync(team, { recursive: true, encoding: 'utf8' })
    .sort()
    .map((f) => {
      const full = path.join(team, f);
      const info = statSync(full);
      return [f, info.mtimeMs, info.isFile() ? readFileSync(full, 'utf8') : ''];
    });

const load = () => loadPortfolio(team, { state: createLoaderState(), plant: energyPlantPort });
const view = async () =>
  plantsView((await load()).projects, {
    cutoff: '2027-03-01',
    includeClosed: false,
    filters: NO_PLANT_FILTERS,
  });

describe('reporte de plantas desde la carpeta del equipo', () => {
  it('CR-01 y CR-13: copias de 2.0 y 2.1.0 se ven sin volver a publicarlas; un proyecto normal no sale', async () => {
    put('ana', 'P-001', plantCopyText('P-001', { appVersion: '2.0.0' }));
    put('ana', 'P-002', plantCopyText('P-002', { appVersion: '2.1.0' }));
    put('ana', 'P-003', plantCopyText('P-003', { plant: null }));
    const before = snapshot();
    const report = await view();
    expect(report.rows.map((r) => r.key).sort()).toEqual(['P-001', 'P-002']);
    expect(report.rows[0]?.report.steps.flatMap((s) => s.points)).toHaveLength(141);
    expect(snapshot()).toEqual(before);
  });

  it('CR-12: una copia con el Levantamiento ilegible se lista con el aviso y no altera las cifras', async () => {
    put('ana', 'P-001', plantCopyText('P-001'));
    put('ana', 'P-002', plantCopyText('P-002', { plant: { schemaVersion: 1, info: 'roto' } }));
    const before = snapshot();
    const report = await view();
    expect(report.totals.plants).toBe(1);
    expect(report.unreadable.map((u) => u.key)).toEqual(['P-002']);
    expect(report.unreadable[0]?.issue).not.toBe('');
    expect(snapshot()).toEqual(before);
  });
});
