import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDatabase } from '../../../shared/db/connection';
import { migrate } from '../../../shared/db/migrations';
import { classify } from '../domain/classify';
import { ANNEX_A_PARAMS, type TeamParams } from '../domain/types';
import type { GeneralData } from '../model';
import {
  PARAMS_FILE,
  levelNoticeFor,
  readTeamParams,
  saveTeamParams,
  sameParams,
  toClassificationInput,
} from './params';
import { createProjectRepository, type ProjectRepository } from './repository';
import { pmoMigrations } from './schema';

let dir: string;
let team: string;
const paramsPath = () => path.join(team, PARAMS_FILE);

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-params-'));
  team = path.join(dir, 'equipo');
  mkdirSync(team);
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

const teamParams: TeamParams = {
  ...ANNEX_A_PARAMS,
  weights: { ...ANNEX_A_PARAMS.weights, businessImpact: 20, vendorCount: 3 },
};
const DEFAULT_NOTICE =
  'Se usan los valores por defecto (Anexo A): la carpeta del equipo no tiene parámetros guardados.';

describe('readTeamParams (CA-28)', () => {
  it('CA-28: sin archivo de parámetros usa el Anexo A y lo dice', () => {
    expect(readTeamParams(team)).toEqual({
      params: ANNEX_A_PARAMS,
      source: 'por defecto (Anexo A)',
      notice: DEFAULT_NOTICE,
    });
  });

  it('CA-28: sin carpeta del equipo también usa el Anexo A', () => {
    expect(readTeamParams(null)).toEqual({
      params: ANNEX_A_PARAMS,
      source: 'por defecto (Anexo A)',
      notice: 'Se usan los valores por defecto (Anexo A): no hay carpeta del equipo disponible.',
    });
  });

  it('CA-28: con archivo válido usa los parámetros del equipo, sin aviso', () => {
    writeFileSync(
      paramsPath(),
      JSON.stringify({
        meta: { schemaVersion: 1, savedBy: 'ana', savedAt: '2026-12-04T10:00:00Z' },
        ...teamParams,
      }),
    );

    expect(readTeamParams(team)).toEqual({ params: teamParams, source: 'equipo', notice: null });
  });

  it.each([
    ['JSON roto', '{ "weights": '],
    [
      'versión desconocida',
      JSON.stringify({ meta: { schemaVersion: 2, savedBy: 'a', savedAt: 'x' }, ...teamParams }),
    ],
    ['sin meta', JSON.stringify(teamParams)],
    [
      'peso negativo',
      JSON.stringify({
        meta: { schemaVersion: 1, savedBy: 'a', savedAt: 'x' },
        ...teamParams,
        weights: { ...teamParams.weights, budget: -1 },
      }),
    ],
    [
      'rangos que no crecen',
      JSON.stringify({
        meta: { schemaVersion: 1, savedBy: 'a', savedAt: 'x' },
        ...teamParams,
        budgetRanges: [50_000, 40_000, 500_000, 2_000_000],
      }),
    ],
    [
      'falta un factor',
      JSON.stringify({
        meta: { schemaVersion: 1, savedBy: 'a', savedAt: 'x' },
        ...teamParams,
        weights: { businessImpact: 100 },
      }),
    ],
  ])('CA-28: archivo inválido (%s) → Anexo A y aviso en español', (_case, content) => {
    writeFileSync(paramsPath(), content);

    const result = readTeamParams(team);

    expect(result.params).toEqual(ANNEX_A_PARAMS);
    expect(result.source).toBe('por defecto (Anexo A)');
    expect(result.notice).toBe(
      'Se usan los valores por defecto (Anexo A): el archivo de parámetros del equipo no es válido.',
    );
  });

  it('pesos que no suman 100 en el archivo: se respetan (la clasificación lo dirá)', () => {
    const odd = { ...teamParams, weights: { ...teamParams.weights, residualRisk: 10 } };
    writeFileSync(
      paramsPath(),
      JSON.stringify({ meta: { schemaVersion: 1, savedBy: 'a', savedAt: 'x' }, ...odd }),
    );

    expect(readTeamParams(team)).toEqual({ params: odd, source: 'equipo', notice: null });
  });
});

describe('saveTeamParams (CA-27, CA-28)', () => {
  it('guarda con meta y se vuelve a leer como parámetros del equipo, sin dejar temporales', () => {
    expect(saveTeamParams(team, teamParams, 'ana', '2026-12-04T10:00:00Z')).toEqual({
      ok: true,
      value: null,
    });

    const stored = JSON.parse(readFileSync(paramsPath(), 'utf8')) as Record<string, unknown>;
    expect(stored.meta).toEqual({ schemaVersion: 1, savedBy: 'ana', savedAt: '2026-12-04T10:00:00Z' });
    expect(readTeamParams(team)).toEqual({ params: teamParams, source: 'equipo', notice: null });
    expect(readdirSync(team)).toEqual([PARAMS_FILE]);
  });

  it('pesos que no suman 100: WeightsNot100 y no escribe', () => {
    const odd = { ...teamParams, weights: { ...teamParams.weights, residualRisk: 10 } };

    expect(saveTeamParams(team, odd, 'ana', 'x')).toEqual({ ok: false, code: 'WeightsNot100' });
    expect(readdirSync(team)).toEqual([]);
  });

  it.each([
    ['peso fuera de 0-100', { ...teamParams, weights: { ...teamParams.weights, budget: 101 } }],
    ['rango no creciente', { ...teamParams, durationRanges: [2, 2, 8, 14] as const }],
    ['rango negativo', { ...teamParams, budgetRanges: [-1, 150_000, 500_000, 2_000_000] as const }],
    ['rango no finito', { ...teamParams, durationRanges: [2, 4, 8, Number.POSITIVE_INFINITY] as const }],
  ])('%s: OutOfRange y no escribe', (_case, params) => {
    expect(saveTeamParams(team, params, 'ana', 'x')).toEqual({ ok: false, code: 'OutOfRange' });
    expect(readdirSync(team)).toEqual([]);
  });

  it('sin carpeta del equipo: NoTeamFolder', () => {
    expect(saveTeamParams(null, teamParams, 'ana', 'x')).toEqual({ ok: false, code: 'NoTeamFolder' });
  });

  it('carpeta que no se puede escribir: CannotWrite', () => {
    const notAFolder = path.join(dir, 'archivo');
    writeFileSync(notAFolder, 'x');

    expect(saveTeamParams(notAFolder, teamParams, 'ana', 'x')).toEqual({ ok: false, code: 'CannotWrite' });
  });
});

describe('sameParams', () => {
  it('compara valores, no referencias', () => {
    expect(sameParams(ANNEX_A_PARAMS, structuredClone(ANNEX_A_PARAMS))).toBe(true);
    expect(sameParams(ANNEX_A_PARAMS, teamParams)).toBe(false);
    expect(sameParams(ANNEX_A_PARAMS, { ...ANNEX_A_PARAMS, durationRanges: [2, 4, 8, 15] })).toBe(false);
  });
});

describe('levelNoticeFor — instantánea y aviso (CA-27)', () => {
  let db: DatabaseSync;
  let repo: ProjectRepository;

  const general: GeneralData = {
    name: 'Proyecto CA-27',
    businessOwner: null,
    itBusinessPartner: null,
    projectManager: null,
    sponsor: null,
    location: null,
    phase: null,
    status: null,
    startDate: '2027-01-04',
    plannedEndDate: '2027-07-03',
    approvedBudgetUsd: 300_000,
    executedBudgetUsd: null,
    scheduleProgressPct: null,
    pendingDecision: null,
    statusComment: null,
    projectType: null,
  };

  beforeEach(() => {
    db = openDatabase(path.join(dir, 'pulse.db'));
    const migrated = migrate(db, pmoMigrations);
    if (!migrated.ok) throw new Error(migrated.message);
    repo = createProjectRepository(db, () => '2026-12-04T10:00:00Z');
    repo.create('P-001', general);
    repo.updateSection('P-001', 'classification', {
      factors: {
        businessImpact: 5,
        techComplexity: 4,
        implementationComplexity: 4,
        dependencies: 3,
        operationalCriticality: 4,
        areasInvolved: 4,
        vendorCount: 3,
        residualRisk: 3,
      },
      techChecklist: null,
      techForced: true,
      anchors: { cyber: 1, ot: 1, regulatory: 1, continuity: 1 },
    });
  });
  afterEach(() => {
    if (db.isOpen) db.close();
  });

  function calculateAndSnapshot(): void {
    const { params } = readTeamParams(team);
    const project = repo.get('P-001');
    if (project === null) throw new Error('falta P-001');
    const result = classify(toClassificationInput(project), params);
    repo.saveSnapshot('P-001', params, result.kind === 'classified' ? result.level : null);
  }

  it('CA-27: calculado con el Anexo A (3,70 Estándar); el equipo cambia Impacto a 20 % y Proveedores a 3 %; al abrir: 3,80 Estratégico y el aviso', () => {
    calculateAndSnapshot();
    const saved = repo.get('P-001');
    expect(saved?.lastLevel).toBe('Estándar');
    expect(saved?.paramsSnapshot).toEqual(ANNEX_A_PARAMS);

    saveTeamParams(team, teamParams, 'luis', '2026-12-05T10:00:00Z');
    const opened = repo.get('P-001');
    if (opened === null) throw new Error('falta P-001');
    const now = readTeamParams(team).params;
    const result = classify(toClassificationInput(opened), now);

    expect(result.kind === 'classified' && [result.weightedScore, result.level]).toEqual([
      3.8,
      'Estratégico',
    ]);
    expect(levelNoticeFor(opened, now)).toBe(
      'El nivel pasó de Estándar a Estratégico por cambio de parámetros',
    );
  });

  it('CA-27: con los mismos parámetros no hay aviso', () => {
    calculateAndSnapshot();
    const opened = repo.get('P-001');
    if (opened === null) throw new Error('falta P-001');

    expect(levelNoticeFor(opened, structuredClone(ANNEX_A_PARAMS))).toBeNull();
  });

  it('CA-27: sin instantánea (nunca calculado) no hay aviso', () => {
    const opened = repo.get('P-001');
    if (opened === null) throw new Error('falta P-001');

    expect(levelNoticeFor(opened, teamParams)).toBeNull();
  });

  it('CA-27: parámetros distintos que no cambian el nivel: sin aviso', () => {
    calculateAndSnapshot();
    const opened = repo.get('P-001');
    if (opened === null) throw new Error('falta P-001');
    const tiny = { ...ANNEX_A_PARAMS, budgetRanges: [50_000, 150_000, 500_000, 2_500_000] as const };

    expect(levelNoticeFor(opened, tiny)).toBeNull();
  });
});
