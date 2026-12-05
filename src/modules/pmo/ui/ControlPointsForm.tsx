import type { ReactNode } from 'react';
import type { Client, ProjectView } from '../../../renderer/api';
import { hrefOf } from '../../../renderer/route';
import { Pill } from '../../../renderer/ui/Pill';
import { StateIcon } from '../../../renderer/ui/icons';
import {
  MODE_LABELS,
  nextControlPoint,
  VETO_MESSAGE,
  type ControlPoint,
  type CyberOtConformity,
  type Decision,
} from '../domain/control-points';
import { PHASES } from '../domain/types';
import type { ControlPointRecord } from '../model';
import { FieldError, SaveBar, TextAreaField, TextField } from './fields';
import { SectionNotices, useSectionSave, type ToRows } from './section-kit';
import { countChanges, useDraft } from './useDraft';

// Puntos de Control (boceto captura.html #pc, #pc-veto; CA-06 a CA-08, CA-14, CA-16). Pregunta: «¿Qué falta para
// pasar el próximo Punto de Control?». El modo y quién aprueba salen del nivel y de las anclas (dominio); aquí se
// captura la fecha, la decisión y la conformidad Ciber/OT, y el próximo PC y el veto se recalculan al escribir.

const DECISIONS: readonly Decision[] = [
  'Pendiente',
  'Aprobar',
  'Aprobar con condiciones',
  'En espera',
  'No aprobar',
];
const CONFORMITIES: readonly CyberOtConformity[] = ['Pendiente', 'Conforme', 'Con observaciones', 'Veto'];
const NUMBERS = [1, 2, 3, 4, 5, 6, 7] as const;

interface PcRow {
  n: number;
  plannedDate: string;
  actualDate: string;
  decision: string;
  cyberOtConformity: string;
  approver: string;
  notes: string;
  [key: string]: unknown;
}
interface PcValues {
  rows: PcRow[];
  [key: string]: unknown;
}

const text = (s: string): string | null => s.trim() || null;
const oneOf = <T extends string>(list: readonly T[], value: string, fallback: T): T =>
  (list as readonly string[]).includes(value) ? (value as T) : fallback;

/** Una fila del formulario por PC: lo guardado, o la fila en blanco (pendiente). Sin veto, la conformidad es «No aplica». */
function initialRow(n: number, records: readonly ControlPointRecord[], points: ControlPoint[] | null): PcRow {
  const record = records.find((r) => r.n === n);
  const veto = points?.[n - 1]?.cyberOtVeto ?? false;
  const saved = record?.cyberOtConformity;
  return {
    n,
    plannedDate: record?.plannedDate ?? '',
    actualDate: record?.actualDate ?? '',
    decision: record?.decision ?? 'Pendiente',
    cyberOtConformity: veto
      ? saved === undefined || saved === 'No aplica'
        ? 'Pendiente'
        : saved
      : 'No aplica',
    approver: record?.approver ?? '',
    notes: record?.notes ?? '',
  };
}
const initialValues = (view: ProjectView): PcValues => ({
  rows: NUMBERS.map((n) => initialRow(n, view.controlPoints, view.computed.controlPoints)),
});

/** Las 7 filas por número: un borrador antiguo o incompleto no descuadra la tabla. */
const normalize = (saved: PcValues, rows: readonly PcRow[], points: ControlPoint[] | null): PcRow[] =>
  NUMBERS.map((n) => {
    const row = rows.find((r) => r.n === n) ?? (saved.rows[n - 1] as PcRow);
    // Sin Ciber/OT con veto en ese PC la conformidad es «No aplica», también en un borrador restaurado.
    return points !== null && points[n - 1]?.cyberOtVeto === false && row.cyberOtConformity !== 'No aplica'
      ? { ...row, cyberOtConformity: 'No aplica' }
      : row;
  });

function CellInput({
  id,
  label,
  value,
  error,
  onChange,
  onBlur,
}: {
  id: string;
  label: string;
  value: string;
  error: string | undefined;
  onChange: (value: string) => void;
  onBlur: () => void;
}) {
  return (
    <>
      <input
        className="input"
        type="date"
        id={id}
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `e-${id}` : undefined}
      />
      {error ? <FieldError id={`e-${id}`}>{error}</FieldError> : null}
    </>
  );
}

function CellSelect({
  id,
  label,
  value,
  options,
  error,
  onChange,
  onBlur,
}: {
  id: string;
  label: string;
  value: string;
  options: readonly string[];
  error: string | undefined;
  onChange: (value: string) => void;
  onBlur: () => void;
}) {
  return (
    <>
      <select
        className="input pcsel"
        id={id}
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `e-${id}` : undefined}
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
      {error ? <FieldError id={`e-${id}`}>{error}</FieldError> : null}
    </>
  );
}

const stripPrefix = (name: string) => name.replace(/^PC\d\s+/, '');
const FIELD_KEY = /^\d+\.(plannedDate|actualDate|decision|cyberOtConformity)$/;

export function ControlPointsForm({
  client,
  view,
  onSaved,
}: {
  client: Client;
  view: ProjectView;
  onSaved: (view: ProjectView) => void;
}) {
  const base = initialValues(view);
  const draft = useDraft<PcValues>(client, view.id, 'controlPoints', base);
  const points = view.computed.controlPoints;
  const rows = normalize(base, draft.values.rows, points);
  const toRows = (): ToRows => {
    const sent: unknown[] = [];
    const indexMap: number[] = [];
    rows.forEach((row, i) => {
      // Un PC que no aplica y nunca se capturó no genera fila; si ya la tenía, se conserva.
      if (points?.[i]?.applies === false && !view.controlPoints.some((r) => r.n === row.n)) return;
      sent.push({
        n: row.n,
        plannedDate: text(row.plannedDate),
        actualDate: text(row.actualDate),
        decision: oneOf(DECISIONS, row.decision, 'Pendiente'),
        approver: text(row.approver),
        cyberOtConformity: oneOf(
          ['No aplica', ...CONFORMITIES] as readonly CyberOtConformity[],
          row.cyberOtConformity,
          'Pendiente',
        ),
        notes: text(row.notes),
      });
      indexMap.push(i);
    });
    return { ok: true, rows: sent, indexMap };
  };
  const sectionSave = useSectionSave<PcValues>({
    client,
    view,
    section: 'controlPoints',
    toRows,
    fromView: initialValues,
    onSaved,
    draft,
  });
  const { errors, clear, setSaved } = sectionSave;
  const changes = countChanges({ rows }, base);

  if (points === null) {
    const c = view.computed.classification;
    return (
      <section className="panel" aria-labelledby="h-pcs">
        <div className="panel-h">
          <h2 id="h-pcs">Puntos de Control</h2>
          <span className="meta">Sin nivel</span>
        </div>
        <div className="empty">
          <p>
            {c.kind === 'unclassified' ? `${c.reason}. ` : ''}Sin nivel no hay matriz de Puntos de Control.
          </p>
          <a className="btn" href={hrefOf.project(view.id, 'clasificacion')}>
            Completar clasificación
          </a>
        </div>
      </section>
    );
  }

  const setRow = (n: number, patch: Partial<PcRow>) => {
    setSaved(false);
    for (const field of Object.keys(patch)) clear(`${String(n - 1)}.${field}`);
    draft.replace({ rows: rows.map((r) => (r.n === n ? { ...r, ...patch } : r)) });
  };

  const live = nextControlPoint(
    points,
    rows.map((r) => ({
      n: r.n,
      plannedDate: text(r.plannedDate),
      decision: oneOf(DECISIONS, r.decision, 'Pendiente'),
      cyberOtConformity: oneOf(
        ['No aplica', ...CONFORMITIES] as readonly CyberOtConformity[],
        r.cyberOtConformity,
        'Pendiente',
      ),
    })),
  );
  const nextN = live.kind === 'next' ? live.n : null;
  const detail = nextN ?? [...points].reverse().find((p) => p.applies)?.n ?? 1;
  const detailPoint = points[detail - 1] as ControlPoint;
  const detailIndex = detail - 1;
  const vetoed = rows.filter((r) => r.cyberOtConformity === 'Veto');
  const level =
    view.computed.classification.kind === 'classified' ? view.computed.classification.level : null;
  const anyAnchorGate = points.some((p) => p.cyberOtVeto);
  const flush = () => void draft.flush();
  const vetoPhase = vetoed.length === 1 ? PHASES[vetoed[0]?.n ?? 0] : undefined;

  const body = (point: ControlPoint): ReactNode => {
    const row = rows[point.n - 1] as PcRow;
    const i = point.n - 1;
    const id = `pc${String(point.n)}`;
    const label = `PC${String(point.n)}`;
    const next = point.n === nextN;
    if (!point.applies) {
      return (
        <tr key={point.n}>
          <td style={{ width: 176 }}>
            <span className="mono" style={{ fontWeight: 600 }}>
              {label}
            </span>
            <small>{stripPrefix(point.name)}</small>
          </td>
          <td colSpan={5} className="l2" data-label="Modo">
            {point.notApplicableReason}
          </td>
        </tr>
      );
    }
    return (
      <tr key={point.n} className={next ? 'pcrow-next' : undefined}>
        <td style={{ width: 176 }}>
          <span className="mono" style={{ fontWeight: 600 }}>
            {label}
          </span>
          <small>{stripPrefix(point.name)}</small>
        </td>
        <td className="l2" data-label="Modo">
          {MODE_LABELS[point.mode]}
          <small>{point.approvers}</small>
        </td>
        <td className="l2" data-label="Planificada" style={{ width: 144 }}>
          <CellInput
            id={`${id}-plan`}
            label={`${label} fecha planificada`}
            value={row.plannedDate}
            error={errors[`${String(i)}.plannedDate`]}
            onChange={(v) => setRow(point.n, { plannedDate: v })}
            onBlur={flush}
          />
        </td>
        <td className="l2" data-label="Real" style={{ width: 144 }}>
          <CellInput
            id={`${id}-real`}
            label={`${label} fecha real`}
            value={row.actualDate}
            error={errors[`${String(i)}.actualDate`]}
            onChange={(v) => setRow(point.n, { actualDate: v })}
            onBlur={flush}
          />
        </td>
        <td className="l2" data-label="Decisión" style={{ width: 232 }}>
          <CellSelect
            id={`${id}-dec`}
            label={`${label} decisión`}
            value={row.decision}
            options={DECISIONS}
            error={errors[`${String(i)}.decision`]}
            onChange={(v) => setRow(point.n, { decision: v })}
            onBlur={flush}
          />
        </td>
        <td className="l2" data-label="Ciber/OT" style={{ width: 170 }}>
          {point.cyberOtVeto ? (
            <>
              <CellSelect
                id={`${id}-con`}
                label={`${label} conformidad Ciber/OT`}
                value={row.cyberOtConformity}
                options={CONFORMITIES}
                error={errors[`${String(i)}.cyberOtConformity`]}
                onChange={(v) => setRow(point.n, { cyberOtConformity: v })}
                onBlur={flush}
              />
              {row.cyberOtConformity === 'Veto' ? (
                <div className="err" style={{ marginTop: 6 }}>
                  <StateIcon glyph="crit" />
                  {VETO_MESSAGE}
                </div>
              ) : (
                <small>con veto</small>
              )}
            </>
          ) : (
            <>
              <span className="dash" role="img" aria-label="No aplica">
                —
              </span>
              <small>No aplica</small>
            </>
          )}
        </td>
      </tr>
    );
  };

  return (
    <div data-capture={sectionSave.scope}>
      <SectionNotices
        restored={draft.restored}
        errors={errors}
        placed={(key) =>
          FIELD_KEY.test(key) ||
          (key.startsWith(`${String(detailIndex)}.`) && /\.(approver|notes)$/.test(key))
        }
        saved={sectionSave.saved}
        savedText="Los Puntos de Control se guardaron y el proyecto se recalculó."
      />
      <section className="panel" aria-labelledby="h-pcs">
        <div className="panel-h">
          <h2 id="h-pcs">Puntos de Control</h2>
          <span className="meta">
            Nivel {level} · modo y quién aprueba salen del nivel y las anclas
            {anyAnchorGate ? '; PC2 a PC5 con conformidad Ciber/OT' : ''}
          </span>
        </div>
        {vetoed.length > 0 ? (
          <div className="notice" style={{ marginBottom: 16 }}>
            <Pill tone="crit">Veto</Pill>
            <p>
              Ciberseguridad/OT vetó {vetoed.map((r) => `PC${String(r.n)}`).join(' y ')}. No cuenta como
              aprobado aunque la decisión sea «Aprobar»:{' '}
              {vetoPhase === undefined ? 'el proyecto no avanza' : `el proyecto no pasa a ${vetoPhase}`} hasta
              que la conformidad cambie.
            </p>
          </div>
        ) : null}
        <div className="tablewrap">
          <table className="data stackable">
            <thead>
              <tr>
                <th>Punto de Control</th>
                <th>Modo · quién aprueba</th>
                <th>Planificada</th>
                <th>Real</th>
                <th>Decisión</th>
                <th>Conformidad Ciber/OT</th>
              </tr>
            </thead>
            <tbody>{points.map(body)}</tbody>
          </table>
        </div>
        <div className="form section-gap">
          <TextField
            id="pc-apr"
            label={`PC${String(detail)} · Aprobó (nombre)`}
            placeholder="Quién firmó la decisión"
            hint={`Según el Anexo C aprueba ${detailPoint.approvers}.`}
            value={(rows[detailIndex] as PcRow).approver}
            onChange={(v) => setRow(detail, { approver: v })}
            onBlur={flush}
            error={errors[`${String(detailIndex)}.approver`]}
          />
          <TextAreaField
            id="pc-obs"
            label={`PC${String(detail)} · Observaciones`}
            value={(rows[detailIndex] as PcRow).notes}
            onChange={(v) => setRow(detail, { notes: v })}
            onBlur={flush}
            error={errors[`${String(detailIndex)}.notes`]}
          />
        </div>
        <SaveBar
          label="Guardar Puntos de Control"
          changes={changes}
          stamp={draft.stamp}
          failure={sectionSave.failure ?? draft.failure}
          busy={sectionSave.busy}
          onDiscard={() => void sectionSave.discard()}
          onSave={() => void sectionSave.save()}
        />
      </section>
    </div>
  );
}
