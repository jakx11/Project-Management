import { useState } from 'react';
import { Pill } from '../../../../renderer/ui/Pill';
import { daysBetween } from '../../schedule/dates';
import { computeSchedule } from '../../schedule/compute';
import type { ScheduleData } from '../../schedule/types';
import { TEXTS } from '../../transfer/texts';
import type { Indicators, Lesson, Signature, TransferData } from '../../transfer/types';
import { NumberField, TextField } from '../fields';
import './transfer.css';
import './CloseView.css';
import type { TransferViewProps } from './view-props';
import { AddRowButton } from '../row-kit';

// T432 · Cierre y firmas (boceto estados 22–26; D6, D7): indicadores al cierre sin umbrales ni metas, las seis
// firmas (registro: no cambian ningún veredicto) y las lecciones aprendidas. Lo calculado sale de `summary`.

const usd = (n: number): string => n.toLocaleString('en-US', { maximumFractionDigits: 2 });
const signedPct = (n: number): string => {
  const body = Math.abs(n).toFixed(1).replace('.', ',');
  return `${n > 0 ? '+' : n < 0 ? '−' : ''}${body} %`;
};

/** Duración de la línea base y desviación: los dos números de la fórmula (las mismas fuentes que `scheduleCompliance`). */
function scheduleFormula(
  schedule: ScheduleData,
  today: string,
  pct: number,
): { text: string; early: boolean } | null {
  let first: string | null = null;
  let last: string | null = null;
  for (const t of schedule.tasks) {
    if (t.baselineStart !== null && (first === null || t.baselineStart < first)) first = t.baselineStart;
    if (t.baselineEnd !== null && (last === null || t.baselineEnd > last)) last = t.baselineEnd;
  }
  if (first === null || last === null) return null;
  const duration = daysBetween(first, last);
  const deviation = computeSchedule(schedule, schedule.cutoffDate ?? today).deviationDays;
  if (deviation === null) return null;
  const sign = deviation < 0 ? '−' : '+';
  return {
    text: `${String(duration)} d de línea base ÷ (${String(duration)} d ${sign} ${String(Math.abs(deviation))} d de desviación) × 100 = ${String(pct)} %.`,
    early: deviation < 0,
  };
}

/** Número en texto: conserva lo que se escribe mientras sea el mismo valor (p. ej. «12,»). */
function NumInput({
  id,
  label,
  hint,
  unit,
  value,
  error,
  disabled,
  integer,
  thousands,
  onValue,
  onBlur,
}: {
  id: string;
  label: string;
  hint?: string;
  unit: string;
  value: number | null;
  error: string | undefined;
  disabled: boolean;
  integer?: boolean;
  /** Solo el costo muestra miles con coma; en un % «99,999» es decimal. */
  thousands?: boolean;
  onValue: (v: number | null) => void;
  onBlur: () => void;
}) {
  const parse = (s: string): number | null | undefined => {
    // «105,000» (la forma en que la pantalla muestra los miles) es 105 000; cualquier otra coma es decimal.
    const raw = s.trim();
    const t =
      thousands && /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(raw) ? raw.replace(/,/g, '') : raw.replace(',', '.');
    if (t === '') return null;
    const n = Number(t);
    return Number.isFinite(n) && (!integer || /^\d+$/.test(t)) ? n : undefined;
  };
  const [text, setText] = useState(value === null ? '' : String(value));
  const shown = parse(text) === value ? text : value === null ? '' : String(value);
  return (
    <NumberField
      id={id}
      label={label}
      unit={unit}
      value={shown}
      error={error}
      {...(hint === undefined ? {} : { hint })}
      onChange={(s) => {
        if (disabled) return;
        setText(s);
        const n = parse(s);
        if (n !== undefined) onValue(n);
      }}
      onBlur={onBlur}
    />
  );
}

export function CloseView({
  transfer,
  summary,
  today,
  view,
  readOnly,
  errors,
  edit,
  flush,
}: TransferViewProps) {
  const ind = transfer.indicators;
  const setInd = (patch: Partial<Indicators>) => {
    edit((t: TransferData) => ({ ...t, indicators: { ...t.indicators, ...patch } }));
  };
  const setSig = (i: number, patch: Partial<Signature>) => {
    edit((t) => ({
      ...t,
      signatures: t.signatures.map((s, k) =>
        k === i ? { ...s, ...patch } : s,
      ) as TransferData['signatures'],
    }));
  };
  const setLesson = (i: number, patch: Partial<Lesson>) => {
    edit((t) => ({ ...t, lessons: t.lessons.map((l, k) => (k === i ? { ...l, ...patch } : l)) }));
  };
  const addLesson = () => {
    edit((t) => ({ ...t, lessons: [...t.lessons, { topic: '', lesson: '', owner: null, date: null }] }));
  };
  const blur = () => {
    void flush();
  };
  const str = (v: string | null): string => v ?? '';
  const orNull = (s: string): string | null => (s === '' ? null : s);

  const sc = summary.scheduleCompliance;
  const formula =
    sc.source === 'cronograma' && sc.pct !== null ? scheduleFormula(view.schedule, today, sc.pct) : null;
  const budget = view.general.approvedBudgetUsd;
  const hasBudget = budget !== null && budget !== 0;
  const variation = summary.costVariationPct;

  return (
    <fieldset className="tc-fs" disabled={readOnly} data-readonly={readOnly}>
      <section className="panel" aria-labelledby="h-ind">
        <div className="panel-h">
          <h2 id="h-ind">{TEXTS.t119}</h2>
          <span className="meta">{TEXTS.t120}</span>
        </div>
        <div className="tc-ind">
          <NumInput
            id="c-disp"
            label="Disponibilidad del sistema durante el periodo de estabilización (%)"
            unit="%"
            hint={TEXTS.t121}
            value={ind.availabilityPct}
            error={errors['indicators.availabilityPct']}
            disabled={readOnly}
            onValue={(v) => {
              setInd({ availabilityPct: v });
            }}
            onBlur={blur}
          />
          <NumInput
            id="c-inc"
            label="Incidentes de ciberseguridad durante el proyecto (n.º)"
            unit="n.º"
            hint="Número entero"
            integer
            value={ind.cyberIncidents}
            error={errors['indicators.cyberIncidents']}
            disabled={readOnly}
            onValue={(v) => {
              setInd({ cyberIncidents: v });
            }}
            onBlur={blur}
          />
          {sc.source === 'cronograma' && sc.pct !== null ? (
            <div className="field">
              <span className="label-l">{CRON_LABEL}</span>
              <div className="tc-calc">
                <span className="big">
                  {sc.pct}
                  <small>%</small>
                </span>
                <span className="tc-formula">{formula?.text ?? `${String(sc.pct)} %.`}</span>
                <span className="tc-formula">
                  <Pill tone="neutral">{TEXTS.t123}</Pill> {formula?.early ? TEXTS.t133 : TEXTS.t124}
                </span>
              </div>
            </div>
          ) : (
            <NumInput
              id="c-cron"
              label={CRON_LABEL}
              unit="%"
              hint={TEXTS.t121}
              value={ind.scheduleCompliancePct}
              error={errors['indicators.scheduleCompliancePct']}
              disabled={readOnly}
              onValue={(v) => {
                setInd({ scheduleCompliancePct: v });
              }}
              onBlur={blur}
            />
          )}
          <NumInput
            id="c-pres"
            label="Cumplimiento del presupuesto (real contra planeado, %)"
            unit="%"
            hint={TEXTS.t121}
            value={ind.budgetCompliancePct}
            error={errors['indicators.budgetCompliancePct']}
            disabled={readOnly}
            onValue={(v) => {
              setInd({ budgetCompliancePct: v });
            }}
            onBlur={blur}
          />
          <div className="field">
            <span className="label-l">Presupuesto aprobado</span>
            <span className="ro">{hasBudget ? `${usd(budget)} USD` : 'Sin presupuesto'}</span>
            <span className="hint">{TEXTS.t125}</span>
          </div>
          <NumInput
            id="c-cost"
            thousands
            label="Costo real"
            unit="USD"
            hint="Moneda del proyecto"
            value={ind.actualCost}
            error={errors['indicators.actualCost']}
            disabled={readOnly}
            onValue={(v) => {
              setInd({ actualCost: v });
            }}
            onBlur={blur}
          />
          <div className="field">
            <span className="label-l">Variación del costo (automática)</span>
            <div className="tc-calc">
              <span className="big">{variation === null ? '—' : signedPct(variation)}</span>
              <span className="tc-formula">
                {variation === null || !hasBudget || ind.actualCost === null
                  ? TEXTS.t135
                  : `${usd(ind.actualCost)} ÷ ${usd(budget)} − 1 = ${signedPct(variation)}.`}
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="panel section-gap" aria-labelledby="h-fir">
        <div className="panel-h">
          <h2 id="h-fir">{TEXTS.t127}</h2>
          <span className="meta">
            {`${String(summary.signaturesDone)} de 6 recogidas · son registro, no cambian ningún veredicto`}
          </span>
        </div>
        {transfer.signatures.map((s, i) => (
          <div className="tc-sig" key={i}>
            <TextField
              id={`s-r${String(i)}`}
              label="Rol"
              value={s.role}
              error={errors[`signatures.${String(i)}.role`]}
              onChange={(v) => {
                setSig(i, { role: v });
              }}
              onBlur={blur}
            />
            <TextField
              id={`s-n${String(i)}`}
              kind="name"
              label="Nombre"
              value={str(s.name)}
              error={errors[`signatures.${String(i)}.name`]}
              onChange={(v) => {
                setSig(i, { name: orNull(v) });
              }}
              onBlur={blur}
            />
            <TextField
              id={`s-d${String(i)}`}
              label="Fecha de firma"
              placeholder="AAAA-MM-DD"
              value={str(s.date)}
              error={errors[`signatures.${String(i)}.date`]}
              onChange={(v) => {
                setSig(i, { date: orNull(v) });
              }}
              onBlur={blur}
            />
            <div className="field">
              <label className="tc-chk">
                <input
                  type="checkbox"
                  checked={s.signed}
                  disabled={readOnly}
                  onChange={(e) => {
                    setSig(i, { signed: e.target.checked });
                    blur();
                  }}
                />
                Firmado
              </label>
              {s.signed ? <Pill tone="good">Firmada</Pill> : <Pill tone="neutral">Pendiente</Pill>}
            </div>
          </div>
        ))}
      </section>

      <section className="panel section-gap" aria-labelledby="h-les">
        <div className="panel-h">
          <h2 id="h-les">{TEXTS.t129}</h2>
          <div className="tc-right">
            <span className="meta">{`${String(transfer.lessons.length)} registradas`}</span>
            <AddRowButton label={TEXTS.t131} disabled={readOnly} onClick={addLesson} />
          </div>
        </div>
        {transfer.lessons.length === 0 ? (
          <div className="empty">
            <p>Sin lecciones todavía. Agrega la primera: qué aprendió el equipo y quién la mantiene.</p>
          </div>
        ) : (
          transfer.lessons.map((l, i) => (
            <div className="tc-less" key={i}>
              <TextField
                id={`l-t${String(i)}`}
                label="Paso (o tema)"
                value={l.topic}
                error={errors[`lessons.${String(i)}.topic`]}
                onChange={(v) => {
                  setLesson(i, { topic: v });
                }}
                onBlur={blur}
              />
              <TextField
                id={`l-l${String(i)}`}
                label="Lección aprendida"
                value={l.lesson}
                error={errors[`lessons.${String(i)}.lesson`]}
                onChange={(v) => {
                  setLesson(i, { lesson: v });
                }}
                onBlur={blur}
              />
              <TextField
                id={`l-o${String(i)}`}
                kind="name"
                label="Responsable de actualizar"
                value={str(l.owner)}
                error={errors[`lessons.${String(i)}.owner`]}
                onChange={(v) => {
                  setLesson(i, { owner: orNull(v) });
                }}
                onBlur={blur}
              />
              <TextField
                id={`l-d${String(i)}`}
                label="Fecha"
                placeholder="AAAA-MM-DD"
                value={str(l.date)}
                error={errors[`lessons.${String(i)}.date`]}
                onChange={(v) => {
                  setLesson(i, { date: orNull(v) });
                }}
                onBlur={blur}
              />
              <button
                className="btn small danger"
                type="button"
                disabled={readOnly}
                onClick={() => {
                  edit((t) => ({ ...t, lessons: t.lessons.filter((_, k) => k !== i) }));
                  blur();
                }}
              >
                {`Quitar lección ${String(i + 1)}`}
              </button>
            </div>
          ))
        )}
        {transfer.lessons.length === 0 ? null : (
          <div className="add-row-foot">
            <AddRowButton label={TEXTS.t131} disabled={readOnly} onClick={addLesson} />
          </div>
        )}
      </section>
    </fieldset>
  );
}

const CRON_LABEL = 'Cumplimiento del cronograma (real contra planeado, %)';
