import { readFileSync } from 'node:fs';
import path from 'node:path';
import { energyPlantPort } from '../modules/energy-plants/domain/port';

// Apoyo de pruebas: el texto de una copia publicada de planta (esquema v4), con datos inventados. Parte de la copia
// versionada de ejemplo y le pone un Levantamiento real del módulo de plantas.

const BASE = path.resolve(
  import.meta.dirname,
  '../../fixtures/copia-publicada-v3/ana/pmo-proyecto/P-001.json',
);

export interface PlantCopyOptions {
  appVersion?: string;
  name?: string;
  manager?: string;
  /** `null` = proyecto que no es planta (la copia queda en v3). Por omisión, una planta nueva. */
  plant?: unknown;
}

export function plantCopyText(projectId: string, options: PlantCopyOptions = {}): string {
  const copy = JSON.parse(readFileSync(BASE, 'utf8')) as {
    meta: Record<string, unknown>;
    data: { general: Record<string, unknown> } & Record<string, unknown>;
  };
  const plant = options.plant === undefined ? energyPlantPort.empty() : options.plant;
  copy.meta.projectId = projectId;
  copy.meta.appVersion = options.appVersion ?? '2.1.0';
  copy.data.general.name = options.name ?? `Planta de ejemplo ${projectId}`;
  if (options.manager !== undefined) copy.data.general.projectManager = options.manager;
  if (plant !== null) {
    copy.meta.schemaVersion = 4;
    copy.data.plant = plant;
  }
  return JSON.stringify(copy);
}
