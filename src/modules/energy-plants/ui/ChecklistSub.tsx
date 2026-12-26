import { hrefOf } from '../../../renderer/route';
import { longDate } from '../../../renderer/ui/format';
import { filterName } from '../../../renderer/ui/input-filters';
import { Pill } from '../../../renderer/ui/Pill';
import { Tip } from '../../../renderer/ui/Tip';
import { CATALOG } from '../domain/catalog';
import { gateItemIds, gatePendingCount, gateReady, nextStepNumber } from '../domain/rules';
import { MARKS, type ChecklistEntry, type DateKey, type Mark } from '../domain/types';
import type { SubProps } from './Levantamiento';
import { GatePill } from './PlantResumen';
import { orNull } from './text';

// «Checklist» (CA-08): un paso a la vez, con el estado de cada compuerta en el selector. Se puede trabajar un paso
// posterior con una compuerta pendiente: se avisa, no se bloquea (S5).

const MARK_LABEL: Record<Mark, string> = { '☐': '☐ Pendiente', '☑': '☑ Hecho', 'N/A': 'N/A No aplica' };

const HEADERS: [string, string?][] = [
  ['ID'],
  ['Punto'],
  ['Rol sugerido', 'Se puede cambiar.'],
  ['Nombre', 'La persona que lo hace. Solo nombres.'],
  ['Compromiso', 'Fecha en que se compromete.'],
  ['Real', 'Fecha en que se hizo.'],
  ['Estado', '«N/A»: no aplica a esta planta. La compuerta queda lista con sus puntos en ☑ o N/A.'],
  ['Notas'],
];

export function ChecklistSub({ editor, arg }: SubProps) {
  const { doc, view, errors } = editor;
  const asked = Number(arg);
  const step =
    CATALOG.steps.find((s) => s.n === asked) ??
    CATALOG.steps.find((s) => s.n === (nextStepNumber(doc) ?? 12));
  if (step === undefined) return null;
  const n = step.n;
  const behind = CATALOG.steps.find((s) => s.n < n && !gateReady(doc, s.n));
  const marks = step.items.map((i) => doc.checklist[i.id]?.mark ?? '☐');
  const stepHref = (k: number) => hrefOf.project(view.id, 'levantamiento', `checklist/${String(k)}`);

  return (
    <>
      <nav className="plant-steps" aria-label="Pasos">
        {CATALOG.steps.map((s) => {
          const pending = gatePendingCount(doc, s.n);
          return (
            <a key={s.n} href={stepHref(s.n)} aria-current={s.n === n ? 'step' : undefined}>
              <b>
                {s.n} {s.corto}
              </b>
              <small>
                {pending === 0
                  ? '✓ Lista'
                  : pending === 1
                    ? 'Falta 1 punto'
                    : `Faltan ${String(pending)} puntos`}
              </small>
            </a>
          );
        })}
      </nav>
      <div className="plant-step-head">
        <h3>
          Paso {n} · {step.nombre}
        </h3>
        <p>
          Aprueba: <b>{step.aprueba}</b>
        </p>
        <p className="plant-row">
          <span>
            Compuerta: <GatePill pending={gatePendingCount(doc, n)} total={gateItemIds(n).length} />
          </span>
          <span>
            {marks.filter((m) => m === '☑').length} de {marks.filter((m) => m !== 'N/A').length} puntos hechos
          </span>
        </p>
        {step.fk.length === 0 ? null : (
          <ul>
            {step.fk.map((key) => {
              const date = doc.dates[key as DateKey].date;
              return (
                <li key={key}>
                  {CATALOG.fechas.find((f) => f.k === key)?.f}:{' '}
                  <b>{date === null ? 'sin fecha' : longDate(date)}</b>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {behind === undefined ? null : (
        <div className="notice plant-notice" role="status">
          <Pill tone="warn">Aviso</Pill>
          <p>La compuerta del paso {behind.n} aún está pendiente. Puede avanzar en este, pero revísela.</p>
          <div className="act">
            <a className="btn" href={stepHref(behind.n)}>
              Ver paso {behind.n}
            </a>
          </div>
        </div>
      )}
      <div className="tablewrap">
        <table className="data plant-table plant-check" aria-label={`Puntos del paso ${String(n)}`}>
          <thead>
            <tr>
              {HEADERS.map(([label, tip]) => (
                <th key={label} scope="col">
                  {label}
                  {tip === undefined ? null : <Tip label={`Qué va en: ${label}`} text={tip} />}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {step.items.map((item) => {
              const entry = doc.checklist[item.id];
              if (entry === undefined) return null;
              const set = (patch: Partial<ChecklistEntry>) =>
                editor.edit((d) => ({
                  ...d,
                  checklist: {
                    ...d.checklist,
                    [item.id]: { ...(d.checklist[item.id] as ChecklistEntry), ...patch },
                  },
                }));
              const input = (
                label: string,
                field: 'role' | 'name' | 'due' | 'done' | 'notes',
                type: 'text' | 'date' = 'text',
              ) => (
                <input
                  className="input"
                  type={type}
                  aria-label={`${label} de ${item.id}`}
                  aria-invalid={errors[`checklist.${item.id}.${field}`] === undefined ? undefined : true}
                  value={entry[field] ?? ''}
                  onChange={(e) =>
                    set({ [field]: orNull(field === 'name' ? filterName(e.target.value) : e.target.value) })
                  }
                  onBlur={editor.flush}
                  autoComplete="off"
                />
              );
              return (
                <tr key={item.id}>
                  <td className="mono">{item.id}</td>
                  <td className="plant-point">
                    {item.t}
                    {item.tipo === 'Compuerta' ? <span className="tag">Compuerta</span> : null}
                  </td>
                  <td>{input('Rol', 'role')}</td>
                  <td>{input('Nombre', 'name')}</td>
                  <td>{input('Fecha compromiso', 'due', 'date')}</td>
                  <td>{input('Fecha real', 'done', 'date')}</td>
                  <td>
                    <select
                      className="input"
                      aria-label={`Estado de ${item.id}`}
                      value={entry.mark}
                      onChange={(e) => set({ mark: e.target.value as Mark })}
                      onBlur={editor.flush}
                    >
                      {MARKS.map((m) => (
                        <option key={m} value={m}>
                          {MARK_LABEL[m]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>{input('Notas', 'notes')}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="plant-row plant-pager">
        {n > 1 ? (
          <a className="btn" href={stepHref(n - 1)}>
            ← Paso {n - 1}
          </a>
        ) : null}
        {n < 12 ? (
          <a className="btn" href={stepHref(n + 1)}>
            Paso {n + 1} →
          </a>
        ) : null}
      </p>
    </>
  );
}
