import type { PlantPort } from '../../../shared/plant/types';
import { WEIGHTED_FACTORS } from '../domain/types';
import type { PublishedCopy } from '../main/published-copy';
import type { ClassificationData } from '../model';
import { digest } from '../schedule/vigentes';
import { digest as transferDigest } from '../transfer/digest';
import type { FileInfo, PortfolioProject, ProjectContent, Ranges } from './model';
import type { WorkbookRead } from './read-workbook';
import { standardRanges, standardWeights, validLimits, validWeights } from './team-params';

// Normalizador (T105): lleva lo leído de un libro `.xlsx` y lo leído de una copia JSON publicada al mismo modelo
// `PortfolioProject`. Funciones puras: la fecha de modificación del archivo entra como dato.

export interface FileMeta {
  /** Identifica el archivo (nombre o ruta relativa a la carpeta del equipo). */
  file: string;
  /** Fecha-hora ISO de modificación del archivo: la de lectura de un libro original. */
  modifiedAt: string;
}

export interface Normalized {
  projects: PortfolioProject[];
  info: FileInfo;
}

/**
 * Etiqueta corta del archivo (formato §5): el autor si lo hay; si no, el nombre sin extensión, sin número inicial
 * `NN_` y sin el prefijo `PULSE_(Herramienta_de_)Datos(_de_Proyectos)`, con los guiones bajos como espacios.
 */
export function fileLabel(file: string, author: string | null): string {
  if (author !== null) return author;
  const name = file.split(/[\\/]/).pop() ?? file;
  const base = name.replace(/\.[^.]*$/, '');
  const stripped = base.replace(/^\d+_/, '').replace(/^PULSE_(Herramienta_de_)?Datos(_de_Proyectos)?_?/i, '');
  const label = (stripped === '' ? base.replace(/^\d+_/, '') : stripped).replace(/_/g, ' ').trim();
  return label === '' ? name : label;
}

/** Un libro leído → sus proyectos con su origen. Un libro original usa la fecha de modificación del archivo. */
export function fromWorkbook(read: WorkbookRead, meta: FileMeta): Normalized {
  const label = fileLabel(meta.file, read.author);
  const updatedAt = read.generatedAt ?? meta.modifiedAt;
  const source = { file: meta.file, label, author: read.author, updatedAt, format: 'xlsx' } as const;
  const projects = read.projects.map((p): PortfolioProject => ({
    ...p,
    key: p.sourceId,
    source: { ...source },
    transferDigest: null,
    transferIssue: null,
  }));
  return {
    projects,
    info: {
      ...source,
      kind:
        read.scheduleBook !== undefined
          ? 'cronograma'
          : read.transferBook !== undefined
            ? 'transferencia'
            : 'proyectos',
      projectCount: projects.length,
      idRange: read.idRange,
    },
  };
}

/** El valor manual de Complejidad tecnológica solo cuenta si está forzado: si no, no se guarda. */
const canonicalClassification = (c: ClassificationData): ClassificationData => ({
  ...c,
  factors: { ...c.factors, techComplexity: c.techForced ? c.factors.techComplexity : null },
});

/** Una copia JSON publicada (ya validada por esquema) → su proyecto con su origen. */
export function fromPublishedCopy(copy: PublishedCopy, file: string, plantPort?: PlantPort): Normalized {
  const { meta, paramsUsed, data } = copy;
  const warnings: string[] = [];

  // Los pesos de la copia vienen en % (suman 100) y el modelo los guarda como fracción.
  let weights = validWeights(WEIGHTED_FACTORS.map((f) => paramsUsed.weights[f] / 100));
  let weightsSource: ProjectContent['weightsSource'] = 'copia';
  if (weights === null) {
    weights = standardWeights();
    weightsSource = 'estándar';
    warnings.push(
      'Los pesos de los factores de la copia no suman 100 %; se usaron los pesos estándar de la metodología.',
    );
  }
  const budget = validLimits(paramsUsed.budgetRanges);
  const duration = validLimits(paramsUsed.durationRanges);
  let ranges: Ranges = standardRanges();
  let rangesSource: ProjectContent['rangesSource'] = 'estándar';
  if (budget !== null && duration !== null) {
    ranges = { budget, duration };
    rangesSource = 'copia';
  } else {
    warnings.push('Los rangos de Presupuesto o Duración de la copia no son válidos; se usaron los estándar.');
  }

  const source = {
    file,
    label: meta.author,
    author: meta.author,
    updatedAt: meta.publishedAt,
    format: 'json',
  } as const;
  const project: PortfolioProject = {
    key: meta.projectId,
    sourceId: meta.projectId,
    source: { ...source },
    general: data.general,
    classification: canonicalClassification(data.classification),
    weights,
    weightsSource,
    ranges,
    rangesSource,
    controlPoints: data.controlPoints,
    milestones: data.milestones,
    raid: data.raid,
    tests: data.tests,
    benefits: data.benefits,
    // Una v1 no tiene cronograma (`upgradeV1` lo deja vacío): sus hitos y % son la referencia (CR-47).
    scheduleDigest: meta.schemaVersion === 1 ? null : digest(data.schedule),
    ...(meta.schemaVersion === 1 || data.schedule.keyDates.length === 0
      ? {}
      : { keyDates: data.schedule.keyDates }),
    transferDigest: copy.transfer === null ? null : transferDigest(copy.transfer),
    transferIssue: copy.transferIssue,
    ...(copy.plant === null || plantPort === undefined
      ? {}
      : {
          plantDigest: plantPort.digest(copy.plant, { location: data.general.location }),
          plantReport: plantPort.report(copy.plant, { location: data.general.location }),
        }),
    ...(copy.plantIssue === null ? {} : { plantIssue: copy.plantIssue }),
    warnings: copy.plantIssue === null ? warnings : [...warnings, copy.plantIssue],
  };
  return { projects: [project], info: { ...source, kind: 'proyectos', projectCount: 1, idRange: null } };
}
