import { tolerantKey } from './cells';
import type { PortfolioProject } from './model';

// Fusión de repetidos (T106; formato de lectura §9). Función pura: no lee disco ni reloj y no muta la entrada.

export interface MergeResult {
  projects: PortfolioProject[];
  warnings: string[];
}

interface Entry {
  /** Posición en la entrada (el «orden de archivo»). */
  index: number;
  project: PortfolioProject;
}

/** Clave del autor para compararlo, o `null` si es desconocido (un desconocido nunca es igual a otro). */
const authorKey = (project: PortfolioProject): string | null => {
  const { author } = project.source;
  if (author === null) return null;
  const key = tolerantKey(author);
  return key === '' ? null : key;
};

const instant = (iso: string): number => {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? Number.NEGATIVE_INFINITY : t;
};

/** ¿`a` gana a `b`? La lectura más reciente; en empate, la copia JSON; si no, la primera del orden de archivo. */
const beats = (a: Entry, b: Entry): boolean => {
  const ta = instant(a.project.source.updatedAt);
  const tb = instant(b.project.source.updatedAt);
  if (ta !== tb) return ta > tb;
  const aJson = a.project.source.format === 'json';
  const bJson = b.project.source.format === 'json';
  if (aJson !== bJson) return aJson;
  return a.index < b.index;
};

/** Sufijo A..Z y, pasadas 26, AA, AB... (n empieza en 0). */
const suffix = (n: number): string => {
  let s = '';
  let rest = n;
  do {
    s = String.fromCharCode(65 + (rest % 26)) + s;
    rest = Math.floor(rest / 26) - 1;
  } while (rest >= 0);
  return s;
};

const joinLabels = (labels: string[]): string => {
  const quoted = labels.map((l) => `«${l}»`);
  const last = quoted[quoted.length - 1] ?? '';
  return quoted.length === 1 ? last : `${quoted.slice(0, -1).join(', ')} y en ${last}`;
};

const withWarning = (project: PortfolioProject, key: string, warning: string): PortfolioProject => ({
  ...project,
  key,
  warnings: [...project.warnings, warning],
});

/**
 * Fusiona los proyectos de todos los archivos (en orden de archivo).
 * - Mismo ID y mismo autor (ambos conocidos e iguales por clave tolerante): una sola lectura, la más reciente.
 *   En dos formatos distintos es silencioso; en el mismo formato avisa de la copia duplicada.
 * - Mismo ID y autor distinto o desconocido: se conservan todas con `key` = `ID·A`, `ID·B`... y un aviso.
 * `sourceId` no cambia nunca; solo cambia `key`.
 */
export function mergeProjects(projects: PortfolioProject[]): MergeResult {
  const groups = new Map<string, Entry[]>();
  projects.forEach((project, index) => {
    const group = groups.get(project.sourceId);
    if (group) group.push({ index, project });
    else groups.set(project.sourceId, [{ index, project }]);
  });

  const out = new Map<number, PortfolioProject>();
  const warnings: string[] = [];

  for (const [id, entries] of groups) {
    // Paso 2: colapsa las lecturas del mismo autor.
    const byAuthor = new Map<string, Entry[]>();
    const classes: Entry[][] = [];
    for (const entry of entries) {
      const key = authorKey(entry.project);
      const known = key === null ? undefined : byAuthor.get(key);
      if (known) known.push(entry);
      else {
        const created = [entry];
        classes.push(created);
        if (key !== null) byAuthor.set(key, created);
      }
    }

    const survivors: Entry[] = [];
    const duplicateNotes = new Map<number, string>();
    for (const cls of classes) {
      const winner = cls.reduce((best, e) => (beats(e, best) ? e : best));
      survivors.push(winner);
      const formats = cls.map((e) => e.project.source.format);
      if (new Set(formats).size < formats.length) {
        const label = winner.project.source.label;
        const note = `El proyecto ${id} de «${label}» está en ${String(cls.length)} copias duplicadas del mismo formato. Se usa la copia más reciente; quita las demás.`;
        warnings.push(note);
        duplicateNotes.set(winner.index, note);
      }
    }
    survivors.sort((a, b) => a.index - b.index);

    const [only] = survivors;
    if (survivors.length === 1 && only) {
      const note = duplicateNotes.get(only.index);
      out.set(
        only.index,
        note === undefined ? only.project : withWarning(only.project, only.project.key, note),
      );
      continue;
    }

    // Paso 3 y 4: autores distintos o desconocidos conservan todas, con sufijo y aviso visible.
    const keyed = survivors.map((e, i) => ({ e, key: `${id}·${suffix(i)}` }));
    const labels = survivors.map((e) => e.project.source.label);
    const names = keyed.map((k) => k.key);
    const lastName = names[names.length - 1] ?? '';
    const asNames = names.length === 1 ? lastName : `${names.slice(0, -1).join(', ')} y ${lastName}`;
    const warning = `El ID ${id} está en ${joinLabels(labels)}. Aparecen como ${asNames} para no mezclarlos; corrígelo en el archivo.`;
    warnings.push(warning);
    for (const { e, key } of keyed) {
      const note = duplicateNotes.get(e.index);
      const base = note === undefined ? e.project : withWarning(e.project, e.project.key, note);
      out.set(e.index, withWarning(base, key, warning));
    }
  }

  return {
    projects: [...out.entries()].sort(([a], [b]) => a - b).map(([, p]) => p),
    warnings,
  };
}
