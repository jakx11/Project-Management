import { useCallback, useEffect, useRef, useState } from 'react';
import type { Client, SetupState, TeamParams, TeamParamsRead } from '../../../renderer/api';
import { Dialog } from '../../../renderer/ui/Dialog';
import { StateIcon } from '../../../renderer/ui/icons';
import { PageHeader } from '../../../renderer/ui/PageHeader';
import { Pill } from '../../../renderer/ui/Pill';
import { FACTOR_LABELS, WEIGHTED_FACTORS, ANNEX_A_PARAMS, type WeightedFactor } from '../domain/types';
import { SavedPill, RequiredNote } from '../../../renderer/ui/fields';
import { fmt1, fmt2, fmtInt } from '../../../renderer/ui/format';
import { filterNumber } from '../../../renderer/ui/input-filters';
import {
  draftToParams,
  isHundred,
  fieldId,
  issuesToErrors,
  numText,
  PARAM_KEYS,
  paramChanges,
  paramsToDraft,
  previewOf,
  SCADA_SAMPLE,
  weightsSum,
  type ParamErrors,
  type ParamsDraft,
} from './params-form';

// Parámetros del equipo (boceto parametros.html; CA-27, CA-28). Un solo juego para todo el equipo, en la carpeta
// del equipo. Pesos que no suman 100 se avisan antes de guardar; guardar pide confirmación porque afecta a todos
// los proyectos. La vista previa recalcula en vivo el caso SCADA con lo escrito en pantalla.

type Load =
  { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'ready'; read: TeamParamsRead };

const WHY: Partial<Record<WeightedFactor, string>> = {
  budget: 'sale del monto aprobado',
  duration: 'sale de las fechas',
};

export function ParamsScreen({ client, state }: { client: Client; state: SetupState }) {
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    client.params
      .get()
      .then((result) => {
        if (live)
          setLoad(
            result.ok ? { kind: 'ready', read: result.value } : { kind: 'error', message: result.message },
          );
      })
      .catch(() => {
        if (live) setLoad({ kind: 'error', message: 'No se pudieron leer los parámetros del equipo.' });
      });
    return () => {
      live = false;
    };
  }, [client, attempt]);

  if (load.kind === 'loading')
    return (
      <div aria-busy="true">
        <PageHeader eyebrow="Ajustes · Equipo" lead="Parámetros del " accent="equipo" />
        <p className="sub">Leyendo los parámetros…</p>
      </div>
    );
  if (load.kind === 'error')
    return (
      <div>
        <PageHeader eyebrow="Ajustes · Equipo" lead="Parámetros del " accent="equipo" />
        <div className="notice section-gap" role="alert">
          <Pill tone="crit">No se pudieron leer</Pill>
          <p>{load.message}</p>
          <button
            className="btn act"
            type="button"
            onClick={() => {
              setLoad({ kind: 'loading' });
              setAttempt((n) => n + 1);
            }}
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  return <ParamsEditor client={client} state={state} initial={load.read} />;
}

function ParamsEditor({
  client,
  state,
  initial,
}: {
  client: Client;
  state: SetupState;
  initial: TeamParamsRead;
}) {
  const readOnly = state.teamFolder === undefined || !state.teamFolderAvailable;
  const [saved, setSaved] = useState<TeamParams>(initial.params);
  const [source, setSource] = useState(initial.source);
  const [notice, setNotice] = useState(initial.notice);
  const [draft, setDraft] = useState<ParamsDraft>(() => paramsToDraft(initial.params));
  const [shown, setShown] = useState<ParamErrors>({});
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [focusReq, setFocusReq] = useState<{ id: string; n: number } | null>(null);
  const latestDraft = useRef(draft);
  useEffect(() => {
    latestDraft.current = draft;
  }, [draft]);

  useEffect(() => {
    if (focusReq !== null) document.getElementById(focusReq.id)?.focus();
  }, [focusReq]);

  const focusFirst = useCallback((errors: ParamErrors) => {
    const first = PARAM_KEYS.find((key) => errors[key] !== undefined);
    if (first !== undefined) setFocusReq((prev) => ({ id: fieldId(first), n: (prev?.n ?? 0) + 1 }));
  }, []);

  const parsed = draftToParams(draft);
  const sum = weightsSum(draft);
  const weightsOk = !sum.valid || isHundred(sum.sum);
  const changes = parsed.params === null ? null : paramChanges(saved, parsed.params);
  const changed = changes === null || changes.length > 0;
  /** Con valores por defecto (CA-28) se pueden fijar tal cual como parámetros del equipo. */
  const isDefault = source !== 'equipo';
  const canSave = changed || isDefault;

  const edit = (key: string, value: string) => {
    if (readOnly) return;
    setDraft((prev) => ({ ...prev, [key]: value }));
    setJustSaved(false);
    setFailure(null);
    if (shown[key] !== undefined)
      setShown((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => k !== key)));
  };

  const restoreAnnexA = () => {
    setDraft(paramsToDraft(ANNEX_A_PARAMS));
    setShown({});
    setFailure(null);
    setJustSaved(false);
  };

  const askToSave = () => {
    if (readOnly || busy) return;
    if (parsed.params === null) {
      setShown(parsed.errors);
      focusFirst(parsed.errors);
      return;
    }
    if (!weightsOk || !canSave) return;
    setShown({});
    setConfirming(true);
  };

  const save = async () => {
    if (parsed.params === null || busy) return;
    const params = parsed.params;
    const sent = JSON.stringify(draft);
    setConfirming(false);
    setBusy(true);
    setFailure(null);
    try {
      const result = await client.params.save(params);
      if (result.ok) {
        setSaved(params);
        setSource('equipo');
        setNotice(null);
        // Si la persona siguió escribiendo mientras se guardaba, su borrador manda: solo avanza lo guardado.
        if (JSON.stringify(latestDraft.current) === sent) setDraft(paramsToDraft(params));
        setJustSaved(true);
      } else {
        const errors = result.code === 'Validation' ? issuesToErrors(result.issues ?? []) : {};
        if (Object.keys(errors).length > 0) {
          setShown(errors);
          focusFirst(errors);
        } else setFailure(result.message);
      }
    } catch {
      setFailure(
        'No se pudo guardar. Lo escrito sigue en pantalla: revise la carpeta del equipo y vuelva a intentarlo.',
      );
    } finally {
      setBusy(false);
    }
  };

  const rangeInput = (prefix: 'b' | 'd', i: number, label: string) => {
    const key = `${prefix}:${String(i)}`;
    const id = fieldId(key);
    const error = shown[key];
    return (
      <>
        <input
          className="input r"
          id={id}
          inputMode="decimal"
          autoComplete="off"
          aria-label={label}
          aria-required
          value={draft[key] ?? ''}
          readOnly={readOnly}
          onChange={(e) => {
            edit(key, filterNumber(e.target.value));
          }}
          aria-invalid={error === undefined ? undefined : true}
          aria-describedby={error === undefined ? undefined : `e-${id}`}
        />
        {error === undefined ? null : (
          <span className="err" id={`e-${id}`}>
            <StateIcon glyph="crit" />
            {error}
          </span>
        )}
      </>
    );
  };

  const message = !weightsOk
    ? `Los pesos suman ${numText(sum.sum)} %. Ajuste ${sum.sum > 100 ? 'a la baja' : 'al alza'} ${numText(Math.abs(100 - sum.sum))} ${Math.abs(100 - sum.sum) === 1 ? 'punto' : 'puntos'} para guardar.`
    : null;

  return (
    <div>
      <PageHeader eyebrow="Ajustes · Equipo" lead="Parámetros del " accent="equipo" />
      <p className="sub">
        Un solo juego para todo el equipo, guardado en la carpeta del equipo. Todos los proyectos calculan su
        nivel con él.
      </p>
      <RequiredNote />

      {readOnly ? (
        <div className="notice section-gap">
          <Pill tone="warn">Solo lectura</Pill>
          <p>
            La carpeta del equipo no está disponible. Ve los últimos parámetros leídos; conecte la carpeta
            para guardar cambios.
          </p>
        </div>
      ) : null}
      {source !== 'equipo' && notice !== null ? (
        <div className="notice section-gap">
          <Pill tone="neutral">Por defecto</Pill>
          <p>{notice}</p>
        </div>
      ) : null}

      <div className="split section-gap">
        <div className="panel">
          <section className="setrow first" aria-labelledby="h-pesos">
            <div>
              <h2 id="h-pesos">Pesos de los 10 factores</h2>
              <p className="desc">
                El puntaje ponderado es la suma de peso × calificación. Los pesos deben sumar 100 %; si no,
                ningún proyecto tiene nivel.
              </p>
            </div>
            <ul className="wt">
              {WEIGHTED_FACTORS.map((factor) => {
                const key = `w:${factor}`;
                const id = fieldId(key);
                const error = shown[key];
                const why = WHY[factor];
                return (
                  <li key={factor}>
                    <label htmlFor={id} className="req">
                      {FACTOR_LABELS[factor]}
                      {why === undefined ? null : <small>{why}</small>}
                    </label>
                    <div className="unit">
                      <input
                        className="input r"
                        id={id}
                        inputMode="decimal"
                        autoComplete="off"
                        aria-required
                        value={draft[key] ?? ''}
                        readOnly={readOnly}
                        onChange={(e) => {
                          edit(key, filterNumber(e.target.value));
                        }}
                        aria-invalid={error === undefined ? undefined : true}
                        aria-describedby={error === undefined ? undefined : `e-${id}`}
                      />
                      <span>%</span>
                    </div>
                    {error === undefined ? null : (
                      <span className="err" id={`e-${id}`} style={{ gridColumn: '1 / -1' }}>
                        <StateIcon glyph="crit" />
                        {error}
                      </span>
                    )}
                  </li>
                );
              })}
              <li className="total">
                <span>Suma</span>
                <div className="unit">
                  <span
                    className="num"
                    id="suma"
                    style={{
                      flex: 1,
                      textAlign: 'right',
                      paddingRight: 11,
                      color: 'var(--text)',
                      fontSize: 'var(--fs-data)',
                    }}
                  >
                    {sum.valid && isHundred(sum.sum) ? (
                      <Pill tone="good">{numText(sum.sum)}</Pill>
                    ) : (
                      <Pill tone="warn">{sum.valid ? numText(sum.sum) : 'Revise los pesos'}</Pill>
                    )}
                  </span>
                  <span>%</span>
                </div>
              </li>
            </ul>
          </section>

          <section className="setrow" aria-labelledby="h-rangos">
            <div>
              <h2 id="h-rangos">Rangos de Presupuesto y Duración</h2>
              <p className="desc">
                Convierten montos y fechas en un puntaje de 1 a 5; un valor justo en el corte cae en el menor.
                Cada corte debe ser mayor que el anterior.
              </p>
            </div>
            <table className="ranges">
              <thead>
                <tr>
                  <th scope="col">Puntaje</th>
                  <th scope="col" className="req">
                    Presupuesto, hasta (USD)
                  </th>
                  <th scope="col" className="req">
                    Duración, hasta (meses)
                  </th>
                </tr>
              </thead>
              <tbody>
                {[0, 1, 2, 3].map((i) => (
                  <tr key={i}>
                    <td>{i + 1}</td>
                    <td>{rangeInput('b', i, `Presupuesto, puntaje ${String(i + 1)}, hasta`)}</td>
                    <td>{rangeInput('d', i, `Duración, puntaje ${String(i + 1)}, hasta`)}</td>
                  </tr>
                ))}
                <tr>
                  <td>5</td>
                  <td className="fixed">más de {draft['b:3'] ?? ''}</td>
                  <td className="fixed">más de {draft['d:3'] ?? ''}</td>
                </tr>
              </tbody>
            </table>
          </section>

          <section className="setrow" aria-labelledby="h-fijos">
            <div>
              <h2 id="h-fijos">Cortes fijos</h2>
              <p className="desc">Vienen del Tutorial PULSE y no se editan aquí.</p>
            </div>
            <dl className="fixedlist">
              <dt>Nivel por puntaje</dt>
              <dd>Estándar desde 2,50 · Estratégico desde 3,80</dd>
              <dt>Riesgo RAID (probabilidad × impacto)</dt>
              <dd>Medio desde 7 · Alto desde 15</dd>
              <dt>Señal de presupuesto (% ejecutado − % avance)</dt>
              <dd>Atención &gt; 12 · Crítico &gt; 25 puntos</dd>
            </dl>
          </section>

          <div className="savebar pin">
            <span className="msg" role="status">
              {message !== null ? (
                <span className="err">
                  <StateIcon glyph="crit" />
                  {message}
                </span>
              ) : readOnly ? (
                'Conecte la carpeta del equipo para guardar.'
              ) : failure !== null ? (
                <span className="err">
                  <StateIcon glyph="crit" />
                  {failure}
                </span>
              ) : changed ? (
                <span className="draft">
                  <StateIcon glyph="wait" />
                  Hay cambios sin guardar.
                </span>
              ) : justSaved ? (
                <SavedPill />
              ) : isDefault ? (
                'Son los valores por defecto: el equipo aún no tiene parámetros guardados.'
              ) : (
                'Sin cambios.'
              )}
            </span>
            <button className="btn" type="button" disabled={readOnly || busy} onClick={restoreAnnexA}>
              Volver a los del Anexo A
            </button>
            <button
              className="btn primary"
              type="button"
              disabled={readOnly || busy || !weightsOk || !canSave}
              onClick={askToSave}
            >
              {isDefault && !changed
                ? 'Guardar estos valores como parámetros del equipo'
                : 'Guardar parámetros'}
            </button>
          </div>
        </div>

        <aside className="stack sticky">
          <section className="panel" aria-labelledby="h-prev">
            <div className="panel-h">
              <h2 id="h-prev">Vista previa</h2>
              <span className="meta">Caso SCADA, Anexo B</span>
            </div>
            <p className="note" style={{ margin: 0 }}>
              Con los valores de esta pantalla, el caso de prueba del Tutorial daría:
            </p>
            <Preview params={parsed.params} saved={saved} changed={changed} />
          </section>
        </aside>
      </div>

      {confirming && changes !== null ? (
        <Dialog
          title="¿Guardar los parámetros para todo el equipo?"
          onClose={() => {
            setConfirming(false);
          }}
          foot={
            <>
              <button
                className="btn"
                type="button"
                onClick={() => {
                  setConfirming(false);
                }}
              >
                Revisar otra vez
              </button>
              <button className="btn primary" type="button" onClick={() => void save()}>
                Guardar para todo el equipo
              </button>
            </>
          }
        >
          <p className="sub">
            El cambio afecta a todos los proyectos, no solo a los suyos. Cada uno se recalcula al abrirlo y
            avisa si su nivel cambió.
          </p>
          {isDefault ? (
            <p className="sub">
              Se creará el archivo de parámetros en la carpeta del equipo: hasta hoy no existe o no es válido,
              y los proyectos usan los valores por defecto del Anexo A.
            </p>
          ) : null}
          {changes.length === 0 ? (
            <p className="note">Sin cambios sobre los valores por defecto: se guardan tal cual.</p>
          ) : null}
          <dl className="kv" style={{ marginTop: 0 }} hidden={changes.length === 0}>
            {changes.map((c) => (
              <div key={c.label} style={{ display: 'contents' }}>
                <dt>{c.label}</dt>
                <dd>
                  <span className="num">{c.unit === '%' ? `${c.before} %` : c.before}</span> <small>→</small>{' '}
                  <span className="num">{c.unit === '%' ? `${c.after} %` : c.after}</span>
                  {c.unit === '%' ? null : <small> {c.unit}</small>}
                </dd>
              </div>
            ))}
          </dl>
        </Dialog>
      ) : null}
    </div>
  );
}

function Preview({
  params,
  saved,
  changed,
}: {
  params: TeamParams | null;
  saved: TeamParams;
  changed: boolean;
}) {
  const result = params === null ? null : previewOf(params);
  if (result === null || result.kind === 'unclassified')
    return (
      <div className="preview" id="prev">
        <div className="lead">
          <Pill tone="neutral">Sin nivel</Pill>
        </div>
        <p className="lead-sub">
          {result === null
            ? 'Corrija los valores marcados para calcular el nivel.'
            : 'Ajuste los pesos a 100 % para clasificar los proyectos.'}
        </p>
      </div>
    );
  const before = previewOf(saved);
  return (
    <div className="preview" id="prev">
      <div className="lead">{result.level}</div>
      <p className="lead-sub">{result.reason}.</p>
      <dl className="kv">
        <dt>Presupuesto {fmtInt(SCADA_SAMPLE.approvedBudgetUsd ?? 0)} USD</dt>
        <dd>
          puntaje <span className="num">{result.budgetScore}</span>
        </dd>
        <dt>Duración {fmt1(result.durationMonths)} meses</dt>
        <dd>
          puntaje <span className="num">{result.durationScore}</span>
        </dd>
        <dt>Puntaje ponderado</dt>
        <dd>
          <span className="num">{fmt2(result.weightedScore)}</span> <small>→ {result.levelByScore}</small>
        </dd>
      </dl>
      {changed && before.kind === 'classified' ? (
        <p className="note" style={{ marginTop: 12 }}>
          Con los parámetros vigentes: {fmt2(before.weightedScore)} → {before.levelByScore} por puntaje.
        </p>
      ) : null}
    </div>
  );
}
