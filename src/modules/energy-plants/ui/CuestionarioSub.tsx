import { useState } from 'react';
import { hrefOf } from '../../../renderer/route';
import { Pill } from '../../../renderer/ui/Pill';
import { CATALOG, type CatalogQuestion } from '../domain/catalog';
import { applyAutoRequirements, DEPENDS_ON, questionOff } from '../domain/rules';
import { answeredCount } from '../domain/summary';
import type { Answer } from '../domain/types';
import type { SubProps } from './Levantamiento';
import type { LevDraft } from './plant-state';
import { orNull } from './text';

// «Cuestionario» (CA-07): las preguntas por bloques A–H. A1, A2 y A6 se toman de «Proyecto»; G1–G3 cuentan personas.
// Al cambiar una respuesta se ajustan los requerimientos (CA-10) y se dice cuántos cambiaron.

const OTHER = '__otro';

export function CuestionarioSub({ editor }: SubProps) {
  const { doc, view } = editor;
  const [changed, setChanged] = useState(0);

  const setAnswer = (id: string, patch: Partial<Answer>) =>
    editor.edit((d) => {
      const next: Answer = { answer: null, detail: null, ...d.answers[id], ...patch };
      const answers = Object.fromEntries(Object.entries(d.answers).filter(([key]) => key !== id));
      if (next.answer !== null || next.detail !== null) answers[id] = next;
      const updated: LevDraft = { ...d, answers };
      if (!('answer' in patch)) return updated;
      const auto = applyAutoRequirements(updated);
      setChanged(auto.changed);
      return auto.doc as LevDraft;
    });

  const people = doc.people.filter((p) => p.name !== null);
  const fromProject: Record<string, string> = {
    A1: doc.info.types.join(' + '),
    A2: editor.general('gLocation'),
    A6: doc.info.modality ?? '',
  };
  const counts: Record<string, number> = {
    G1: people.filter((p) => p.origin === 'Nueva contratación').length,
    G2: people.filter((p) => p.origin === 'Otro proyecto').length,
    G3: people.filter((p) => p.device !== null).length,
  };

  const control = (q: CatalogQuestion) => {
    if (q.kind === 'proy') {
      const value = fromProject[q.id] ?? '';
      return (
        <p className="plant-answer">
          {value === '' ? <span className="muted">Sin dato todavía</span> : <b>{value}</b>}{' '}
          <a className="link" href={hrefOf.project(view.id, 'levantamiento', 'proyecto')}>
            Se llena en «Proyecto»
          </a>
        </p>
      );
    }
    if (q.kind === 'pers') {
      const n = counts[q.id] ?? 0;
      return (
        <p className="plant-answer">
          <b>
            {n} {n === 1 ? 'persona' : 'personas'}
          </b>{' '}
          <span className="muted">según «Personal y equipos»</span>
        </p>
      );
    }
    const answer = doc.answers[q.id]?.answer ?? null;
    const detail = doc.answers[q.id]?.detail ?? null;
    const input = (label: string, value: string | null, field: keyof Answer, type: 'text' | 'date') => (
      <label className="field">
        <span className="hint">{label}</span>
        <input
          className="input"
          type={type}
          aria-label={`${label} de ${q.id}`}
          value={value ?? ''}
          onChange={(e) => setAnswer(q.id, { [field]: orNull(e.target.value) })}
          onBlur={editor.flush}
          autoComplete="off"
        />
      </label>
    );
    if (q.kind === 'f2')
      return (
        <div className="plant-answer-grid">
          {input('Fecha de la PMU', answer, 'answer', 'date')}
          {input('Fecha de la RTU', detail, 'detail', 'date')}
        </div>
      );
    if (q.kind === 'texto')
      return (
        <textarea
          className="input"
          aria-labelledby={`q-${q.id}`}
          value={answer ?? ''}
          onChange={(e) => setAnswer(q.id, { answer: orNull(e.target.value) })}
          onBlur={editor.flush}
        />
      );
    const options = q.opts ?? [];
    const other = answer !== null && !options.includes(answer);
    return (
      <div className="plant-answer-grid">
        <label className="field">
          <span className="hint">Respuesta</span>
          <select
            className="input"
            aria-labelledby={`q-${q.id}`}
            value={answer === null ? '' : other ? OTHER : answer}
            onChange={(e) => {
              const value = e.target.value;
              setAnswer(q.id, { answer: value === '' ? null : value === OTHER ? '' : value });
            }}
            onBlur={editor.flush}
          >
            <option value="">Sin responder</option>
            {options.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
            <option value={OTHER}>Otro (escribir)</option>
          </select>
        </label>
        {other ? (
          <label className="field">
            <span className="hint">Otro texto</span>
            <input
              className="input"
              aria-label={`Otro texto de ${q.id}`}
              value={answer}
              onChange={(e) => setAnswer(q.id, { answer: e.target.value })}
              onBlur={editor.flush}
              autoComplete="off"
            />
          </label>
        ) : null}
        {input('Detalle', detail, 'detail', 'text')}
      </div>
    );
  };

  return (
    <>
      <p className="sub">
        <b>{answeredCount(doc, editor.general('gLocation') || null)}</b> de 45 preguntas respondidas.
      </p>
      {/* La región viva existe siempre para que el lector anuncie el cambio; el aviso, solo si hubo. */}
      <div role="status" aria-label="Requerimientos">
        {changed === 0 ? null : (
          <div className="notice plant-notice">
            <Pill tone="neutral">Requerimientos</Pill>
            <p>
              {changed} {changed === 1 ? 'requerimiento cambió' : 'requerimientos cambiaron'} según tu
              respuesta (entre «Por confirmar» y «No»). Lo marcado a mano no se tocó.
            </p>
          </div>
        )}
      </div>
      {CATALOG.cuest.map((block) => (
        <div key={block.bloque} className="plant-block">
          <h3 className="grp-h mt">{block.bloque}</h3>
          {block.preguntas.map((q) => {
            const parent = DEPENDS_ON[q.id];
            const off = parent !== undefined && questionOff(doc, parent);
            return (
              <fieldset key={q.id} className={`plant-q${off ? ' off' : ''}`}>
                <legend id={`q-${q.id}`}>
                  {q.id} · {q.q}
                </legend>
                <p className="hint">
                  Pasos {q.pasos}.
                  {off ? ` No aplica: ${parent} es «${doc.answers[parent]?.answer ?? 'No'}».` : ''}
                </p>
                {control(q)}
              </fieldset>
            );
          })}
        </div>
      ))}
    </>
  );
}
