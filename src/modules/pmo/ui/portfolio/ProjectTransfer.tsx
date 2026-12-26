import { Pill } from '../../../../renderer/ui/Pill';
import type { ProjectRow } from '../../portfolio/aggregate-types';
import type { PortfolioProject } from '../../portfolio/model';
import { TEXTS } from '../../transfer/texts';
import type { Verdict } from '../../transfer/types';

// Ficha «Transferencia y cierre» de solo lectura de la pestaña Proyecto del Tablero (T450, D-11). Nada se edita, se
// guarda, se imprime ni se exporta aquí. Las cifras salen de `row.transfer` (aggregate, con el corte) y del digest, que
// sale de la misma `summarize` que usa la pestaña de la app: los mismos textos para la misma entrada.

function VerdictBlock({ title, verdict }: { title: string; verdict: Verdict }) {
  return (
    <div className="prj-tc-verdict">
      <span className="k">{title}</span>
      {verdict.ok ? <Pill tone="good">{TEXTS.t041}</Pill> : <Pill tone="crit">{TEXTS.t002}</Pill>}
      <p className="big">{verdict.text}</p>
      {verdict.ok || verdict.reasons.length === 0 ? null : (
        <>
          <p className="hint">
            <b>{TEXTS.t011}</b>
          </p>
          <ul>
            {verdict.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

export function ProjectTransfer({ project, row }: { project: PortfolioProject; row: ProjectRow }) {
  const digest = project.transferDigest;
  const t = row.transfer;
  return (
    <section className="panel sec" aria-labelledby="prj-h-transferencia">
      <div className="panel-h">
        <h2 id="prj-h-transferencia">{TEXTS.t004}</h2>
        <Pill tone="neutral">{TEXTS.t210}</Pill>
      </div>
      {digest === null || t === null ? (
        <p className="mini-empty">{project.transferIssue ?? 'Sin transferencia guardada.'}</p>
      ) : (
        <>
          <div className="prj-tc-verdicts">
            <VerdictBlock title={TEXTS.t001} verdict={t.verdictTransfer} />
            <VerdictBlock title={TEXTS.t156} verdict={t.verdictFinal} />
          </div>
          <dl className="prj-tc-figures">
            <div>
              <dt>Avance de la verificación</dt>
              <dd>{`${String(t.packagePct)} %`}</dd>
            </div>
            <div>
              <dt>Críticos pendientes</dt>
              <dd>{String(t.criticalPending)}</dd>
            </div>
            <div>
              <dt>Pendientes Altos abiertos</dt>
              <dd>{String(t.openHigh)}</dd>
            </div>
            <div>
              <dt>Contratos por vencer</dt>
              <dd>{String(t.dueSoon)}</dd>
            </div>
            <div>
              <dt>Contratos vencidos</dt>
              <dd>{String(t.expired)}</dd>
            </div>
            <div>
              <dt>Servicios sin monitoreo</dt>
              <dd>{String(digest.unmonitored)}</dd>
            </div>
            <div>
              <dt>Fases firmadas</dt>
              <dd>{`${String(digest.phasesSigned)} de ${String(digest.phases)}`}</dd>
            </div>
            <div>
              <dt>Firmas</dt>
              <dd>{String(digest.signaturesDone)}</dd>
            </div>
          </dl>
        </>
      )}
    </section>
  );
}
