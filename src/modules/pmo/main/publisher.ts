import { mkdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Project, PublicationStatus } from '../model';
import { PROJECT_ID_PATTERN } from './ids';
import { COPY_MODULE, COPY_SCHEMA_VERSION, COPY_SCHEMAS, type PublishedCopyV2 } from './published-copy';
import type { ProjectRepository } from './repository';

// Publicador (T015; escribe la copia v2, pmo-cronograma T325): cada guardado deja una copia de solo lectura en la carpeta del equipo. Si la carpeta
// no está, el proyecto queda «Pendiente de publicar» y `retryPending` lo publica cuando vuelve (CA-17).
// Quien llama decide cuándo reintentar (al enfocar la app y cada 60 s, T019).

export interface Destination {
  teamFolder: string;
  /** Subcarpeta propia dentro de la carpeta del equipo, o `null` para la raíz. */
  subfolder: string | null;
}

export interface PublisherDeps {
  repo: Pick<ProjectRepository, 'get' | 'list' | 'setPublication'>;
  /** `null` si no hay carpeta del equipo elegida. */
  destination(): Destination | null;
  /** Arma la copia con lo calculado (lo provee el servicio, T018). */
  buildCopy(project: Project): PublishedCopyV2;
  now(): string;
}

export interface Publisher {
  publish(id: string): PublicationStatus;
  retryPending(): { published: string[]; pending: string[] };
  /** Borra la copia propia de `id` (al reasignar un ID, CA-26). `false` si la carpeta no está o no se pudo. */
  unpublish(id: string): boolean;
}

const isDirectory = (dir: string): boolean => {
  try {
    return statSync(dir).isDirectory();
  } catch {
    return false;
  }
};

/** Carpeta de copias, o `null` si la carpeta del equipo no está o la subcarpeta se sale de ella. */
function copiesFolder(destination: Destination | null): string | null {
  if (destination === null || !isDirectory(destination.teamFolder)) return null;
  const root = path.resolve(destination.teamFolder);
  const own = path.resolve(root, destination.subfolder ?? '.');
  const relative = path.relative(root, own);
  if (relative.startsWith('..') || path.isAbsolute(relative)) return null;
  return path.join(own, COPY_MODULE);
}

/** Escritura atómica: temporal + renombrar, para que un lector nunca vea una copia a medias. */
function writeCopy(folder: string, copy: PublishedCopyV2): void {
  // Solo se crean la subcarpeta propia y `pmo-proyecto`; la carpeta del equipo ya se comprobó que existe.
  mkdirSync(folder, { recursive: true });
  const target = path.join(folder, `${copy.meta.projectId}.json`);
  const temp = `${target}.${String(process.pid)}.tmp`;
  try {
    writeFileSync(temp, `${JSON.stringify(copy, null, 2)}\n`, 'utf8');
    renameSync(temp, target);
  } catch (error) {
    rmSync(temp, { force: true });
    throw error;
  }
}

export function createPublisher({ repo, destination, buildCopy, now }: PublisherDeps): Publisher {
  const publishProject = (project: Project): PublicationStatus => {
    const pending = (): PublicationStatus => {
      repo.setPublication(project.id, 'Pendiente de publicar', project.lastPublishedAt);
      return 'Pendiente de publicar';
    };

    const folder = copiesFolder(destination());
    if (folder === null) return pending();

    let copy: PublishedCopyV2;
    try {
      copy = buildCopy(project);
    } catch {
      return pending();
    }
    // Se valida con el esquema de la versión que se publica, tomado de la tabla única (T305).
    if (
      COPY_SCHEMAS[COPY_SCHEMA_VERSION]?.safeParse(copy).success !== true ||
      copy.meta.projectId !== project.id
    )
      return pending();

    try {
      writeCopy(folder, copy);
    } catch {
      return pending();
    }
    repo.setPublication(project.id, 'Publicado', now());
    return 'Publicado';
  };

  return {
    publish(id) {
      const project = repo.get(id);
      if (project === null) throw new Error(`El proyecto ${id} no existe.`);
      return publishProject(project);
    },

    retryPending() {
      const published: string[] = [];
      const pending: string[] = [];
      for (const project of repo.list()) {
        if (project.publicationStatus !== 'Pendiente de publicar') continue;
        (publishProject(project) === 'Publicado' ? published : pending).push(project.id);
      }
      return { published, pending };
    },

    unpublish(id) {
      const folder = copiesFolder(destination());
      // Solo un ID válido llega a armar la ruta: nada de `..` ni separadores.
      if (folder === null || !PROJECT_ID_PATTERN.test(id)) return false;
      try {
        rmSync(path.join(folder, `${id}.json`), { force: true });
        return true;
      } catch {
        return false;
      }
    },
  };
}
