import { useState } from 'react';
import { Pill } from '../../../renderer/ui/Pill';
import { StateIcon } from '../../../renderer/ui/icons';
import {
  TECH_FACTORS,
  TECH_FACTOR_INFO,
  countMarked,
  techScoreFor,
  type TechChecklist,
} from '../domain/tech-checklist';
import { FieldError } from '../../../renderer/ui/fields';

// Lista de verificación de Complejidad tecnológica (fase A): seis preguntas de sí/no de las que sale el puntaje
// 1-5. Debajo de la fila «Complejidad tecnológica» de Factores. Casillas como botones `role="checkbox"`: se operan
// con Tab, Espacio e Intro; el ✓ acompaña al color (nunca solo color).

const NONE: TechChecklist = [false, false, false, false, false, false];

export function TechChecklistBox({
  checklist,
  forced,
  error,
  onChecklist,
  onForced,
  onBlur,
}: {
  checklist: TechChecklist | null;
  forced: boolean;
  error?: string | undefined;
  onChecklist: (next: TechChecklist | null) => void;
  /** Cambia el modo: `true` = forzar a mano, `false` = volver a automático. */
  onForced: (forced: boolean) => void;
  onBlur: () => void;
}) {
  // Entra abierta; con un error se abre sola (CR-18).
  const [open, setOpen] = useState(true);
  const shown = open || error !== undefined;
  const marked = checklist === null ? null : countMarked(checklist);
  const toggle = (index: number) => {
    const next = [...(checklist ?? NONE)];
    next[index] = !next[index];
    onChecklist(next as unknown as TechChecklist);
  };

  return (
    <div
      className={`tech-box${forced ? ' forced' : ''}`}
      role="group"
      aria-labelledby="h-tech"
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? 'e-tech' : undefined}
      tabIndex={error ? -1 : undefined}
    >
      <div className="tech-head">
        <button
          type="button"
          className="tech-toggle"
          aria-expanded={shown}
          aria-controls="tech-body"
          onClick={() => setOpen(!shown)}
        >
          <span aria-hidden="true">{shown ? '▾' : '▸'}</span>
          <span id="h-tech" className="tech-title">
            Lista de verificación · Complejidad tecnológica
          </span>
        </button>
        {forced ? null : (
          <span className="tech-count">
            {marked === null || checklist === null
              ? 'sin evaluar'
              : `${String(marked)} de 6 · puntaje ${String(techScoreFor(marked))}`}
          </span>
        )}
      </div>
      <div id="tech-body" className="tech-body" hidden={!shown}>
        <div className="tech-mode">
          {forced ? <Pill tone="warn">Forzado a mano</Pill> : <Pill tone="neutral">Automático</Pill>}
          <button type="button" className="link-btn" onClick={() => onForced(!forced)} onBlur={onBlur}>
            {forced ? 'Volver a automático' : 'Forzar valor'}
          </button>
        </div>
        {forced ? (
          <p className="tech-forced-note">
            Puntaje forzado a mano. Pulse “Volver a automático” para usar la lista de verificación.
          </p>
        ) : null}
        <div className="tech-list">
          {TECH_FACTORS.map((factor, index) => {
            const on = checklist?.[index] === true;
            const info = TECH_FACTOR_INFO[factor];
            return (
              <button
                key={factor}
                type="button"
                role="checkbox"
                aria-checked={on}
                disabled={forced}
                className={`tech-item${on ? ' on' : ''}`}
                onClick={() => toggle(index)}
                onBlur={onBlur}
              >
                <span className="tech-mark" aria-hidden="true">
                  {on ? <StateIcon glyph="ok" /> : null}
                </span>
                <span className="tech-text">
                  <strong>{info.name}</strong>
                  <span>{info.description}</span>
                </span>
              </button>
            );
          })}
        </div>
        <div className="tech-actions">
          <button
            type="button"
            className="btn small"
            disabled={forced}
            onClick={() => onChecklist(NONE)}
            onBlur={onBlur}
          >
            Ninguno aplica (puntaje 1)
          </button>
          <button
            type="button"
            className="btn small ghost"
            disabled={forced || checklist === null}
            onClick={() => onChecklist(null)}
            onBlur={onBlur}
          >
            Reiniciar lista
          </button>
        </div>
      </div>
      {error ? <FieldError id="e-tech">{error}</FieldError> : null}
    </div>
  );
}
