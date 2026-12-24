import type { MilestoneRecord } from '../model';
import { MilestoneRows } from './MilestoneRows';
import { fmt1 } from '../../../renderer/ui/format';
import { plural } from './list-parts';
import { ORIGIN_TEXT } from './origin';

// Lo capturado a mano antes del cronograma (CR-17, CR-19): vigente si el proyecto no tiene cronograma, y si lo tiene
// se conserva a la vista pero no cuenta. Nadie lo edita desde aquí.

export function ReferenceBlock({
  milestones,
  progressPct,
  counts,
}: {
  milestones: readonly MilestoneRecord[];
  progressPct: number | null;
  /** `true` si el proyecto no tiene cronograma y estos valores son los vigentes. */
  counts: boolean;
}) {
  const parts = [
    plural(milestones.length, 'hito', 'hitos'),
    progressPct === null
      ? 'sin % de avance'
      : `${Number.isInteger(progressPct) ? String(progressPct) : fmt1(progressPct)} % de avance`,
    counts ? 'son los vigentes: el proyecto no tiene cronograma' : 'no cuentan: el proyecto tiene cronograma',
  ];
  return (
    <section className="panel section-gap cr-ref" aria-labelledby="h-ref">
      <div className="panel-h">
        <h2 id="h-ref">{ORIGIN_TEXT.referencia}</h2>
        <span className="meta">{parts.join(' · ')}</span>
      </div>
      {milestones.length === 0 ? (
        <p className="muted">Sin hitos capturados a mano.</p>
      ) : (
        <MilestoneRows rows={milestones} label="Hitos de referencia" muted={!counts} />
      )}
    </section>
  );
}
