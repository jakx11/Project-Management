import type { ReactNode } from 'react';
import type { Client, ProjectView } from '../../../renderer/api';
import { Pill } from '../../../renderer/ui/Pill';
import { Tip } from '../../../renderer/ui/Tip';
import { FACTOR_GUIDE } from '../domain/factor-guide';
import {
  anchorLevel,
  classify,
  durationMonths,
  scoreByRanges,
  type Classification,
} from '../domain/classify';
import { controlPoints, MODE_LABELS, type ControlPoint } from '../domain/control-points';
import {
  ANCHOR_LABELS,
  ANCHORS,
  ANNEX_A_PARAMS,
  FACTOR_LABELS,
  MANUAL_FACTORS,
  WEIGHTED_FACTORS,
  type AnchorName,
  type ManualFactor,
  type Rating,
  type WeightedFactor,
} from '../domain/types';
import type { ClassificationData } from '../model';
import { countMarked, effectiveTechScore, type TechChecklist } from '../domain/tech-checklist';
import { FieldError, Rate, SaveBar } from '../../../renderer/ui/fields';
import { fmt1, fmt2, fmtInt } from '../../../renderer/ui/format';
import { SectionNotices, useSectionSave } from './section-kit';
import { TechChecklistBox } from './TechChecklistBox';
import { useDraft } from '../../../renderer/ui/useDraft';

// Clasificación (boceto captura.html #clasificacion, #clasificacion-falta; CA-02, CA-03, CA-05, CA-16). Pregunta:
// «¿Qué dato falta o está mal, y qué cambia el resultado?». La responde el panel «Nivel de gobierno», que se
// recalcula mientras se califica con las mismas funciones puras del dominio que usa el servicio.

/**
 * Valores del formulario. `techComplexity` es el valor manual (solo cuenta si `techForced`); el puntaje de la
 * lista de verificación se deriva, no se guarda aparte.
 */
type ClassificationValues = Record<ManualFactor | AnchorName, Rating> & {
  techChecklist: TechChecklist | null;
  techForced: boolean;
};

const toValues = (c: ClassificationData): ClassificationValues => ({
  ...c.factors,
  ...c.anchors,
  techChecklist: c.techChecklist,
  techForced: c.techForced,
});
const toData = (v: ClassificationValues): ClassificationData => ({
  factors: Object.fromEntries(MANUAL_FACTORS.map((f) => [f, v[f]])) as Record<ManualFactor, Rating>,
  techChecklist: v.techChecklist,
  techForced: v.techForced,
  anchors: Object.fromEntries(ANCHORS.map((a) => [a, v[a]])) as Record<AnchorName, Rating>,
});

const ANCHOR_RULES: Record<AnchorName, string> = {
  cyber: '5 → Estratégico · 4 → Estándar',
  ot: '4 o 5 → Estratégico · 3 → Estándar',
  regulatory: '4 o 5 → Estándar',
  continuity: '5 → Estratégico · 4 → Estándar',
};

const isManual = (f: WeightedFactor): f is ManualFactor => f !== 'budget' && f !== 'duration';
const Dash = () => (
  <span className="dash" role="img" aria-label="Sin dato">
    —
  </span>
);

/** «PC1, PC6, PC7: visto bueno ágil» por cada modo, y qué PC llevan conformidad Ciber/OT. */
function implications(points: readonly ControlPoint[]): string[] {
  const lines: string[] = [];
  const applying = points.filter((p) => p.applies);
  if (applying.length === 7 && applying.every((p) => p.mode === 'Formal')) {
    lines.push('Los 7 Puntos de Control son formales.');
  } else {
    for (const mode of ['Ágil', 'Breve', 'Formal'] as const) {
      const ns = applying.filter((p) => p.mode === mode).map((p) => `PC${String(p.n)}`);
      if (ns.length > 0) lines.push(`${ns.join(', ')}: ${MODE_LABELS[mode].toLowerCase()}.`);
    }
  }
  const gated = applying.filter((p) => p.cyberOtVeto).map((p) => p.n);
  if (gated.length > 0) {
    const range =
      gated.length > 1 ? `PC${String(gated[0])} a PC${String(gated.at(-1))}` : `PC${String(gated[0])}`;
    lines.push(`${range} llevan conformidad Ciber/OT, que puede vetar.`);
  }
  for (const p of points.filter((q) => !q.applies)) lines.push(`PC${String(p.n)} no aplica.`);
  return lines;
}

function Result({ c, points }: { c: Classification; points: ControlPoint[] | null }) {
  if (c.kind === 'unclassified') {
    return (
      <>
        <div className="lead">
          <Pill tone="neutral">Sin clasificar</Pill>
        </div>
        <p className="lead-sub">{c.reason}. Sin nivel no hay matriz de Puntos de Control.</p>
      </>
    );
  }
  const byAnchor = c.decidedBy !== 'score';
  return (
    <>
      <div className="lead">{c.level}</div>
      <p className="lead-sub">
        {byAnchor ? (
          <>
            Lo eleva el ancla <strong>{ANCHOR_LABELS[c.decidedBy as AnchorName]}</strong>. Por puntaje sería{' '}
            {c.levelByScore}.
          </>
        ) : (
          <>Lo define el puntaje ponderado.</>
        )}
      </p>
      <dl className="kv">
        <dt>Puntaje ponderado</dt>
        <dd>
          <span className="num">{fmt2(c.weightedScore)}</span> <small>→ {c.levelByScore}</small>
        </dd>
        <dt>Estándar desde</dt>
        <dd>
          <span className="num">2,50</span>
        </dd>
        <dt>Estratégico desde</dt>
        <dd>
          <span className="num">3,80</span>
        </dd>
        <div style={{ display: 'contents' }} className={byAnchor ? 'decider' : undefined}>
          <dt>Por anclas</dt>
          <dd>{c.levelByAnchors === 'Simple' ? 'no elevan' : c.levelByAnchors}</dd>
        </div>
      </dl>
      {points === null ? null : (
        <>
          <p className="implica-h">Qué implica</p>
          <ul className="implica">
            {implications(points).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

export function ClassificationForm({
  client,
  view,
  onSaved,
}: {
  client: Client;
  view: ProjectView;
  onSaved: (view: ProjectView) => void;
}) {
  const draft = useDraft<ClassificationValues>(
    client,
    view.id,
    'classification',
    toValues(view.classification),
  );
  const sectionSave = useSectionSave<ClassificationValues>({
    client,
    view,
    section: 'classification',
    toRows: (v) => ({ ok: true, rows: toData(v) }),
    fromView: (v) => toValues(v.classification),
    onSaved,
    draft,
  });
  const { errors, clear, setSaved } = sectionSave;
  const v = draft.values;
  const params = view.paramsSnapshot ?? ANNEX_A_PARAMS;
  const { general } = view;

  const data = toData(v);
  const result = classify(
    {
      ...data,
      approvedBudgetUsd: general.approvedBudgetUsd,
      startDate: general.startDate,
      plannedEndDate: general.plannedEndDate,
    },
    params,
  );
  const points =
    result.kind === 'classified'
      ? controlPoints(
          result.level,
          data.anchors,
          view.benefits.flatMap((b) => (b.type === null ? [] : [{ type: b.type }])),
        )
      : null;

  const months =
    general.startDate !== null && general.plannedEndDate !== null
      ? durationMonths(general.startDate, general.plannedEndDate)
      : null;
  const techScore = effectiveTechScore({
    techChecklist: v.techChecklist,
    techForced: v.techForced,
    techComplexity: v.techComplexity,
  });
  const ratedCount = WEIGHTED_FACTORS.filter((f) =>
    f === 'techComplexity'
      ? techScore !== null
      : isManual(f)
        ? v[f] !== null
        : f === 'budget'
          ? general.approvedBudgetUsd !== null
          : months !== null,
  ).length;

  const change = (key: ManualFactor | AnchorName, value: Rating, errorKey: string) => {
    setSaved(false);
    clear(errorKey);
    draft.set(key, value);
  };

  const changeTech = (patch: Partial<Pick<ClassificationValues, 'techChecklist' | 'techForced'>>) => {
    setSaved(false);
    clear('techChecklist');
    draft.replace({ ...v, ...patch });
  };
  /** Forzar precarga el puntaje efectivo de ahora como valor manual; volver a automático conserva la lista. */
  const setForced = (forced: boolean) => {
    setSaved(false);
    clear('techChecklist');
    clear('factors.techComplexity');
    draft.replace({ ...v, techForced: forced, techComplexity: forced ? techScore : v.techComplexity });
  };

  const factorRow = (f: WeightedFactor): ReactNode => {
    const weight = params.weights[f];
    let control: ReactNode;
    let rating: number | null;
    let note: string | null = null;
    if (f === 'techComplexity' && !v.techForced) {
      // Calculada: sale de la lista de verificación de abajo.
      rating = techScore;
      control = (
        <span className="derived">
          {v.techChecklist === null || rating === null
            ? 'Falta evaluar'
            : `${String(countMarked(v.techChecklist))} de 6 → ${String(rating)}`}
        </span>
      );
      if (rating === null) note = 'Falta evaluar';
    } else if (isManual(f)) {
      rating = v[f];
      control = (
        <Rate
          value={v[f]}
          label={FACTOR_LABELS[f]}
          onChange={(value) => change(f, value, `factors.${f}`)}
          onBlur={() => void draft.flush()}
          invalid={Boolean(errors[`factors.${f}`])}
          describedBy={errors[`factors.${f}`] ? `e-f-${f}` : undefined}
        />
      );
      if (rating === null) note = 'Falta calificar';
    } else if (f === 'budget') {
      rating =
        general.approvedBudgetUsd === null
          ? null
          : scoreByRanges(general.approvedBudgetUsd, params.budgetRanges);
      control = (
        <span className="derived">
          {general.approvedBudgetUsd === null
            ? 'Falta el presupuesto aprobado'
            : `${fmtInt(general.approvedBudgetUsd)} USD → ${String(rating)}`}
        </span>
      );
    } else {
      rating = months === null ? null : scoreByRanges(months, params.durationRanges);
      control = (
        <span className="derived">
          {months === null ? 'Falta una fecha' : `${fmt1(months)} meses → ${String(rating)}`}
        </span>
      );
    }
    return (
      <li key={f} className={rating === null && isManual(f) ? 'missing' : undefined}>
        <span className="name">
          {FACTOR_LABELS[f]}
          <Tip label={`Qué evalúa: ${FACTOR_LABELS[f]}`} text={FACTOR_GUIDE[f]} />
          {isManual(f) ? (
            note === null ? null : (
              <small>{note}</small>
            )
          ) : (
            <small>Sale de los datos generales</small>
          )}
          {errors[`factors.${f}`] ? <FieldError id={`e-f-${f}`}>{errors[`factors.${f}`]}</FieldError> : null}
        </span>
        <span className="w">{fmtInt(weight)} %</span>
        {control}
        <span className="out">
          {rating === null ? (
            <Dash />
          ) : (
            <>
              <strong>{fmt2((weight * rating) / 100)}</strong> pts
            </>
          )}
        </span>
        {f === 'techComplexity' ? (
          <TechChecklistBox
            checklist={v.techChecklist}
            forced={v.techForced}
            error={errors.techChecklist}
            onChecklist={(next) => changeTech({ techChecklist: next })}
            onForced={setForced}
            onBlur={() => void draft.flush()}
          />
        ) : null}
      </li>
    );
  };

  return (
    <div className="split" data-capture={sectionSave.scope}>
      <div className="stack">
        <SectionNotices
          restored={draft.restored}
          errors={errors}
          placed={(key) => /^(factors|anchors)\.\w+$/.test(key) || key === 'techChecklist'}
        />
        <section className="panel" aria-labelledby="h-fac">
          <div className="panel-h">
            <h2 id="h-fac">Factores</h2>
            <span className="meta">Califique de 1 (bajo) a 5 (alto) · {ratedCount} de 10</span>
          </div>
          <ul className="factors">{WEIGHTED_FACTORS.map(factorRow)}</ul>
        </section>
        <section className="panel" aria-labelledby="h-anc">
          <div className="panel-h">
            <h2 id="h-anc">Anclas</h2>
            <span className="meta">Elevan el nivel sin importar el puntaje</span>
          </div>
          <ul className="factors anchors">
            {ANCHORS.map((a) => {
              const level = anchorLevel(a, v[a]);
              return (
                <li
                  key={a}
                  className={result.kind === 'classified' && result.decidedBy === a ? 'decider' : undefined}
                >
                  <span className="name">
                    {ANCHOR_LABELS[a]}
                    <Tip label={`Qué evalúa: ${ANCHOR_LABELS[a]}`} text={FACTOR_GUIDE[a]} />
                    <small>{ANCHOR_RULES[a]}</small>
                    {errors[`anchors.${a}`] ? (
                      <FieldError id={`e-a-${a}`}>{errors[`anchors.${a}`]}</FieldError>
                    ) : null}
                  </span>
                  <Rate
                    value={v[a]}
                    label={ANCHOR_LABELS[a]}
                    onChange={(value) => change(a, value, `anchors.${a}`)}
                    onBlur={() => void draft.flush()}
                    invalid={Boolean(errors[`anchors.${a}`])}
                    describedBy={errors[`anchors.${a}`] ? `e-a-${a}` : undefined}
                  />
                  <span className="out">
                    {v[a] === null ? <Dash /> : <strong>{level ?? 'no eleva'}</strong>}
                  </span>
                </li>
              );
            })}
          </ul>
          <SaveBar
            label="Guardar clasificación"
            changes={draft.changes}
            stamp={draft.stamp}
            failure={sectionSave.failure ?? draft.failure}
            busy={sectionSave.busy}
            saved={sectionSave.saved}
            onDiscard={() => void sectionSave.discard()}
            onSave={() => void sectionSave.save()}
          />
        </section>
      </div>
      <aside className="panel sticky" aria-labelledby="h-res">
        <div className="panel-h">
          <h2 id="h-res">Nivel de gobierno</h2>
          <span className="meta">
            {view.paramsSnapshot === null ? 'Parámetros por defecto' : 'Parámetros del equipo'}
          </span>
        </div>
        <Result c={result} points={points} />
      </aside>
    </div>
  );
}
