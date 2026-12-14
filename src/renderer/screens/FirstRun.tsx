import { useEffect, useState, type FormEvent } from 'react';
import type { Client, FolderProblem, SetupState } from '../api';
import { go, hrefOf } from '../route';
import { Dialog } from '../ui/Dialog';
import { FolderIcon, StateIcon } from '../ui/icons';
import { PageHeader } from '../ui/PageHeader';
import { Pill } from '../ui/Pill';
import { subfolderProblem } from '../../shared/ipc/subfolder';

// Primera vez (boceto primera-vez.html, CA-30): ¿dónde publica la app las copias de mis proyectos?
// Paso 1: carpeta del equipo (diálogo nativo). Paso 2 (opcional): subcarpeta propia, `setup.setSubfolder`.

const lastSegment = (file: string) => file.split(/[\\/]/).pop() ?? file;

export function FirstRun({
  client,
  state,
  onChanged,
}: {
  client: Client;
  state: SetupState;
  onChanged: () => Promise<void>;
}) {
  const chosen = state.teamFolder !== undefined;
  const available = chosen && state.teamFolderAvailable;
  const [nextId, setNextId] = useState<string | null>(null);
  const [problems, setProblems] = useState<FolderProblem[]>([]);
  const [loading, setLoading] = useState(available);
  const [message, setMessage] = useState<string | null>(null);
  const [askSubfolder, setAskSubfolder] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!available) return;
    let live = true;
    void Promise.all([client.projects.proposeId(), client.teamFolder.problems()]).then(([id, bad]) => {
      if (!live) return;
      setNextId(id.ok ? id.value : null);
      setProblems(bad.ok ? bad.value : []);
      setLoading(false);
    });
    return () => {
      live = false;
    };
  }, [client, available, state.teamFolder]);

  const choose = async () => {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const result = await client.setup.chooseTeamFolder();
      if (!result.ok) {
        if (result.code !== 'Cancelled') setMessage(result.message);
        return;
      }
      await onChanged();
      go(hrefOf.folder);
    } finally {
      setBusy(false);
    }
  };

  /** Guarda la subcarpeta y sigue a Mis proyectos. Devuelve el motivo en español si no se pudo. */
  const finish = async (name: string): Promise<string | null> => {
    if (busy) return null;
    setBusy(true);
    try {
      const result = await client.setup.setSubfolder(name);
      if (!result.ok) return result.message;
      await onChanged();
      go(hrefOf.projects);
      return null;
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader eyebrow="Primera vez · Configuración" lead="Mis " accent="proyectos" />
      <p className="sub">Antes del primer proyecto, indica la carpeta del equipo. Se hace una sola vez.</p>
      <section className="panel section-gap" aria-labelledby="h-setup">
        <div className="panel-h">
          <h2 id="h-setup">Carpeta del equipo</h2>
          <span className="meta">{available ? '1 de 2 pasos listos' : '0 de 2 pasos listos'}</span>
        </div>
        <ol className="steps">
          <li className={available ? 'done' : 'now'}>
            <span className="n" aria-hidden="true">
              {available ? (
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                  <path d="M2 5.2 4.2 7.4 8 3" fill="none" stroke="currentColor" strokeWidth="1.6" />
                </svg>
              ) : (
                '1'
              )}
            </span>
            <div>
              <h3>Elige la carpeta del equipo</h3>
              {!chosen ? (
                <>
                  <p>
                    Elige la carpeta de SharePoint que OneDrive sincroniza en este equipo (por ejemplo «PMO TI
                    Energía - Documentos»). Ahí la app publica una copia de solo lectura de cada proyecto y
                    busca los ID ya usados. Tus datos se guardan en la app, no en esa carpeta.
                  </p>
                  <div className="row-actions">
                    <button
                      className="btn primary"
                      type="button"
                      onClick={() => void choose()}
                      disabled={busy}
                    >
                      Elegir carpeta
                    </button>
                  </div>
                </>
              ) : !available ? (
                <>
                  <p>
                    Elige la carpeta de SharePoint que OneDrive sincroniza en este equipo. Ahí la app publica
                    una copia de solo lectura de cada proyecto y busca los ID ya usados.
                  </p>
                  <div className="path">
                    <Pill tone="crit">No disponible</Pill>
                    <span>{state.teamFolder}</span>
                  </div>
                  <p className="err" style={{ marginTop: 8 }}>
                    <StateIcon glyph="crit" />
                    La carpeta elegida ya no existe en este equipo. Vuelve a conectar OneDrive o elige otra.
                  </p>
                  <div className="row-actions">
                    <button
                      className="btn primary"
                      type="button"
                      onClick={() => void choose()}
                      disabled={busy}
                    >
                      Elegir otra carpeta
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p>Aquí se publican tus proyectos y se buscan los ID ya usados.</p>
                  <div className="path">
                    <FolderIcon />
                    <span title={state.teamFolder}>{state.teamFolder}</span>
                  </div>
                  {loading ? (
                    <p aria-busy="true">
                      <span className="sk" style={{ width: 280 }} />
                    </p>
                  ) : nextId === null ? null : (
                    <p>
                      El próximo ID libre es <span className="mono">{nextId}</span>.
                    </p>
                  )}
                  {problems.length > 0 ? (
                    <>
                      <p>
                        <Pill tone="warn">
                          {problems.length === 1
                            ? '1 archivo no sirve'
                            : `${String(problems.length)} archivos no sirven`}
                        </Pill>{' '}
                        Se ignoran para los ID; no afectan a tus proyectos.
                      </p>
                      <ul className="problems">
                        {problems.map((p) => (
                          <li key={p.file}>
                            <span className="mono" title={p.file}>
                              {lastSegment(p.file)}
                            </span>
                            <span>{p.reason}</span>
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : null}
                  <div className="row-actions">
                    <button className="btn" type="button" onClick={() => void choose()} disabled={busy}>
                      Cambiar carpeta
                    </button>
                    {state.subfolderMissing === true ? null : (
                      <a className="btn ghost" href={hrefOf.projects}>
                        Cancelar y volver
                      </a>
                    )}
                  </div>
                </>
              )}
              {message === null ? null : (
                <p className="err" role="alert" style={{ marginTop: 8 }}>
                  <StateIcon glyph="crit" />
                  {message}
                </p>
              )}
            </div>
          </li>
          <li className={available ? 'now' : ''}>
            <span className="n" aria-hidden="true">
              2
            </span>
            <div>
              <h3>Tu subcarpeta</h3>
              {state.subfolderMissing === true ? (
                <p className="err">
                  <StateIcon glyph="warn" />
                  Al reconstruir la base no se pudo saber en qué subcarpeta publicabas. Elígela, o publica en
                  la raíz, antes de seguir: hasta entonces tus proyectos no se publican.
                </p>
              ) : (
                <p>
                  Opcional. Si el equipo ordena las copias por persona, elige una subcarpeta tuya dentro de la
                  del equipo. Si no, se publican en la raíz.
                </p>
              )}
              {available ? (
                <div className="row-actions">
                  <button className="btn primary" type="button" onClick={() => setAskSubfolder(true)}>
                    Elegir subcarpeta
                  </button>
                  <button
                    className="btn ghost"
                    type="button"
                    onClick={() => void finish('').then((m) => m !== null && setMessage(m))}
                    disabled={busy}
                  >
                    Publicar en la raíz
                  </button>
                </div>
              ) : (
                <>
                  <div className="row-actions">
                    <button className="btn" type="button" disabled>
                      Elegir subcarpeta
                    </button>
                  </div>
                  <p className="note" style={{ marginTop: 6 }}>
                    Disponible después del paso 1.
                  </p>
                </>
              )}
            </div>
          </li>
        </ol>
      </section>
      <div className="empty section-gap">
        <p>
          Aquí aparecerán tus proyectos. ¿Tenías proyectos en otro equipo? Cuando la carpeta esté lista,
          podrás recuperarlos.
        </p>
      </div>
      {askSubfolder ? (
        <SubfolderDialog
          current={state.subfolder ?? ''}
          onClose={() => setAskSubfolder(false)}
          busy={busy}
          onSave={async (name) => {
            const problem = await finish(name);
            if (problem === null) setAskSubfolder(false);
            return problem;
          }}
        />
      ) : null}
    </>
  );
}

function SubfolderDialog({
  current,
  onClose,
  busy,
  onSave,
}: {
  current: string;
  onClose: () => void;
  busy: boolean;
  onSave: (name: string) => Promise<string | null>;
}) {
  const [name, setName] = useState(current);
  const [failure, setFailure] = useState<string | null>(null);
  const problem = subfolderProblem(name);
  const invalid = problem !== null;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (invalid || name === '' || busy) return;
    setFailure(null);
    void onSave(name).then(setFailure);
  };
  return (
    <Dialog
      title="Tu subcarpeta"
      onClose={onClose}
      foot={
        <>
          <button className="btn" type="button" onClick={onClose}>
            Cancelar
          </button>
          <button
            className="btn primary"
            type="submit"
            form="form-subfolder"
            disabled={invalid || name === '' || busy}
          >
            Guardar subcarpeta
          </button>
        </>
      }
    >
      <p className="sub">
        Escribe el nombre de la subcarpeta, por ejemplo tu usuario. Se crea dentro de la carpeta del equipo.
      </p>
      <form id="form-subfolder" className="field" onSubmit={submit}>
        <label htmlFor="f-subfolder">Nombre de la subcarpeta</label>
        <input
          className="input"
          id="f-subfolder"
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-invalid={invalid}
          aria-describedby="h-subfolder"
          autoComplete="off"
        />
        {invalid ? (
          <span className="err" id="h-subfolder">
            <StateIcon glyph="crit" />
            {problem}
          </span>
        ) : (
          <span className="hint" id="h-subfolder">
            Una sola carpeta, sin barras.
          </span>
        )}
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
