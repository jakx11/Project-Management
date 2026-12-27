import { RequiredNote } from '../../../renderer/ui/fields';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import type { Client, ProjectSummary, SetupState } from '../../../renderer/api';
import { go, hrefOf } from '../../../renderer/route';
import { Dialog } from '../../../renderer/ui/Dialog';
import { PageHeader } from '../../../renderer/ui/PageHeader';
import { SortIcon, StateIcon, TrashIcon } from '../../../renderer/ui/icons';
import { HealthPill, Pill } from '../../../renderer/ui/Pill';
import type { HealthStatus } from '../domain/types';
import type { ScheduleMode } from '../model';
import { UI_TEXTS } from '../import/reasons';
import { DeleteProjectDialogs } from './DeleteProjectDialogs';
import { longDate, todayIso, when } from '../../../renderer/ui/format';
import { GeneralFields, type GeneralFieldProps } from './GeneralFields';
import {
  formToGeneral,
  GENERAL_FIELDS,
  issuesToErrors,
  type GeneralField,
  type GeneralForm as GeneralValues,
} from './general-form';

// «Mis proyectos» (boceto mis-proyectos.html, CA-01). Pregunta: «¿Cuál de mis proyectos necesita atención primero?».
// La responden el orden por salud y la frase bajo el título.

type SortKey = 'id' | 'name' | 'level' | 'health' | 'status' | 'publication';
type Sort = { key: SortKey; dir: 'asc' | 'desc' };

const HEALTH_RANK: Record<HealthStatus, number> = { Crítico: 0, Atención: 1, Saludable: 2 };
const LEVEL_RANK: Record<string, number> = { Estratégico: 0, Estándar: 1, Simple: 2, 'Sin clasificar': 3 };

const compare = (a: ProjectSummary, b: ProjectSummary, key: SortKey): number => {
  switch (key) {
    case 'id':
      return a.id.localeCompare(b.id);
    case 'name':
      return a.name.localeCompare(b.name, 'es');
    case 'level':
      return (a.isPlant ? 4 : (LEVEL_RANK[a.level] ?? 9)) - (b.isPlant ? 4 : (LEVEL_RANK[b.level] ?? 9));
    case 'health':
      return HEALTH_RANK[a.health] - HEALTH_RANK[b.health] || a.id.localeCompare(b.id);
    case 'status':
      return (a.status ?? '').localeCompare(b.status ?? '', 'es');
    case 'publication':
      return a.publicationStatus.localeCompare(b.publicationStatus, 'es');
  }
};

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: 'id', label: 'ID' },
  { key: 'name', label: 'Proyecto' },
  { key: 'level', label: 'Nivel' },
  { key: 'health', label: 'Salud' },
  { key: 'status', label: 'Estado' },
  { key: 'publication', label: 'Publicación' },
];

type Load =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | {
      status: 'ready';
      projects: ProjectSummary[];
      conflicts: string[];
      /** IDs con una sola copia, de otra persona: la del proyecto no se publicó para no pisarla (hallazgo (a)). */
      blocked: string[];
    };

export function ProjectsList({
  client,
  state,
  onChanged,
}: {
  client: Client;
  state: SetupState;
  /** Vuelve a leer el estado de la app («Reintentar» con un fallo pasajero de la base, T031). */
  onChanged?: () => Promise<void>;
}) {
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [sort, setSort] = useState<Sort>({ key: 'id', dir: 'asc' });
  const [creating, setCreating] = useState(false);
  const [reassigning, setReassigning] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const broken = state.dbState !== 'ok';
  const folderMissing = !state.teamFolderAvailable;

  const fetchAll = useCallback(async (): Promise<Load> => {
    try {
      const [list, problems] = await Promise.all([client.projects.list(), client.teamFolder.problems()]);
      if (!list.ok) return { status: 'error', message: list.message };
      const clashes = problems.ok ? problems.value.flatMap((p) => p.duplicateId ?? []) : [];
      const conflicts = [...new Set(clashes)].filter((id) => list.value.some((project) => project.id === id));
      const blocked = conflicts.filter((id) => clashes.filter((c) => c === id).length === 1);
      return { status: 'ready', projects: list.value, conflicts, blocked };
    } catch {
      return { status: 'error', message: 'No se pudo leer la lista de proyectos. Vuelva a intentarlo.' };
    }
  }, [client]);

  const reload = useCallback(async () => setLoad(await fetchAll()), [fetchAll]);

  useEffect(() => {
    if (broken) return;
    let live = true;
    void fetchAll().then((result) => {
      if (live) setLoad(result);
    });
    return () => {
      live = false;
    };
  }, [fetchAll, broken]);

  const rows = useMemo(() => {
    if (load.status !== 'ready') return [];
    const sorted = [...load.projects].sort((a, b) => compare(a, b, sort.key));
    return sort.dir === 'asc' ? sorted : sorted.reverse();
  }, [load, sort]);

  if (broken) {
    return (
      <Frame
        sub="Sus proyectos no se pueden mostrar ahora."
        count={null}
        canCreate={false}
        canImport={false}
        onCreate={() => undefined}
      >
        <section className="panel section-gap" aria-labelledby="h-lista">
          <div className="panel-h">
            <h2 id="h-lista">Proyectos en su app</h2>
          </div>
          {state.dbCause === 'corrupt' ? (
            <div className="notice">
              <Pill tone="crit">Base no disponible</Pill>
              <p>
                {state.dbError ?? 'No se pudo abrir la base de datos.'} Sus datos no se tocaron; puede
                reconstruir la base desde sus copias publicadas.
              </p>
              <div className="act">
                <a className="btn" href={hrefOf.recover}>
                  Recuperar mis proyectos
                </a>
              </div>
            </div>
          ) : state.dbCause === 'newerVersion' ? (
            <div className="notice">
              <Pill tone="warn">Actualice la app</Pill>
              <p>
                {state.dbError ?? 'La base de datos es de una versión más nueva.'} Instale la versión más
                reciente de PULSE PMO y ábrala de nuevo; no se movió ni se borró nada.
              </p>
            </div>
          ) : (
            <div className="notice">
              <Pill tone="warn">Problema pasajero</Pill>
              <p>
                {state.dbError ?? 'No se pudo abrir la base de datos.'} Puede que otro programa la esté
                usando; no se movió ni se borró nada.
              </p>
              {onChanged === undefined ? null : (
                <div className="act">
                  <button className="btn" type="button" onClick={() => void onChanged()}>
                    Reintentar
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      </Frame>
    );
  }

  const projects = load.status === 'ready' ? load.projects : [];
  const attention = projects.filter((p) => p.health === 'Atención').length;
  const first = [...projects].sort((a, b) => compare(a, b, 'health'))[0];
  const pending = projects.filter((p) => p.publicationStatus !== 'Publicado').length;

  let sub: React.ReactNode;
  if (load.status === 'loading') sub = <span className="sk" style={{ width: 340 }} />;
  else if (load.status === 'error') sub = 'Sus proyectos no se pueden mostrar ahora.';
  else if (projects.length === 0) sub = 'Aún no tiene proyectos en esta app.';
  else if (first !== undefined && first.health !== 'Saludable')
    sub = (
      <>
        Primero <strong>{first.id}</strong>: está en {first.health}
        {first.healthCause === null
          ? ''
          : ` por la señal de ${first.healthCause.signal.toLowerCase()} (${first.healthCause.reason})`}
        .
        {attention - (first.health === 'Atención' ? 1 : 0) > 0
          ? ` ${String(attention - (first.health === 'Atención' ? 1 : 0))} más en Atención.`
          : ''}
      </>
    );
  else sub = 'Todos sus proyectos están Saludables.';

  return (
    <Frame
      sub={sub}
      count={load.status === 'ready' ? projects.length : null}
      canCreate={load.status === 'ready' && !folderMissing}
      canImport
      onCreate={() => setCreating(true)}
    >
      {load.status === 'ready' && load.conflicts.length > 0
        ? load.conflicts.map((id) => (
            <div className="notice section-gap" key={id}>
              <Pill tone="crit">ID repetido</Pill>
              {load.blocked.includes(id) ? (
                <p>
                  <span className="mono">{id}</span> ya lo usa una copia publicada de otra persona. Su
                  proyecto queda pendiente de publicar hasta que reasigne su ID.
                </p>
              ) : (
                <p>
                  <span className="mono">{id}</span> está publicado más de una vez en la carpeta del equipo.
                  Hasta que lo cambie, el portafolio no sabe cuál es cuál.
                </p>
              )}
              <div className="act">
                <button className="btn" type="button" onClick={() => setReassigning(id)}>
                  Reasignar ID
                </button>
              </div>
            </div>
          ))
        : null}
      {folderMissing ? (
        <div className="notice section-gap">
          <Pill tone="warn">Sin carpeta</Pill>
          <p>
            Para crear proyectos, la app necesita la carpeta del equipo: ahí publica las copias y busca los ID
            usados.
          </p>
          <div className="act">
            <a className="btn" href={hrefOf.folder}>
              Elegir carpeta
            </a>
          </div>
        </div>
      ) : null}
      {state.executiveReportFailed === true ? (
        <div className="notice section-gap" role="alert">
          <Pill tone="warn">Reporte ejecutivo</Pill>
          <p>
            No se pudo actualizar el reporte ejecutivo en la carpeta del equipo. La app lo reintenta sola cada
            minuto; el archivo anterior sigue intacto.
          </p>
        </div>
      ) : null}
      <section className="panel section-gap" aria-labelledby="h-lista">
        <div className="panel-h">
          <h2 id="h-lista">Proyectos en su app</h2>
          <span className="meta">
            {load.status === 'ready'
              ? `${String(projects.length)} ${projects.length === 1 ? 'proyecto' : 'proyectos'} · ${String(pending)} pendiente${pending === 1 ? '' : 's'} de publicar`
              : null}
          </span>
        </div>
        {load.status === 'loading' ? (
          <Skeleton />
        ) : load.status === 'error' ? (
          <div className="notice" role="alert">
            <Pill tone="crit">No se pudo leer</Pill>
            <p>{load.message}</p>
            <div className="act">
              <button
                className="btn"
                type="button"
                onClick={() => {
                  setLoad({ status: 'loading' });
                  void reload();
                }}
              >
                Reintentar
              </button>
            </div>
          </div>
        ) : projects.length === 0 ? (
          <div className="empty">
            <p>
              Cree su primer proyecto. Si ya tenía proyectos en otro equipo, recupérelos desde la carpeta del
              equipo.
            </p>
            <a className="link" href={hrefOf.recover}>
              Recuperar mis proyectos
            </a>
          </div>
        ) : (
          <div className="tablewrap">
            <table className="data stackable tbl-proyectos">
              <thead>
                <tr>
                  {COLUMNS.map((c) => (
                    <th
                      key={c.key}
                      aria-sort={
                        sort.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined
                      }
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setSort((s) =>
                            s.key === c.key
                              ? { key: c.key, dir: s.dir === 'asc' ? 'desc' : 'asc' }
                              : { key: c.key, dir: 'asc' },
                          )
                        }
                      >
                        {c.label}
                        {sort.key === c.key ? <SortIcon /> : null}
                      </button>
                    </th>
                  ))}
                  <th>
                    <span className="vh">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <Row key={p.id} project={p} onDelete={() => setDeleting(p.id)} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {creating ? (
        <NewProjectDialog
          client={client}
          onClose={() => setCreating(false)}
          onImport={() => {
            setCreating(false);
            go(hrefOf.import(null));
          }}
          onCreated={(id) => {
            setCreating(false);
            go(hrefOf.project(id));
          }}
        />
      ) : null}
      {deleting === null ? null : (
        <DeleteProjectDialogs
          client={client}
          id={deleting}
          name={projects.find((p) => p.id === deleting)?.name ?? ''}
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            setDeleting(null);
            void reload();
          }}
        />
      )}
      {reassigning === null ? null : (
        <ReassignDialog
          client={client}
          id={reassigning}
          name={projects.find((p) => p.id === reassigning)?.name ?? ''}
          onClose={() => setReassigning(null)}
          onDone={() => {
            setReassigning(null);
            void reload();
          }}
        />
      )}
    </Frame>
  );
}

function Frame({
  sub,
  count,
  canCreate,
  canImport,
  onCreate,
  children,
}: {
  sub: React.ReactNode;
  /** Cuántos proyectos hay; `null` mientras no se sabe. */
  count: number | null;
  canCreate: boolean;
  /** «Importar desde Excel» (D1): con la base abierta; sin carpeta, la importación lo explica (D15). */
  canImport: boolean;
  onCreate: () => void;
  children: React.ReactNode;
}) {
  return (
    <>
      <PageHeader
        eyebrow="PULSE · PMO TI Energía"
        lead="Mis "
        accent="proyectos"
        meta={
          <>
            {count === null ? null : (
              <span>
                <b>{count}</b> {count === 1 ? 'proyecto' : 'proyectos'}
              </span>
            )}
            <span>
              Fecha de corte: <b>{longDate(todayIso())}</b>
            </span>
          </>
        }
      />
      <div className="titlerow">
        <p className="sub">{sub}</p>
        <div className="actions">
          <button className="btn" type="button" disabled={!canImport} onClick={() => go(hrefOf.import(null))}>
            {UI_TEXTS.importFromExcel}
          </button>
          <button className="btn primary" type="button" disabled={!canCreate} onClick={onCreate}>
            Nuevo proyecto
          </button>
        </div>
      </div>
      {children}
    </>
  );
}

function Row({ project: p, onDelete }: { project: ProjectSummary; onDelete: () => void }) {
  return (
    <tr>
      <td style={{ width: 76 }}>
        <span className="mono">{p.id}</span>
      </td>
      <td className="cut">
        <a className="rowlink" href={hrefOf.project(p.id)} title={p.name}>
          <span>{p.name}</span>
        </a>
        {p.projectType === null ? null : <small>{p.projectType}</small>}
      </td>
      <td className="l2" data-label="Nivel">
        {p.isPlant ? (
          <span className="tag">Planta nueva</span>
        ) : p.level === 'Sin clasificar' ? (
          <Pill tone="neutral">Sin clasificar</Pill>
        ) : (
          <span className="tag">{p.level}</span>
        )}
      </td>
      <td className="c3">
        <HealthPill status={p.health} />
        {p.healthCause === null ? null : (
          <small>
            {p.healthCause.signal}: {p.healthCause.reason}
          </small>
        )}
      </td>
      <td className="l2" data-label="Estado">
        {p.status ?? (
          <span className="dash" role="img" aria-label="Sin estado">
            —
          </span>
        )}
      </td>
      <td className="l2" data-label="Publicación">
        {p.publicationStatus === 'Publicado' ? (
          <span className="muted">
            Publicado{p.lastPublishedAt === null ? '' : ` ${when(p.lastPublishedAt)}`}
          </span>
        ) : (
          <Pill tone="warn">Pendiente de publicar</Pill>
        )}
      </td>
      <td className="r">
        <button
          className="btn icon"
          type="button"
          aria-label={`Eliminar proyecto ${p.id}`}
          title={`Eliminar proyecto ${p.id}`}
          onClick={onDelete}
        >
          <TrashIcon />
        </button>
      </td>
    </tr>
  );
}

function Skeleton() {
  return (
    <div className="tablewrap" aria-busy="true">
      <table className="data stackable tbl-proyectos" aria-label="Cargando proyectos">
        <tbody>
          {[0, 1, 2, 3].map((i) => (
            <tr key={i}>
              <td>
                <span className="sk" style={{ width: 44 }} />
              </td>
              <td className="cut">
                <span className="sk" style={{ width: '70%' }} />
              </td>
              <td>
                <span className="sk" style={{ width: 70 }} />
              </td>
              <td>
                <span className="sk" style={{ width: 80, height: 22 }} />
              </td>
              <td>
                <span className="sk" style={{ width: 46 }} />
              </td>
              <td>
                <span className="sk" style={{ width: 110 }} />
              </td>
              <td>
                <span className="sk" style={{ width: 32 }} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Una hoja «Nuevo proyecto» vacía: todo en blanco y el estado «Activo» (como nacía antes). */
const emptyNewForm = (): GeneralValues => ({
  ...(Object.fromEntries(GENERAL_FIELDS.map((f) => [f, ''])) as GeneralValues),
  status: 'Activo',
});

function NewProjectDialog({
  client,
  onClose,
  onImport,
  onCreated,
}: {
  client: Client;
  onClose: () => void;
  /** «Importar desde Excel» en lugar de capturar desde cero (D1). */
  onImport: () => void;
  onCreated: (id: string) => void;
}) {
  const [id, setId] = useState('');
  const [fields, setFields] = useState<GeneralValues>(emptyNewForm);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<GeneralField, string>>>({});
  const [scheduleMode, setScheduleMode] = useState<ScheduleMode>('con');
  const [idError, setIdError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [newPlants, setNewPlants] = useState(false);

  useEffect(() => {
    let live = true;
    void client.projects.proposeId().then((r) => {
      if (!live) return;
      if (r.ok) setId((current) => (current === '' ? r.value : current));
      else setFailure(r.message);
    });
    return () => {
      live = false;
    };
  }, [client]);

  const field = (name: GeneralField): GeneralFieldProps => ({
    value: fields[name],
    onChange: (value) => {
      setFields((f) => ({ ...f, [name]: value }));
      setFieldErrors((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => k !== name)));
    },
    onBlur: () => undefined,
    error: fieldErrors[name],
  });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setIdError(null);
    setFieldErrors({});
    setFailure(null);
    // El mismo formulario y las mismas reglas que «Datos generales»; solo el nombre es obligatorio.
    // Una planta nace siempre con cronograma (S15).
    const converted = formToGeneral(fields, null, newPlants ? 'con' : scheduleMode);
    if (!converted.ok) {
      setFieldErrors(converted.errors);
      return;
    }
    setBusy(true);
    try {
      const result = newPlants
        ? await client.projects.create(id.trim(), converted.value, true)
        : await client.projects.create(id.trim(), converted.value);
      if (result.ok) {
        onCreated(id.trim());
        return;
      }
      if (result.code === 'DuplicateId' || result.code === 'InvalidId') {
        const next = await client.projects.proposeId();
        setIdError(
          result.code === 'DuplicateId'
            ? `${id.trim()} ya existe.${next.ok ? ` El siguiente libre es ${next.value}.` : ''}`
            : result.message,
        );
      } else if (result.code === 'Validation') {
        const mine = issuesToErrors(result.issues ?? []);
        if (Object.keys(mine).length > 0) setFieldErrors(mine);
        else setFailure(result.issues?.map((i) => i.message).join(' ') ?? result.message);
      } else setFailure(result.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      title="Nuevo proyecto"
      onClose={onClose}
      foot={
        <>
          <button className="btn" type="button" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn primary" type="submit" form="form-nuevo" disabled={busy || id === ''}>
            Crear proyecto
          </button>
        </>
      }
    >
      <p className="sub">
        Cree un nuevo proyecto (con el nombre es suficiente para empezar). Todo lo demás es opcional y se
        puede completar o cambiar después, en la pantalla del proyecto.
      </p>
      <div className="notice" style={{ marginBottom: 'var(--s4)' }}>
        <Pill tone="acc">{UI_TEXTS.fromExcelPill}</Pill>
        <p>{UI_TEXTS.alreadyInBook}</p>
        <div className="act">
          <button className="btn small" type="button" onClick={onImport}>
            {UI_TEXTS.importFromExcel}
          </button>
        </div>
      </div>
      <form id="form-nuevo" onSubmit={(e) => void submit(e)} noValidate>
        <RequiredNote />
        <div className="form">
          <div className="field">
            <label htmlFor="f-id" className="req">
              ID del proyecto
            </label>
            <input
              className="input mono"
              id="f-id"
              value={id}
              onChange={(e) => setId(e.target.value)}
              aria-invalid={idError !== null}
              aria-required
              aria-describedby="h-id"
              autoComplete="off"
            />
            {idError === null ? (
              <span className="hint" id="h-id">
                Siguiente libre entre la carpeta del equipo y su app. Puede escribir otro con el formato
                P-000.
              </span>
            ) : (
              <span className="err" id="h-id">
                <StateIcon glyph="crit" />
                {idError}
              </span>
            )}
          </div>
          <NewPlantsToggle value={newPlants} onChange={setNewPlants} />
          {newPlants ? null : <ScheduleModeToggle value={scheduleMode} onChange={setScheduleMode} />}
        </div>
        <GeneralFields field={field} scheduleMode={newPlants ? 'con' : scheduleMode} />
        <div className="form">
          {failure === null ? null : (
            <div className="field wide">
              <span className="err" role="alert">
                <StateIcon glyph="crit" />
                {failure}
              </span>
            </div>
          )}
        </div>
      </form>
    </Dialog>
  );
}

/** «Con cronograma / Sin cronograma» (CA-12). Sin cronograma: fechas e hitos se capturan a mano. */
function ScheduleModeToggle({
  value,
  onChange,
}: {
  value: ScheduleMode;
  onChange: (next: ScheduleMode) => void;
}) {
  return (
    <fieldset className="field wide" style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
      <legend className="label-l">Cronograma del proyecto</legend>
      <div className="toggle-row" style={{ justifyContent: 'flex-start', gap: 'var(--s5)' }}>
        <label>
          <input
            type="radio"
            name="schedule-mode"
            checked={value === 'con'}
            onChange={() => onChange('con')}
          />{' '}
          Con cronograma
        </label>
        <label>
          <input
            type="radio"
            name="schedule-mode"
            checked={value === 'sin'}
            onChange={() => onChange('sin')}
          />{' '}
          Sin cronograma
        </label>
      </div>
      <span className="hint">
        {value === 'sin'
          ? 'Las fechas del proyecto y los hitos se capturan a mano; no hay tareas.'
          : 'Las fechas y los hitos salen de las tareas del cronograma.'}
      </span>
    </fieldset>
  );
}

/** «¿Es proyecto de Plantas Nuevas?» (CA-01): con «Sí» nace una planta, con su Levantamiento en blanco. */
function NewPlantsToggle({ value, onChange }: { value: boolean; onChange: (next: boolean) => void }) {
  return (
    <div className="field wide">
      <div className="toggle-row">
        <span id="l-plantas">¿Es proyecto de Plantas Nuevas?</span>
        <button
          className="btn small"
          type="button"
          role="switch"
          aria-checked={value}
          aria-labelledby="l-plantas"
          aria-describedby={value ? 'h-plantas' : undefined}
          onClick={() => onChange(!value)}
        >
          {value ? 'Sí' : 'No'}
        </button>
      </div>
      {value ? (
        <span className="hint" id="h-plantas">
          Nace con el Levantamiento en blanco (12 pasos y sus compuertas) y el cronograma vacío.
        </span>
      ) : null}
    </div>
  );
}

function ReassignDialog({
  client,
  id,
  name,
  onClose,
  onDone,
}: {
  client: Client;
  id: string;
  name: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const [newId, setNewId] = useState('');
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    void client.projects.proposeId().then((r) => {
      if (!live) return;
      if (r.ok) setNewId((current) => (current === '' ? r.value : current));
      else setFailure(r.message);
    });
    return () => {
      live = false;
    };
  }, [client]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setFailure(null);
    try {
      const result = await client.projects.reassignId(id, newId.trim());
      if (result.ok) onDone();
      else setFailure(result.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      title={
        <>
          Reasignar el ID de su proyecto <span className="mono">{id}</span>
        </>
      }
      onClose={onClose}
      foot={
        <>
          <button className="btn" type="button" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn primary" type="submit" form="form-reasignar" disabled={busy || newId === ''}>
            Cambiar a {newId}
          </button>
        </>
      }
    >
      <p className="sub">
        Su proyecto «{name}» comparte ID con otra copia publicada. Cambie el suyo; la copia vieja se borra de
        la carpeta del equipo y se publica con el ID nuevo.
      </p>
      <form id="form-reasignar" className="field" onSubmit={(e) => void submit(e)} noValidate>
        <RequiredNote />
        <label htmlFor="f-nuevoid" className="req">
          ID nuevo
        </label>
        <input
          className="input mono"
          id="f-nuevoid"
          value={newId}
          onChange={(e) => setNewId(e.target.value)}
          aria-describedby="h-nuevoid"
          aria-required
          autoComplete="off"
        />
        <span className="hint" id="h-nuevoid">
          El siguiente libre. El ID no se vuelve a cambiar después.
        </span>
        {failure === null ? null : (
          <span className="err" role="alert">
            <StateIcon glyph="crit" />
            {failure}
          </span>
        )}
      </form>
    </Dialog>
  );
}
