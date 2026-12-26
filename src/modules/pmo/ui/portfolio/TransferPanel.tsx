import { useId, useState } from 'react';
import { StateIcon } from '../../../../renderer/ui/icons';
import { Pill } from '../../../../renderer/ui/Pill';
import type { ProjectRow, TransferRow } from '../../portfolio/aggregate-types';
import { TEXTS } from '../../transfer/texts';
import type { Verdict } from '../../transfer/types';
import { plural } from './portfolio-state';
import type { TabProps } from './tab-types';
import './TransferPanel.css';

// Panel «Transferencia y cierre por proyecto» del Tablero (T442; boceto estados 38 a 40; CT-22, CT-25, CT-26). Solo
// cuenta y avisa: cada cifra sale de `row.transfer` (aggregate) y los veredictos van en texto además del color.

const COLUMNS = [
  'Proyecto',
  'Avance de la verificación',
  'Críticos pendientes',
  'Altos abiertos',
  'Contratos',
  'Acta de Transferencia',
  'Acta de Aceptación Final',
] as const;
const RIGHT = new Set<string>([
  'Avance de la verificación',
  'Críticos pendientes',
  'Altos abiertos',
  'Contratos',
]);
const NO_READY = 'Ningún proyecto está listo para firmar.';

const hasData = (r: ProjectRow): boolean => r.transfer !== null || r.transferIssue !== null;

function VerdictCell({ verdict, withText }: { verdict: Verdict; withText: boolean }) {
  return (
    <>
      {verdict.ok ? <Pill tone="good">{TEXTS.t041}</Pill> : <Pill tone="crit">{TEXTS.t002}</Pill>}
      {withText ? <span className="sub1">{verdict.text}</span> : null}
    </>
  );
}

function Figures({ t }: { t: TransferRow }) {
  return (
    <>
      <td className="r">
        {t.packagePct} %
        <span className="pctbar" aria-hidden="true">
          <i style={{ width: `${String(Math.min(100, Math.max(0, t.packagePct)))}%` }} />
        </span>
      </td>
      <td className="r">
        {t.criticalPending > 0 ? (
          <>
            <StateIcon glyph="crit" size={10} /> {t.criticalPending}
          </>
        ) : (
          <>
            <StateIcon glyph="ok" size={10} /> 0
          </>
        )}
      </td>
      <td className="r">
        {t.openHigh > 0 ? (
          <>
            <StateIcon glyph="up" size={10} /> {t.openHigh}
          </>
        ) : (
          '0'
        )}
      </td>
      <td className="r">
        {t.dueSoon} por vencer
        {t.expired > 0 ? (
          <span className="sub1">
            <StateIcon glyph="crit" size={10} /> {t.expired} vencidos
          </span>
        ) : null}
      </td>
      <td>
        <VerdictCell verdict={t.verdictTransfer} withText />
      </td>
      <td>
        <VerdictCell verdict={t.verdictFinal} withText={false} />
      </td>
    </>
  );
}

function Row({ row, openProject }: { row: ProjectRow; openProject: (key: string) => void }) {
  return (
    <tr>
      <td>
        <button
          type="button"
          className="ptab-rowlink"
          onClick={() => {
            openProject(row.key);
          }}
        >
          <span className="mono id">{row.key}</span> <span className="nm">{row.name}</span>
        </button>
        <span className="sub1">
          {row.projectType ?? 'Sin tipo'} · {row.manager ?? 'Sin gerente'}
        </span>
      </td>
      {row.transfer !== null ? (
        <Figures t={row.transfer} />
      ) : (
        <td colSpan={COLUMNS.length - 1}>
          {row.transferIssue !== null ? (
            <span className="warnline">
              <StateIcon glyph="warn" size={10} />
              {row.transferIssue}
            </span>
          ) : (
            <span className="muted">{TEXTS.t184}</span>
          )}
        </td>
      )}
    </tr>
  );
}

export function TransferPanel({ summary, openProject }: Pick<TabProps, 'summary' | 'openProject'>) {
  const [ready, setReady] = useState(false);
  const headingId = useId();
  const all = summary.rows;
  if (!all.some(hasData)) return null;
  const shown = ready ? all.filter((r) => r.transfer?.ready === true) : all;
  const nReady = all.filter((r) => r.transfer?.ready === true).length;
  const count = `${String(shown.length)} de ${plural(all.length, 'proyecto', 'proyectos')}`;
  return (
    <section className="panel" aria-labelledby={headingId}>
      <div className="panel-h">
        <h2 id={headingId}>{TEXTS.t180}</h2>
        <span className="meta">{ready ? `${count} · filtro: listos para firmar` : count}</span>
      </div>
      <div className="tc-board-chips" role="group" aria-label="Filtro de transferencia">
        <button
          type="button"
          className="chip"
          aria-pressed={!ready}
          onClick={() => {
            setReady(false);
          }}
        >
          {TEXTS.t182}
        </button>
        <button
          type="button"
          className="chip"
          aria-pressed={ready}
          onClick={() => {
            setReady(true);
          }}
        >
          {TEXTS.t183} <span className="n">{nReady}</span>
        </button>
      </div>
      <div className="tablewrap free">
        <table className="data" aria-labelledby={headingId}>
          <thead>
            <tr>
              {COLUMNS.map((c) => (
                <th key={c} scope="col" className={RIGHT.has(c) ? 'r' : undefined}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 ? (
              <tr>
                <td colSpan={COLUMNS.length}>
                  <div className="empty">
                    <p>{NO_READY}</p>
                  </div>
                </td>
              </tr>
            ) : (
              shown.map((r) => <Row key={r.key} row={r} openProject={openProject} />)
            )}
          </tbody>
        </table>
      </div>
      <p className="fnote">{TEXTS.t185}</p>
    </section>
  );
}
