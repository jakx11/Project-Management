import { useCallback, useEffect, useState } from 'react';
import type {
  Client,
  FolderProblem,
  ProjectSummary,
  RecoveryFailure,
  ScanResult,
  SetupState,
} from '../../../renderer/api';
import { hrefOf } from '../../../renderer/route';
import { Dialog } from '../../../renderer/ui/Dialog';
import { StateIcon } from '../../../renderer/ui/icons';
import { PageHeader } from '../../../renderer/ui/PageHeader';
import { Pill } from '../../../renderer/ui/Pill';
import { when } from '../../../renderer/ui/format';

// «Recuperar mis proyectos» (boceto recuperar.html, CA-18). Pregunta: «¿Qué copias mías hay en la carpeta del equipo,
// y cuáles traigo a esta app?». Con la base dañada (`MigrationFailed`) el mismo botón la aparta y crea una nueva (T026).
// Solo si está rota de verdad (`dbCause: 'corrupt'`, T031): una base más nueva pide actualizar la app y un fallo
// pasajero ofrece reintentar; en esos dos casos no se aparta nada.

type Load =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | {
      status: 'ready';
      scan: ScanResult;
      problems: FolderProblem[];
      local: Map<string, ProjectSummary>;
      at: string;
    };

const lastSegment = (file: string) => file.split(/[\\/]/).pop() ?? file;

/** Ruta relativa a la carpeta del equipo, para que se lea en una línea. */
function relative(file: string, folder: string | undefined): string {
  if (folder !== undefined && file.toLowerCase().startsWith(folder.toLowerCase()))
    return file.slice(folder.length).replace(/^[\\/]+/, '');
  return file;
}

/** `P-005, P-011 y P-014`. */
const joinIds = (ids: string[]): string =>
  ids.length <= 1 ? (ids[0] ?? '') : `${ids.slice(0, -1).join(', ')} y ${ids[ids.length - 1] ?? ''}`;

const count = (n: number, one: string, many: string): string => `${String(n)} ${n === 1 ? one : many}`;

export function RecoverScreen({
  client,
  state,
  onChanged,
}: {
  client: Client;
  state: SetupState;
  onChanged: () => Promise<void>;
}) {
  const broken = state.dbState !== 'ok';
  const folderMissing = !state.teamFolderAvailable;
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [nonce, setNonce] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [replace, setReplace] = useState<Set<string>>(new Set());
  const [asking, setAsking] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [done, setDone] = useState<{
    restored: string[];
    failed: RecoveryFailure[];
    transferIssues: RecoveryFailure[];
    plantIssues: RecoveryFailure[];
    kept: string[];
  } | null>(null);
  const [archivedAs, setArchivedAs] = useState<string | null>(null);
  const [retried, setRetried] = useState(false);

  const fetchAll = useCallback(async (): Promise<Load> => {
    try {
      const [scan, problems, list] = await Promise.all([
        client.recovery.scan(),
        client.teamFolder.problems(),
        client.projects.list(),
      ]);
      if (!scan.ok) return { status: 'error', message: scan.message };
      return {
        status: 'ready',
        scan: scan.value,
        problems: problems.ok ? problems.value : scan.value.invalid,
        local: new Map((list.ok ? list.value : []).map((p) => [p.id, p])),
        at: new Date().toISOString(),
      };
    } catch {
      return { status: 'error', message: 'No se pudo buscar en la carpeta del equipo. Vuelve a intentarlo.' };
    }
  }, [client]);

  useEffect(() => {
    if (broken || folderMissing) return;
    let live = true;
    void fetchAll().then((result) => {
      if (!live) return;
      setLoad(result);
      if (result.status === 'ready') {
        setSelected(
          new Set(result.scan.found.map((f) => f.id).filter((id) => !result.scan.conflicts.includes(id))),
        );
        setReplace(new Set());
      }
    });
    return () => {
      live = false;
    };
  }, [fetchAll, broken, folderMissing, nonce]);

  const search = () => {
    setLoad({ status: 'loading' });
    setDone(null);
    setFailure(null);
    setNonce((n) => n + 1);
  };

  const rebuild = async () => {
    if (busy) return;
    setBusy(true);
    setFailure(null);
    try {
      const result = await client.recovery.rebuild();
      if (!result.ok) {
        if (result.code === 'Cancelled') {
          setFailure('No se eligió ninguna carpeta. No se cambió nada: tu base dañada sigue donde estaba.');
          return;
        }
        setFailure(result.message);
        // El intento cambió el estado de la base (p. ej. un motivo nuevo en `dbError`): se vuelve a leer.
        await onChanged();
        return;
      }
      setArchivedAs(result.value.archivedAs);
      setLoad({ status: 'loading' });
      await onChanged();
    } catch {
      setFailure('No se pudo reconstruir la base. Vuelve a intentarlo.');
    } finally {
      setBusy(false);
    }
  };

  /** Fallo pasajero (T031): volver a leer el estado hace que la app intente abrir la base otra vez. */
  const retry = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onChanged();
      setRetried(true);
    } finally {
      setBusy(false);
    }
  };

  const toggle = (id: string, checked: boolean, isConflict: boolean) => {
    if (checked && isConflict) {
      setAsking(id);
      return;
    }
    setSelected((s) => {
      const next = new Set(s);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
    if (!checked) setReplace((r) => new Set([...r].filter((x) => x !== id)));
  };

  const header = <PageHeader eyebrow="Ajustes · Recuperación" lead="Recuperar mis " accent="proyectos" />;

  if (broken && state.dbCause === 'newerVersion') {
    return (
      <>
        {header}
        <p className="sub">Tu base de datos local no se pudo abrir, así que no hay proyectos que mostrar.</p>
        <div className="notice section-gap">
          <Pill tone="warn">Actualiza la app</Pill>
          <p>
            {state.dbError ?? 'La base de datos es de una versión más nueva.'} Instala la versión más reciente
            de PULSE PMO y vuelve a abrirla: tus proyectos siguen en tu base. No se movió ni se borró nada.
          </p>
        </div>
      </>
    );
  }

  if (broken && state.dbCause !== 'corrupt') {
    return (
      <>
        {header}
        <p className="sub">Tu base de datos local no se pudo abrir, así que no hay proyectos que mostrar.</p>
        <div className="notice section-gap">
          <Pill tone="warn">Problema pasajero</Pill>
          <p>
            {state.dbError ?? 'No se pudo abrir la base de datos.'} Puede que otro programa la esté usando o
            que el disco no respondiera. No se movió ni se borró nada.
          </p>
          {retried ? (
            <p role="status">
              La base sigue sin poder abrirse. Cierra los programas que puedan usarla y vuelve a intentarlo.
            </p>
          ) : null}
          <div className="act">
            <button className="btn primary" type="button" onClick={() => void retry()} disabled={busy}>
              Reintentar
            </button>
          </div>
        </div>
      </>
    );
  }

  if (broken) {
    return (
      <>
        {header}
        <p className="sub">Tu base de datos local no se pudo abrir, así que no hay proyectos que mostrar.</p>
        <div className="notice section-gap">
          <Pill tone="crit">Base no disponible</Pill>
          <p>
            {state.dbError ?? 'No se pudo abrir la base de datos.'} Al recuperar, la base dañada se guarda
            aparte con la fecha, no se borra; se crea una base nueva, la app te pide la carpeta del equipo y
            trae tus proyectos desde las copias que publicaste.
          </p>
          {failure === null ? null : (
            <p className="err" role="alert">
              <StateIcon glyph="crit" />
              {failure}
            </p>
          )}
          <div className="act">
            <button className="btn primary" type="button" onClick={() => void rebuild()} disabled={busy}>
              Recuperar mis proyectos
            </button>
          </div>
        </div>
      </>
    );
  }

  const ready = load.status === 'ready' ? load : null;
  const found = ready?.scan.found ?? [];
  const conflicts = ready?.scan.conflicts ?? [];
  const skipped = conflicts.filter((id) => !selected.has(id));
  const chosen = found.filter((f) => selected.has(f.id)).map((f) => f.id);
  const selectable = found.filter((f) => !conflicts.includes(f.id)).map((f) => f.id);
  const allChosen = selectable.length > 0 && selectable.every((id) => selected.has(id));

  const apply = async () => {
    if (busy || chosen.length === 0) return;
    setBusy(true);
    setFailure(null);
    try {
      const result = await client.recovery.apply(
        chosen,
        chosen.filter((id) => replace.has(id)),
      );
      if (!result.ok) {
        setFailure(result.message);
        return;
      }
      // Solo cuenta como recuperado lo que la app confirma; lo que falló sale aparte con su motivo.
      setDone({
        restored: result.value.restored,
        failed: result.value.failed,
        transferIssues: result.value.transferIssues,
        plantIssues: result.value.plantIssues ?? [],
        kept: skipped,
      });
    } catch {
      setFailure('No se pudo recuperar. Lo que ya estaba en tu app no se tocó. Vuelve a intentarlo.');
    } finally {
      setBusy(false);
    }
  };

  const askedRef = asking === null ? undefined : found.find((f) => f.id === asking);
  const askedLocal = asking === null ? undefined : ready?.local.get(asking);
  const closeAsk = () => setAsking(null);

  return (
    <>
      {header}
      <div className="titlerow">
        <p className="sub">
          La app busca en la carpeta del equipo las copias que publicó <strong>{state.author}</strong> y las
          vuelve a guardar en esta app. La carpeta no cambia.
        </p>
        {ready === null || folderMissing ? null : (
          <span className="stamp">
            Buscado {when(ready.at)}{' '}
            <button className="btn small ghost" type="button" onClick={search} disabled={busy}>
              Buscar otra vez
            </button>
          </span>
        )}
      </div>
      {archivedAs === null ? null : (
        <div className="notice section-gap" role="status">
          <Pill tone="good">Base dañada guardada aparte</Pill>
          <p>
            Se guardó como <span className="mono">{archivedAs}</span>. No se borró: puedes conservarla o
            entregarla a quien te dé soporte.
          </p>
        </div>
      )}
      {done === null || done.failed.length === 0 ? null : (
        <section className="panel section-gap" aria-labelledby="h-fallidos">
          <div className="panel-h">
            <h2 id="h-fallidos">No se recuperaron</h2>
            <span className="meta">
              {count(done.failed.length, 'proyecto no se recuperó', 'proyectos no se recuperaron')}
            </span>
          </div>
          <ul className="problems">
            {done.failed.map((f) => (
              <li key={f.id}>
                <span className="mono">{f.id}</span>
                <span>
                  <Pill tone="crit">No se recuperó</Pill> {f.reason}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {done === null || done.plantIssues.length === 0 ? null : (
        <section className="panel section-gap" aria-labelledby="h-sin-levantamiento">
          <div className="panel-h">
            <h2 id="h-sin-levantamiento">Recuperados sin su Levantamiento</h2>
            <span className="meta">
              {count(
                done.plantIssues.length,
                'proyecto sin su Levantamiento',
                'proyectos sin su Levantamiento',
              )}
            </span>
          </div>
          <ul className="problems">
            {done.plantIssues.map((f) => (
              <li key={f.id}>
                <span className="mono">{f.id}</span>
                <span>
                  <Pill tone="warn">Sin Levantamiento</Pill> {f.reason}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {done === null || done.transferIssues.length === 0 ? null : (
        <section className="panel section-gap" aria-labelledby="h-sin-transferencia">
          <div className="panel-h">
            <h2 id="h-sin-transferencia">Recuperados sin su transferencia</h2>
            <span className="meta">
              {count(
                done.transferIssues.length,
                'proyecto sin su transferencia',
                'proyectos sin su transferencia',
              )}
            </span>
          </div>
          <ul className="problems">
            {done.transferIssues.map((f) => (
              <li key={f.id}>
                <span className="mono">{f.id}</span>
                <span>
                  <Pill tone="warn">Sin transferencia</Pill> {f.reason}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {done === null || done.restored.length === 0 ? null : (
        <div className="notice section-gap" role="status">
          <Pill tone="good">Recuperados</Pill>
          <p>
            {done.restored.length === 1
              ? '1 proyecto está'
              : `${String(done.restored.length)} proyectos están`}{' '}
            otra vez en tu app: {joinIds(done.restored)}.
            {done.kept.length === 0
              ? ''
              : ` ${joinIds(done.kept)} ${done.kept.length === 1 ? 'se mantuvo como estaba' : 'se mantuvieron como estaban'}.`}
          </p>
          <div className="act">
            <a className="btn" href={hrefOf.projects}>
              Ir a Mis proyectos
            </a>
          </div>
        </div>
      )}
      <section className="panel section-gap" aria-labelledby="h-copias">
        <div className="panel-h">
          <h2 id="h-copias">Tus copias publicadas</h2>
          <span className="meta">
            {folderMissing
              ? null
              : load.status === 'loading'
                ? 'Buscando en la carpeta del equipo…'
                : ready === null
                  ? null
                  : `${String(found.length)} encontradas${conflicts.length > 0 ? ` · ${String(conflicts.length)} ya ${conflicts.length === 1 ? 'está' : 'están'} en tu app` : ''}`}
          </span>
        </div>
        {folderMissing ? (
          <div className="notice">
            <Pill tone="warn">Sin carpeta</Pill>
            <p>
              La carpeta del equipo no está disponible: no se pueden buscar copias. Vuelve a conectar OneDrive
              o elige la carpeta otra vez.
            </p>
            <div className="act">
              <a className="btn" href={hrefOf.folder}>
                Elegir carpeta
              </a>
            </div>
          </div>
        ) : load.status === 'loading' ? (
          <Skeleton />
        ) : load.status === 'error' ? (
          <div className="notice" role="alert">
            <Pill tone="crit">No se pudo buscar</Pill>
            <p>{load.message}</p>
            <div className="act">
              <button className="btn" type="button" onClick={search}>
                Reintentar
              </button>
            </div>
          </div>
        ) : found.length === 0 ? (
          <div className="empty">
            <p>
              No hay copias publicadas por {state.author} en la carpeta del equipo ni en sus subcarpetas. Si
              publicaste con otro usuario de Windows, entra con ese usuario.
            </p>
          </div>
        ) : (
          <>
            <div className="tablewrap">
              <table className="data stackable tbl-copias">
                <thead>
                  <tr>
                    <th className="chk">
                      <input
                        type="checkbox"
                        className="check"
                        aria-label="Elegir todas las nuevas"
                        checked={allChosen}
                        disabled={selectable.length === 0}
                        onChange={(e) =>
                          setSelected((s) => {
                            const next = new Set(s);
                            for (const id of selectable) {
                              if (e.target.checked) next.add(id);
                              else next.delete(id);
                            }
                            return next;
                          })
                        }
                      />
                    </th>
                    <th>ID</th>
                    <th>Proyecto</th>
                    <th className="r">Publicada</th>
                    <th>En tu app</th>
                  </tr>
                </thead>
                <tbody>
                  {found.map((f) => {
                    const isConflict = conflicts.includes(f.id);
                    return (
                      <tr key={f.id}>
                        <td className="chk">
                          <input
                            type="checkbox"
                            className="check"
                            aria-label={`Recuperar ${f.id}`}
                            checked={selected.has(f.id)}
                            onChange={(e) => toggle(f.id, e.target.checked, isConflict)}
                          />
                        </td>
                        <td style={{ width: 76 }}>
                          <span className="mono">{f.id}</span>
                        </td>
                        <td className="cut">
                          <span>{f.name}</span>
                          <small title={f.file}>{relative(f.file, state.teamFolder)}</small>
                          {f.plantIssue === undefined ? null : (
                            <small>
                              <Pill tone="warn">Sin Levantamiento</Pill> {f.plantIssue}
                            </small>
                          )}
                          {f.transferIssue === null ? null : (
                            <small>
                              <Pill tone="warn">Sin transferencia</Pill> {f.transferIssue}
                            </small>
                          )}
                        </td>
                        <td className="r l2" data-label="Publicada">
                          {when(f.publishedAt)}
                        </td>
                        <td className="l2" data-label="En tu app">
                          {isConflict ? (
                            <>
                              <Pill tone="warn">Ya existe</Pill>
                              <small>Se pregunta antes de reemplazarlo</small>
                              {replace.has(f.id) ? (
                                <small>Se reemplazará por la copia publicada</small>
                              ) : null}
                            </>
                          ) : (
                            <span className="dash" aria-label="No está">
                              —
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {done === null ? (
              <div className="savebar">
                <span className="msg">
                  {chosen.length === 0
                    ? 'Ninguna elegida.'
                    : `${count(chosen.length, 'elegida', 'elegidas')}.`}
                  {skipped.length === 0
                    ? ''
                    : ` ${joinIds(skipped)} ${skipped.length === 1 ? 'no está marcada porque ya existe' : 'no están marcadas porque ya existen'} en tu app.`}
                </span>
                {failure === null ? null : (
                  <span className="err" role="alert">
                    <StateIcon glyph="crit" />
                    {failure}
                  </span>
                )}
                <button
                  className="btn primary"
                  type="button"
                  onClick={() => void apply()}
                  disabled={busy || chosen.length === 0}
                >
                  Recuperar {count(chosen.length, 'proyecto', 'proyectos')}
                </button>
              </div>
            ) : null}
          </>
        )}
      </section>
      {ready !== null && ready.problems.length > 0 ? (
        <section className="panel section-gap" aria-labelledby="h-malas">
          <div className="panel-h">
            <h2 id="h-malas">Archivos que no se pueden usar</h2>
            <span className="meta">
              {count(ready.problems.length, 'archivo', 'archivos')} · no se recuperan
            </span>
          </div>
          <ul className="problems">
            {ready.problems.map((p) => (
              <li key={p.file}>
                <span className="mono" title={p.file}>
                  {lastSegment(p.file)}
                </span>
                <span>
                  {p.duplicateId === undefined ? null : (
                    <>
                      <Pill tone="warn">{`ID repetido ${p.duplicateId}`}</Pill>{' '}
                    </>
                  )}
                  {p.reason}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {askedRef === undefined ? null : (
        <Dialog
          title={`¿Reemplazar ${askedRef.id} en tu app?`}
          onClose={closeAsk}
          foot={
            <>
              <button className="btn" type="button" onClick={closeAsk}>
                Mantener el de la app
              </button>
              <button
                className="btn primary"
                type="button"
                onClick={() => {
                  setSelected((s) => new Set(s).add(askedRef.id));
                  setReplace((r) => new Set(r).add(askedRef.id));
                  closeAsk();
                }}
              >
                Reemplazar {askedRef.id}
              </button>
            </>
          }
        >
          <p className="sub">
            Tu app ya tiene «{askedRef.name}» con el ID {askedRef.id}. Si lo reemplazas, lo que capturaste en
            la app después de la última publicación se pierde y queda la copia publicada.
          </p>
          <dl className="kv" style={{ marginTop: 0 }}>
            <dt>En tu app</dt>
            <dd>
              {askedLocal === undefined ? (
                'sin datos'
              ) : askedLocal.publicationStatus === 'Publicado' ? (
                <Pill tone="good">Publicado</Pill>
              ) : (
                <Pill tone="warn">{askedLocal.publicationStatus}</Pill>
              )}
            </dd>
            <dt>Copia publicada</dt>
            <dd>{when(askedRef.publishedAt)}</dd>
          </dl>
        </Dialog>
      )}
    </>
  );
}

function Skeleton() {
  return (
    <div className="tablewrap" aria-busy="true">
      <table className="data stackable tbl-copias">
        <thead>
          <tr>
            <th className="chk" />
            <th>ID</th>
            <th>Proyecto</th>
            <th className="r">Publicada</th>
            <th>En tu app</th>
          </tr>
        </thead>
        <tbody>
          {[0, 1, 2].map((i) => (
            <tr key={i}>
              <td className="chk">
                <span className="sk" style={{ width: 18, height: 18 }} />
              </td>
              <td>
                <span className="sk" style={{ width: 44 }} />
              </td>
              <td className="cut">
                <span className="sk" style={{ width: '70%' }} />
              </td>
              <td className="r">
                <span className="sk" style={{ width: 110 }} />
              </td>
              <td>
                <span className="sk" style={{ width: 60 }} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
