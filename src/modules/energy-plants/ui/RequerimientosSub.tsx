import { useState } from 'react';
import { Pill } from '../../../renderer/ui/Pill';
import { LIMITS } from '../domain/schema';
import { MARKS, PRIORITIES, REQUIREMENT_STATUSES, type Mark, type Requirement } from '../domain/types';
import type { SubProps } from './Levantamiento';
import { nextId, RowList } from './row-list';

// «Requerimientos» (CA-10): filtros por área (con su conteo), respuesta, prioridad y texto. Una respuesta puesta a
// mano deja de ser automática: el cuestionario ya no la cambia.

const TRACE = ['Alcance', 'Diseño', 'Contrato', 'Instalación', 'Prueba'] as const;
const MARK_LABEL: Record<Mark, string> = { '☐': '☐ Pendiente', '☑': '☑ Cumplido', 'N/A': 'N/A No aplica' };
const NO_FILTER = { area: '', status: '', priority: '', text: '' };

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const blank = (rows: Requirement[]): Requirement => ({
  id: nextId(
    'REQ',
    rows.map((r) => r.id),
    3,
  ),
  area: null,
  text: null,
  origin: null,
  priority: null,
  verification: null,
  status: 'Por confirmar',
  auto: false,
  owner: null,
  date: null,
  trace: ['☐', '☐', '☐', '☐', '☐'],
  evidence: null,
  notes: null,
});

export function RequerimientosSub({ editor }: SubProps) {
  const { doc } = editor;
  const [filter, setFilter] = useState(NO_FILTER);
  const set = (patch: Partial<typeof NO_FILTER>) => setFilter((f) => ({ ...f, ...patch }));
  const rows = doc.requirements;
  const needle = plain(filter.text.trim());
  const matches = (r: Requirement) =>
    (filter.area === '' || r.area === filter.area) &&
    (filter.status === '' || r.status === filter.status) &&
    (filter.priority === '' || r.priority === filter.priority) &&
    (needle === '' || plain([r.id, r.text, r.origin, r.owner, r.notes].join(' ')).includes(needle));
  const count = rows.filter(matches).length;
  const areas = [...new Set([...doc.areas, ...rows.flatMap((r) => (r.area === null ? [] : [r.area]))])];
  const chip = (area: string, label: string, n: number) => (
    <button
      key={label}
      type="button"
      className="chip"
      aria-pressed={filter.area === area}
      onClick={() => set({ area })}
    >
      {label} <span className="n">{n}</span>
    </button>
  );
  const picker = (label: string, key: 'status' | 'priority', all: string, options: readonly string[]) => (
    <label className="field">
      <span className="hint">{label}</span>
      <select
        className="input"
        aria-label={label}
        value={filter[key]}
        onChange={(e) => set({ [key]: e.target.value })}
      >
        <option value="">{all}</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <>
      <div className="chips plant-areas" role="group" aria-label="Requerimientos por área">
        {chip('', 'Todas las áreas', rows.length)}
        {areas.map((a) => chip(a, a, rows.filter((r) => r.area === a).length))}
      </div>
      <div className="plant-answer-grid plant-filters">
        {picker('¿La planta lo tendrá?', 'status', 'Todas las respuestas', REQUIREMENT_STATUSES)}
        {picker('Prioridad', 'priority', 'Todas las prioridades', PRIORITIES)}
        <label className="field">
          <span className="hint">Buscar</span>
          <input
            className="input"
            type="search"
            aria-label="Buscar"
            value={filter.text}
            onChange={(e) => set({ text: e.target.value })}
            autoComplete="off"
          />
        </label>
      </div>
      <p className="muted" role="status">
        {count} de {rows.length} requerimientos
      </p>
      <RowList
        editor={editor}
        list="requirements"
        label="Requerimientos"
        noun="requerimiento"
        nouns="requerimientos"
        max={LIMITS.requirements}
        nameOf={(r) => r.id}
        blank={blank}
        visible={matches}
        onAdd={() => setFilter(NO_FILTER)}
        columns={[
          { head: 'ID', cell: (r) => <span className="mono">{r.id}</span> },
          { head: 'Área', cell: (r) => r.area },
          { head: 'Requerimiento', cell: (r) => <div className="plant-req">{r.text}</div> },
          { head: 'Prioridad', cell: (r) => r.priority ?? 'Sin definir' },
          {
            head: '¿La planta lo tendrá?',
            tip: '«No» puesto por el cuestionario vuelve a «Por confirmar» si cambia la respuesta.',
            cell: (r, f, what) => (
              <>
                <select
                  className="input"
                  aria-label={`¿La planta tendrá ${what}?`}
                  value={r.status}
                  onChange={(e) =>
                    f.set({ status: e.target.value as Requirement['status'], auto: false, manual: true })
                  }
                  onBlur={editor.flush}
                >
                  {REQUIREMENT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                {r.auto ? <Pill tone="neutral">Automático</Pill> : null}
              </>
            ),
          },
          {
            head: 'Trazabilidad',
            tip: 'Marcas cumplidas sobre las que aplican.',
            cell: (r) =>
              `${String(r.trace.filter((m) => m === '☑').length)} de ${String(r.trace.filter((m) => m !== 'N/A').length)}`,
          },
        ]}
        details={(r, f) => (
          <>
            {f.text('id', 'ID', 'Identificador del requerimiento, por ejemplo OP-01.')}
            {f.select('area', 'Área', 'Grupo al que pertenece.', areas)}
            {f.text('text', 'Requerimiento', 'Lo que la planta debe cumplir.', { kind: 'area', wide: true })}
            {f.text('origin', 'Origen', 'Quién lo pide o qué pregunta del cuestionario lo activa.')}
            {f.select('priority', 'Prioridad', 'Alta, Media o Baja.', PRIORITIES)}
            {f.text('verification', 'Verificación', 'Cómo se comprueba que se cumple.', { wide: true })}
            {f.text('owner', 'Responsable', 'La persona que responde por él. Solo nombres.', {
              kind: 'name',
            })}
            {f.text('date', 'Fecha', 'Fecha de cumplimiento o de revisión.', { kind: 'date' })}
            {TRACE.map((step, i) => (
              <label className="field" key={step}>
                <span className="label">{step}</span>
                <select
                  className="input"
                  aria-label={`Trazabilidad: ${step}`}
                  value={r.trace[i]}
                  onChange={(e) =>
                    f.set({
                      trace: r.trace.map((m, j) =>
                        j === i ? (e.target.value as Mark) : m,
                      ) as Requirement['trace'],
                    })
                  }
                  onBlur={editor.flush}
                >
                  {MARKS.map((m) => (
                    <option key={m} value={m}>
                      {MARK_LABEL[m]}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            {f.text('evidence', 'Evidencia', 'Dónde está la prueba: documento o acta.', { wide: true })}
            {f.text('notes', 'Notas', 'Lo que ayude a entenderlo.', { kind: 'area', wide: true })}
          </>
        )}
      />
    </>
  );
}
