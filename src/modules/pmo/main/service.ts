import type { PlantDigest, PlantPort } from '../../../shared/plant/types';
import { loadTemplate } from '../schedule/template';
import type { SignalName } from '../domain/health';
import type { HealthStatus, Level, TeamParams } from '../domain/types';
import type { GeneralData, Project, ProjectStatus, PublicationStatus, Section, SectionRows } from '../model';
import { macroTasks } from '../schedule/macro';
import { normalizeSchedule } from '../schedule/tree';
import { emptySchedule } from '../schedule/types';
import { computeProject, toCopyComputed, type ProjectComputed } from './compute';
import { PROJECT_ID_PATTERN, type IdService } from './ids';
import { levelNoticeFor, type TeamParamsRead } from './params';
import { buildPublishedCopy, type PublishedCopyFile } from './published-copy';
import { syncWithPlant } from './plant-sync';
import type { Publisher } from './publisher';
import {
  draftKey,
  PlantUnreadableError,
  TransferUnreadableError,
  type ProjectRepository,
} from './repository';
import { isSection, validateSection, type ValidationIssue } from './validation';

// Servicio de proyectos (T018): las operaciones `projects.*` de plan §3.2. Orden en `update`: validar →
// transacción (sección + borrar su borrador) → recalcular → instantánea → publicar. Una validación fallida no
// escribe nada.
//
// Los hitos capturados a mano y el % de avance de los datos generales son de **referencia** (pmo-cronograma,
// CR-13, CR-17, CR-19): solo los escribe esta capa al asentar un borrador antiguo de esa sección (D-6); si no, se
// conservan los guardados.

const MILESTONES_READ_ONLY =
  'Los hitos se calculan con base en el cronograma; los capturados a mano quedan como referencia.';

export type ServiceErrorCode =
  | 'InvalidId'
  | 'DuplicateId'
  | 'NotFound'
  | 'NoTeamFolder'
  | 'NoConflict'
  | 'NotOwnConflict'
  | 'NoIdsLeft'
  | 'CannotWrite';

export type ServiceResult<T> =
  | { ok: true; value: T }
  | { ok: false; code: ServiceErrorCode }
  | { ok: false; code: 'Validation'; issues: ValidationIssue[] };

export interface ProjectView extends Project {
  computed: ProjectComputed;
  /** Avisos al abrir: parámetros por defecto (CA-28), cambio de nivel por parámetros (CA-27). */
  notices: string[];
}

export interface ProjectSummary {
  id: string;
  name: string;
  level: Level | 'Sin clasificar';
  health: HealthStatus;
  /** La señal que causa la salud y su texto corto; `null` si el proyecto está Saludable (nota T020 → T022). */
  healthCause: { signal: SignalName; reason: string } | null;
  projectType: string | null;
  status: ProjectStatus | null;
  publicationStatus: PublicationStatus;
  lastPublishedAt: string | null;
  /** Solo en una planta (CA-02), aunque su documento no se pueda leer. */
  isPlant?: true;
  /** Resumen de la planta; `null` si su documento no se puede leer. */
  plant?: PlantDigest | null;
}

export interface ProjectService {
  /** `plant: true` = proyecto de Plantas Nuevas (CA-01). */
  create(id: string, general: unknown, plant?: boolean): ServiceResult<ProjectView>;
  get(id: string): ProjectView | null;
  list(): ProjectSummary[];
  update(id: string, section: Section, rows: unknown): ServiceResult<ProjectView>;
  reassignId(oldId: string, newId: string): ServiceResult<null>;
  /** Elimina el proyecto de la base local (con hijos y borradores) y su copia publicada propia (CA-03). */
  delete(id: string): ServiceResult<null>;
  /** Recalcula con los parámetros actuales, guarda la instantánea, deja «Pendiente de publicar» y publica. Lo usa
   * la importación tras escribir en la base (plan pmo-importacion §3.3, T215). */
  refresh(id: string): ServiceResult<ProjectView>;
}

export interface ProjectServiceDeps {
  repo: ProjectRepository;
  ids: IdService;
  publisher: Publisher;
  teamParams(): TeamParamsRead;
  /** Usuario de Windows de la sesión. */
  author: string;
  /** Hoy en ISO `AAAA-MM-DD` (el dominio no lee el reloj). */
  today(): string;
  /** El módulo de Plantas Nuevas, inyectado desde `src/main`. */
  plant?: PlantPort | undefined;
}

export interface CopyBuilderDeps {
  plant?: PlantPort | undefined;
  currentParams(): TeamParams;
  author: string;
  appVersion: string;
  now(): string;
  today(): string;
}

/** `buildCopy` del publicador: la copia lleva lo calculado con los parámetros de la instantánea. */
export function makeBuildCopy(deps: CopyBuilderDeps): (project: Project) => PublishedCopyFile {
  return (project) => {
    const params = project.paramsSnapshot ?? deps.currentParams();
    return buildPublishedCopy(project, {
      computed: toCopyComputed(computeProject(project, params, deps.today(), deps.plant)),
      paramsUsed: params,
      author: deps.author,
      publishedAt: deps.now(),
      appVersion: deps.appVersion,
    });
  };
}

const levelOf = (computed: ProjectComputed): Level | null =>
  computed.classification.kind === 'classified' ? computed.classification.level : null;

function healthCauseOf(computed: ProjectComputed): ProjectSummary['healthCause'] {
  const { cause, signals } = computed.health;
  const signal = cause === undefined ? undefined : signals.find((s) => s.name === cause);
  return cause === undefined || signal === undefined ? null : { signal: cause, reason: signal.reason };
}

/** `2027-12-01` → `01/12/2027`, para los mensajes. */
const esDay = (iso: string): string => iso.split('-').reverse().join('/');

export function createProjectService(deps: ProjectServiceDeps): ProjectService {
  const { repo, ids, publisher, teamParams, today, plant: plantPort } = deps;

  const digestOf = (project: Project): PlantDigest | null =>
    project.plant === null || plantPort === undefined
      ? null
      : plantPort.digest(project.plant, { location: project.general.location });

  /** Deja el proyecto de acuerdo con su Levantamiento; con `plant`, guarda también el documento. */
  const syncPlant = (project: Project, plant?: Project['plant']): void => {
    const digest = digestOf(plant === undefined ? project : { ...project, plant });
    if (digest === null) return;
    const previous = plant === undefined ? null : digestOf(project);
    const { general, schedule } = syncWithPlant(project.general, project.schedule, digest, previous);
    const unchanged =
      plant === undefined &&
      JSON.stringify([general, schedule]) === JSON.stringify([project.general, project.schedule]);
    if (!unchanged) repo.savePlant(project.id, { general, schedule, ...(plant == null ? {} : { plant }) });
  };

  const view = (project: Project): ProjectView => {
    const read = teamParams();
    const notices = [read.notice, levelNoticeFor(project, read.params)].filter(
      (n): n is string => n !== null,
    );
    const digest = digestOf(project);
    const unfitted = digest === null ? [] : syncWithPlant(project.general, project.schedule, digest).unfitted;
    if (unfitted.length > 0)
      notices.push(
        `No caben en las Fechas clave del cronograma (máximo 12): ${unfitted.join(', ')}. Quite alguna fecha clave propia.`,
      );
    const cod = digest?.cod ?? null;
    if (cod !== null && project.general.startDate !== null && cod < project.general.startDate)
      notices.push(
        `La fecha de COD del Levantamiento (${esDay(cod)}) es anterior al inicio planificado del proyecto y no se usa como fin planificado. Corrija una de las dos.`,
      );
    return { ...project, computed: computeProject(project, read.params, today(), plantPort), notices };
  };

  /**
   * Una planta nueva nace con las actividades del protocolo (spec plantas-cronograma, CP-01): fechadas desde la fecha
   * de inicio y con las fechas clave oficiales ligadas a las suyas.
   */
  const seedPlantSchedule = (project: Project, port: PlantPort) => {
    const digest = port.digest(project.plant ?? port.empty(), { location: project.general.location });
    const { schedule } = syncWithPlant(project.general, emptySchedule(), digest);
    return repo.updateSection(
      project.id,
      'schedule',
      loadTemplate(schedule, port.scheduleTemplate, project.general.startDate, digest.keyDates),
    );
  };

  /** El proyecto para la lista: completo, o sin el documento que esté dañado. */
  const readable = (id: string): Project | null => {
    try {
      return repo.get(id);
    } catch (error) {
      if (error instanceof TransferUnreadableError || error instanceof PlantUnreadableError)
        return repo.getIgnoringTransfer(id);
      throw error;
    }
  };

  /** Recalcula con los parámetros actuales, guarda la instantánea y publica. */
  const refresh = (id: string): ServiceResult<ProjectView> => {
    const stored = repo.get(id);
    if (stored === null) return { ok: false, code: 'NotFound' };
    // Una importación o los datos generales no pueden dejar el proyecto en contra de su Levantamiento.
    syncPlant(stored);
    const project = repo.get(id) ?? stored;
    const params = teamParams().params;
    repo.saveSnapshot(id, params, levelOf(computeProject(project, params, today(), plantPort)));
    // Pendiente hasta que la copia nueva quede escrita: si algo falla o el proceso cae antes, `retryPending`
    // la vuelve a intentar en lugar de dejar «Publicado» con una copia vieja (CA-17).
    repo.setPublication(id, 'Pendiente de publicar', project.lastPublishedAt);
    publisher.publish(id);
    const saved = repo.get(id);
    return saved === null ? { ok: false, code: 'NotFound' } : { ok: true, value: view(saved) };
  };

  return {
    create(id, general, plant = false) {
      const validated = validateSection('general', general);
      if (!validated.ok) return { ok: false, code: 'Validation', issues: validated.issues };
      if (!PROJECT_ID_PATTERN.test(id)) return { ok: false, code: 'InvalidId' };
      const available = ids.isAvailable(id);
      if (!available.ok) return { ok: false, code: available.code };
      if (!available.value) return { ok: false, code: 'DuplicateId' };
      if (plant && plantPort === undefined)
        return {
          ok: false,
          code: 'Validation',
          issues: [{ field: 'plant', message: 'El módulo de Plantas Nuevas no está disponible.' }],
        };
      // El % de avance de referencia no se captura: un proyecto nuevo lo tiene vacío. Una planta trabaja con
      // cronograma (S2).
      const data: GeneralData = {
        ...(validated.value satisfies GeneralData),
        scheduleProgressPct: null,
        ...(plant ? { scheduleMode: 'con' as const } : {}),
      };
      const created = repo.create(id, data, plant ? plantPort?.empty() : undefined);
      if (!created.ok) return { ok: false, code: created.code };
      // CA-10: un proyecto nuevo con cronograma nace con las 4 macro; una planta, con las actividades del protocolo.
      const seeded =
        plant && plantPort !== undefined
          ? seedPlantSchedule(created.value, plantPort)
          : created.value.general.scheduleMode !== 'sin'
            ? repo.updateSection(id, 'schedule', { ...emptySchedule(), tasks: macroTasks() })
            : null;
      if (seeded !== null && !seeded.ok) return { ok: false, code: seeded.code };
      return refresh(id);
    },

    get(id) {
      const project = repo.get(id);
      return project === null ? null : view(project);
    },

    list() {
      const params = teamParams().params;
      return repo
        .listIds()
        .flatMap((id) => {
          // Un documento de transferencia dañado no esconde el proyecto de la lista: se abre y ahí se dice (T416).
          const project = readable(id);
          return project === null ? [] : [project];
        })
        .map((project) => {
          const computed = computeProject(project, params, today(), plantPort);
          return {
            ...(repo.hasPlant(project.id) ? { isPlant: true as const, plant: computed.plant } : {}),
            id: project.id,
            name: project.general.name,
            level: levelOf(computed) ?? 'Sin clasificar',
            health: computed.health.status,
            healthCause: healthCauseOf(computed),
            projectType: project.general.projectType,
            status: project.general.status,
            publicationStatus: project.publicationStatus,
            lastPublishedAt: project.lastPublishedAt,
          };
        });
    },

    update(id, section, rows) {
      if (!isSection(section))
        return {
          ok: false,
          code: 'Validation',
          issues: [{ field: String(section), message: `La sección «${String(section)}» no existe.` }],
        };
      // Guardar un documento sobrescribe el dañado; cualquier otra sección no se edita a ciegas.
      let project: Project | null;
      try {
        project = repo.get(id);
      } catch (error) {
        const overwrites =
          (error instanceof TransferUnreadableError && section === 'transfer') ||
          (error instanceof PlantUnreadableError && section === 'plant');
        if (!overwrites) throw error;
        project = repo.getIgnoringTransfer(id);
      }
      if (section === 'plant' && project !== null && !repo.hasPlant(id))
        return {
          ok: false,
          code: 'Validation',
          issues: [{ field: 'plant', message: 'Este proyecto no es de Plantas Nuevas.' }],
        };
      const stored = project?.[section as Exclude<Section, 'general'>];
      // D-6: solo un borrador antiguo (de esa sección, con el campo de referencia) deja escribir hitos o %.
      const oldDraft = (): boolean => {
        const draft = repo.getDraft(draftKey(id, section));
        if (draft === null) return false;
        return section === 'general' ? 'scheduleProgressPct' in draft : true;
      };
      // En modo «sin» cronograma los hitos se capturan a mano (S7): la regla de «referencia» solo rige con cronograma.
      if (
        project !== null &&
        section === 'milestones' &&
        project.general.scheduleMode !== 'sin' &&
        !oldDraft()
      )
        return {
          ok: false,
          code: 'Validation',
          issues: [{ field: 'milestones', message: MILESTONES_READ_ONLY }],
        };
      // El COD es el fin planificado: un inicio posterior a él se rechaza en el inicio, antes que ninguna otra regla.
      if (section === 'general' && project !== null) {
        const cod = digestOf(project)?.cod ?? null;
        const start = (rows as Partial<GeneralData> | null)?.startDate;
        // Solo al cambiarlo: un inicio que ya venía posterior (importación) no bloquea el resto del formulario.
        if (cod !== null && typeof start === 'string' && start !== project.general.startDate && cod < start)
          return {
            ok: false,
            code: 'Validation',
            issues: [
              {
                field: 'general.startDate',
                message: `El inicio planificado del proyecto no puede ser posterior al COD del Levantamiento (${esDay(cod)}). Cambie primero el COD en Levantamiento > Fechas.`,
              },
            ],
          };
      }
      const validated = validateSection(section, rows, stored, plantPort);
      if (!validated.ok) return { ok: false, code: 'Validation', issues: validated.issues };
      let value = validated.value as SectionRows[typeof section];
      // El cronograma se guarda en orden de árbol y con las tareas que tienen subtareas calculadas.
      if (section === 'schedule') value = normalizeSchedule(value as SectionRows['schedule']);
      if (section === 'general' && project !== null && !oldDraft())
        value = {
          ...(value as GeneralData),
          scheduleProgressPct: project.general.scheduleProgressPct,
        } as SectionRows[typeof section];
      if (section === 'plant' && project !== null) {
        const plant = value as Project['plant'];
        const cod = digestOf({ ...project, plant })?.cod ?? null;
        const { startDate } = project.general;
        if (cod !== null && startDate !== null && cod < startDate)
          return {
            ok: false,
            code: 'Validation',
            issues: [
              {
                field: 'plant.dates.cod.date',
                message: 'El COD debe ser igual o posterior al inicio planificado del proyecto.',
              },
            ],
          };
        syncPlant(project, plant);
        repo.recordProgress(id, today());
        return refresh(id);
      }
      const updated = repo.updateSection(id, section, value);
      if (!updated.ok) return { ok: false, code: updated.code };
      if (section === 'schedule') repo.recordProgress(id, today());
      return refresh(id);
    },

    reassignId(oldId, newId) {
      const conflicts = ids.findIdConflicts();
      if (!conflicts.ok) return { ok: false, code: conflicts.code };
      const conflict = conflicts.value.find((c) => c.id === oldId);
      if (conflict === undefined) return { ok: false, code: 'NoConflict' };
      const project = repo.getIgnoringTransfer(oldId);
      if (project === null) return { ok: false, code: 'NotFound' };
      // Nota T013→T018: solo se reasigna si una copia del choque es de esta persona, o si su proyecto aún no se
      // publicó. Un choque entre copias de otras personas no se resuelve cambiando el ID de este proyecto.
      // Excepción (hallazgo (a), 2026-12-11): una sola copia, de otra persona, es el choque con este proyecto, cuya
      // copia no se escribió para no pisarla; se resuelve reasignando su ID.
      const blocked = conflict.files.length === 1;
      if (!blocked && !conflict.authors.includes(deps.author) && project.lastPublishedAt !== null)
        return { ok: false, code: 'NotOwnConflict' };
      const reassigned = ids.reassignId(oldId, newId);
      if (!reassigned.ok) return { ok: false, code: reassigned.code };
      // Sin borrar la copia vieja propia el choque sigue, y el ID viejo ya no existiría para resolverlo desde la
      // app (archivo bloqueado por OneDrive, p. ej.): se deshace el cambio de ID y se vuelve a publicar.
      if (!publisher.unpublish(oldId)) {
        repo.renameId(newId, oldId);
        publisher.publish(oldId);
        return { ok: false, code: 'CannotWrite' };
      }
      publisher.publish(newId);
      return { ok: true, value: null };
    },

    delete(id) {
      if (repo.get(id) === null) return { ok: false, code: 'NotFound' };
      // Primero se retira la copia propia: si no se pudo (carpeta desconectada, archivo bloqueado), la base no se toca y
      // el proyecto sigue ahí; de lo contrario la copia fantasma reaparecería en «Recuperar mis proyectos». La copia
      // de otras personas nunca se toca (`unpublish` solo borra la propia).
      const retired = ((): boolean => {
        try {
          return publisher.unpublish(id);
        } catch {
          return false;
        }
      })();
      if (!retired) return { ok: false, code: 'CannotWrite' };
      const removed = repo.remove(id);
      return removed.ok ? { ok: true, value: null } : { ok: false, code: 'NotFound' };
    },

    refresh,
  };
}
