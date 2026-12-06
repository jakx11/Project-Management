import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { classify, type ClassificationInput } from '../domain/classify';
import { levelChangeNotice } from '../domain/level-change';
import { ANNEX_A_PARAMS, WEIGHTED_FACTORS, type TeamParams, type WeightedFactor } from '../domain/types';
import type { Project } from '../model';

// Parámetros del equipo (T014): `<carpeta>/parametros-equipo.json`, compartido por todo el equipo. Es entrada
// no confiable: si falta o no es válido se usan los del Anexo A y se avisa (CA-28), nunca en silencio.

export const PARAMS_FILE = 'parametros-equipo.json';
export const DEFAULT_SOURCE = 'por defecto (Anexo A)';
export type ParamsSource = 'equipo' | typeof DEFAULT_SOURCE;

export interface TeamParamsRead {
  params: TeamParams;
  source: ParamsSource;
  notice: string | null;
}

export type ParamsErrorCode = 'WeightsNot100' | 'OutOfRange' | 'NoTeamFolder' | 'CannotWrite';
export type ParamsResult = { ok: true; value: null } | { ok: false; code: ParamsErrorCode };

const NOTICES = {
  noFolder: 'Se usan los valores por defecto (Anexo A): no hay carpeta del equipo disponible.',
  noFile: 'Se usan los valores por defecto (Anexo A): la carpeta del equipo no tiene parámetros guardados.',
  invalid: 'Se usan los valores por defecto (Anexo A): el archivo de parámetros del equipo no es válido.',
} as const;

const weight = z.number().finite().min(0).max(100);
const limit = z.number().finite().positive();
const ranges = z
  .tuple([limit, limit, limit, limit])
  .refine((r) => r[0] < r[1] && r[1] < r[2] && r[2] < r[3], 'los rangos deben crecer');

const paramsSchema = z.object({
  weights: z.strictObject(
    Object.fromEntries(WEIGHTED_FACTORS.map((f) => [f, weight])) as Record<WeightedFactor, typeof weight>,
  ),
  budgetRanges: ranges,
  durationRanges: ranges,
});

const fileSchema = paramsSchema.extend({
  meta: z.object({ schemaVersion: z.literal(1), savedBy: z.string(), savedAt: z.string() }),
});

const toParams = (p: TeamParams): TeamParams => ({
  weights: p.weights,
  budgetRanges: p.budgetRanges,
  durationRanges: p.durationRanges,
});

const defaults = (notice: string): TeamParamsRead => ({
  params: ANNEX_A_PARAMS,
  source: DEFAULT_SOURCE,
  notice,
});

/** Lee los parámetros del equipo. Nunca lanza. Pesos que no suman 100 se respetan: la clasificación lo dice. */
export function readTeamParams(teamFolder: string | null): TeamParamsRead {
  if (teamFolder === null) return defaults(NOTICES.noFolder);
  let text: string;
  try {
    text = readFileSync(path.join(teamFolder, PARAMS_FILE), 'utf8');
  } catch (error) {
    const missing = typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT';
    return defaults(missing ? NOTICES.noFile : NOTICES.invalid);
  }
  let json: unknown;
  try {
    json = JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text);
  } catch {
    return defaults(NOTICES.invalid);
  }
  const parsed = fileSchema.safeParse(json);
  return parsed.success
    ? { params: toParams(parsed.data), source: 'equipo', notice: null }
    : defaults(NOTICES.invalid);
}

/** Guarda los parámetros para todo el equipo: escritura atómica (temporal + renombrar). */
export function saveTeamParams(
  teamFolder: string | null,
  params: TeamParams,
  savedBy: string,
  savedAt: string,
): ParamsResult {
  if (teamFolder === null) return { ok: false, code: 'NoTeamFolder' };
  if (!paramsSchema.safeParse(params).success) return { ok: false, code: 'OutOfRange' };
  const sum = WEIGHTED_FACTORS.reduce((total, f) => total + params.weights[f], 0);
  if (Math.abs(sum - 100) > 1e-9) return { ok: false, code: 'WeightsNot100' };

  const target = path.join(teamFolder, PARAMS_FILE);
  const temp = `${target}.${String(process.pid)}.tmp`;
  const content = { meta: { schemaVersion: 1, savedBy, savedAt }, ...toParams(params) };
  try {
    writeFileSync(temp, `${JSON.stringify(content, null, 2)}\n`, 'utf8');
    renameSync(temp, target);
  } catch {
    rmSync(temp, { force: true });
    return { ok: false, code: 'CannotWrite' };
  }
  return { ok: true, value: null };
}

export function sameParams(a: TeamParams, b: TeamParams): boolean {
  return (
    WEIGHTED_FACTORS.every((f) => a.weights[f] === b.weights[f]) &&
    a.budgetRanges.every((v, i) => v === b.budgetRanges[i]) &&
    a.durationRanges.every((v, i) => v === b.durationRanges[i])
  );
}

export function toClassificationInput(
  project: Pick<Project, 'general' | 'classification'>,
): ClassificationInput {
  return {
    factors: project.classification.factors,
    techChecklist: project.classification.techChecklist,
    techForced: project.classification.techForced,
    anchors: project.classification.anchors,
    approvedBudgetUsd: project.general.approvedBudgetUsd,
    startDate: project.general.startDate,
    plannedEndDate: project.general.plannedEndDate,
  };
}

/** Aviso de CA-27 al abrir un proyecto: solo si los parámetros actuales difieren de su instantánea. */
export function levelNoticeFor(
  project: Pick<Project, 'general' | 'classification' | 'paramsSnapshot' | 'lastLevel'>,
  current: TeamParams,
): string | null {
  if (project.paramsSnapshot === null || sameParams(project.paramsSnapshot, current)) return null;
  return levelChangeNotice(
    { paramsUsed: project.paramsSnapshot, lastLevel: project.lastLevel, weightedScore: null },
    classify(toClassificationInput(project), current),
  );
}
