import { Pill } from '../../../../renderer/ui/Pill';
import { TEXTS } from '../../transfer/texts';
import type { ProgressBucket, TransferData, TransferSummary, Verdict } from '../../transfer/types';
import type { TransferViewProps } from './view-props';

// Resumen (T428; boceto D3): los dos veredictos lado a lado, los indicadores, el avance por grupo y por fase y los
// críticos pendientes. Toda cifra sale de `summary` (la misma regla `summarize`); `transfer` solo da los nombres.

const MAX_CRITICAL = 8;
const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);

function VerdictPanel({
  id,
  title,
  verdict,
  openTotal,
  okHint,
}: {
  id: string;
  title: string;
  verdict: Verdict;
  openTotal: number;
  okHint: string;
}) {
  return (
    <section className={`tc-verdict ${verdict.ok ? 'ok' : 'no'}`} aria-labelledby={id}>
      <span className="k" id={id}>
        {title}
      </span>
      <div>{verdict.ok ? <Pill tone="good">{TEXTS.t041}</Pill> : <Pill tone="crit">{TEXTS.t002}</Pill>}</div>
      <p className="big">{verdict.text}</p>
      {verdict.ok ? (
        <p className="hint">
          {openTotal > 0
            ? `Hay ${String(openTotal)} ${plural(openTotal, 'pendiente no crítico abierto', 'pendientes no críticos abiertos')}: ${okHint}.`
            : TEXTS.t136}
        </p>
      ) : (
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
    </section>
  );
}

function Kpi({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: React.ReactNode;
  sub: React.ReactNode;
  tone?: 'good' | 'warn' | 'crit' | undefined;
}) {
  return (
    <li className="kpi">
      <p className="kl">{label}</p>
      <div className={`kv ${tone ?? ''}`}>{value}</div>
      <p className="ks">{sub}</p>
    </li>
  );
}

function Bars({ buckets }: { buckets: ProgressBucket[] }) {
  return (
    <ul className="tc-groups">
      {buckets.map((b) => (
        <li key={b.id}>
          <span>{b.name}</span>
          <span className={`meter${b.active > 0 && b.done === b.active ? ' g' : ''}`} aria-hidden="true">
            <i style={{ width: `${String(b.pct)}%` }} />
          </span>
          <span className="n">
            {b.done} / {b.active}
          </span>
          <span className="pc">{b.pct} %</span>
        </li>
      ))}
    </ul>
  );
}

function criticalPending(t: TransferData, summary: TransferSummary) {
  const pending = t.points.filter((p) => p.critical && p.status === 'pendiente');
  return { shown: pending.slice(0, MAX_CRITICAL), total: summary.critical.pending };
}

export function SummaryView({ transfer, summary, go }: TransferViewProps) {
  const { critical, open, contracts, services } = summary;
  const crit = criticalPending(transfer, summary);
  const noCriticalActive = critical.active === 0;
  const groupName = (id: string) => transfer.groups.find((g) => g.groupId === id)?.name ?? '';

  return (
    <>
      <div className="tc-verdicts">
        <VerdictPanel
          id="tc-v-transfer"
          title={TEXTS.t001}
          verdict={summary.verdictTransfer}
          openTotal={open.total}
          okHint="firmar como «aceptado con pendientes registrados»"
        />
        <VerdictPanel
          id="tc-v-final"
          title={TEXTS.t156}
          verdict={summary.verdictFinal}
          openTotal={open.total}
          okHint="firmar como «aceptado con observaciones menores registradas»"
        />
      </div>

      <ul className="kpis tc-kpis" aria-label="Indicadores de la transferencia">
        <Kpi
          label="Avance de la verificación"
          value={
            <>
              {summary.packagePct} <span className="u">%</span>
            </>
          }
          sub={`${String(summary.donePoints)} de ${String(summary.activePoints)} puntos activos`}
        />
        <Kpi
          label={TEXTS.t003.replace(/:$/, '')}
          value={
            <>
              <span aria-hidden="true">{critical.pending > 0 ? '✖' : '✔'}</span> {critical.pending}
            </>
          }
          sub={`${String(critical.done)} de ${String(critical.active)} cumplidos`}
          tone={critical.pending > 0 ? 'crit' : 'good'}
        />
        <Kpi
          label="Pendientes abiertos"
          value={
            <>
              <span aria-hidden="true">{open.high > 0 ? '▲' : '•'}</span> {open.total}
            </>
          }
          sub={`${String(open.high)} Alta · ${String(open.medium)} Media · ${String(open.low)} Baja`}
          tone={open.high > 0 ? 'crit' : open.total > 0 ? 'warn' : 'good'}
        />
        <Kpi
          label="Contratos por vencer (90 días)"
          value={
            <>
              <span aria-hidden="true">{contracts.dueSoon > 0 ? '▲' : '✔'}</span> {contracts.dueSoon}
            </>
          }
          sub={`${String(contracts.expired)} vencidos · ${String(contracts.total)} registrados`}
          tone={contracts.expired > 0 ? 'crit' : contracts.dueSoon > 0 ? 'warn' : 'good'}
        />
        <Kpi
          label="Servicios en monitoreo"
          value={
            <>
              {services.monitored}
              <span className="u">/{services.delivered}</span>
            </>
          }
          sub={
            services.unmonitored > 0
              ? `${String(services.unmonitored)} ${plural(services.unmonitored, 'entregado sin monitoreo', 'entregados sin monitoreo')}`
              : services.delivered > 0
                ? 'todos los entregados monitoreados'
                : TEXTS.t019
          }
          tone={services.unmonitored > 0 ? 'crit' : undefined}
        />
        <Kpi
          label="Actas de Transferencia firmadas"
          value={
            <>
              {summary.phasesSigned}
              <span className="u">/{summary.phases}</span>
            </>
          }
          sub={summary.modalityLabel}
        />
      </ul>

      <div className="tc-two">
        <section className="panel" aria-labelledby="tc-h-group">
          <div className="panel-h">
            <h2 id="tc-h-group">{TEXTS.t020}</h2>
            <span className="meta">{TEXTS.t021}</span>
          </div>
          <Bars buckets={summary.byGroup} />
        </section>
        {summary.phases > 1 ? (
          <section className="panel" aria-labelledby="tc-h-phase">
            <div className="panel-h">
              <h2 id="tc-h-phase">{TEXTS.t033}</h2>
              <span className="meta">{summary.modalityLabel}</span>
            </div>
            <Bars buckets={summary.byPhase} />
          </section>
        ) : null}
      </div>

      <section className="panel section-gap" aria-labelledby="tc-h-crit">
        <div className="panel-h">
          <h2 id="tc-h-crit">{TEXTS.t023}</h2>
          <div className="tc-right">
            <span className="meta">{crit.total > 0 ? `${String(crit.total)} en total` : TEXTS.t045}</span>
            {crit.total > 0 ? (
              <button className="btn small" type="button" onClick={() => go('paquete')}>
                {TEXTS.t026}
              </button>
            ) : null}
          </div>
        </div>
        {crit.total === 0 ? (
          <p className="tc-sub">{noCriticalActive ? TEXTS.t047 : TEXTS.t046}</p>
        ) : (
          <div className="tablewrap">
            <table className="data stackable">
              <thead>
                <tr>
                  <th scope="col">ID</th>
                  <th scope="col">Punto</th>
                  <th scope="col">Grupo</th>
                  <th scope="col">Responsable</th>
                </tr>
              </thead>
              <tbody>
                {crit.shown.map((p) => (
                  <tr key={p.pointId}>
                    <td style={{ width: 60 }}>
                      <span className="mono">{p.pointId}</span>
                    </td>
                    <td className="cut">{p.text}</td>
                    <td className="l2" data-label="Grupo">
                      {groupName(p.groupId)}
                    </td>
                    <td className="l2" data-label="Responsable">
                      {p.owner ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {crit.total > MAX_CRITICAL ? (
              <p className="tc-sub">{`Y ${String(crit.total - MAX_CRITICAL)} más…`}</p>
            ) : null}
          </div>
        )}
      </section>
    </>
  );
}
