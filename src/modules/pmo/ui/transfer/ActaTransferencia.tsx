import { TEXTS } from '../../transfer/texts';
import { EXTRA_TEXTS } from '../../transfer/texts-extra';
import { buildActaTransferencia, type ActaInput } from './acta-model';
import { ActaHead, ActaSheet, Boxes, Pairs, Signatures, VerdictLine } from './acta-parts';

// T435 · Acta de Transferencia a Operaciones (boceto estados 40–42): A4 horizontal, tres hojas (datos, fases y
// pendientes · paquete · declaración y firmas), siempre en claro. Se imprime aunque el veredicto diga «NO todavía».

const TITLE_ID = 'acta-transferencia-title';

export function ActaTransferencia({ input }: { input: ActaInput }) {
  const m = buildActaTransferencia(input);
  const [entrega, fases, pendientes, paquete, declaracion, firmas] = m.sections;
  return (
    <ActaSheet orientation="landscape" titleId={TITLE_ID}>
      <div className="acta-page">
        <ActaHead org={m.org} title={m.title} titleId={TITLE_ID} id={input.id} name={input.general.name} />
        <section>
          <h2>{entrega?.title}</h2>
          <Pairs rows={m.delivery} />
        </section>
        <section>
          <h2>{fases?.title}</h2>
          {m.phases.length === 0 ? <p className="empty">{TEXTS.t166}</p> : null}
          <table className="acta-table" hidden={m.phases.length === 0} aria-label={fases?.title}>
            <thead>
              <tr>
                <th>Fase o módulo</th>
                <th>Alcance</th>
                <th>Transferencia</th>
                <th>Go-Live</th>
                <th>Estado</th>
                <th>Acta firmada</th>
              </tr>
            </thead>
            <tbody>
              {m.phases.map((f) => (
                <tr key={f.name}>
                  <td>{f.name}</td>
                  <td>{f.scope}</td>
                  <td>{f.transferDate}</td>
                  <td>{f.goLive}</td>
                  <td>{f.status}</td>
                  <td>{f.signed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section>
          <h2>{pendientes?.title}</h2>
          {m.punch.length === 0 ? (
            <p className="empty">{EXTRA_TEXTS.noOpenPunch}</p>
          ) : (
            <table className="acta-table" aria-label={pendientes?.title}>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Pendiente</th>
                  <th>Severidad</th>
                  <th>Estado</th>
                  <th>Fase o módulo</th>
                  <th>Responsable</th>
                  <th>Compromiso</th>
                </tr>
              </thead>
              <tbody>
                {m.punch.map((p) => (
                  <tr key={p.id}>
                    <td>{p.id}</td>
                    <td>{p.description}</td>
                    <td>{p.severity}</td>
                    <td>{p.status}</td>
                    <td>{p.phase}</td>
                    <td>{p.owner}</td>
                    <td>{p.commitDate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
      <div className="acta-page">
        <section>
          <h2>{paquete?.title}</h2>
          <table className="acta-table acta-points" aria-label={paquete?.title}>
            <thead>
              <tr>
                <th>ID</th>
                <th>Punto de verificación</th>
                <th>Estado</th>
                <th>Fecha</th>
              </tr>
            </thead>
            {m.groups.map((g) => (
              <tbody key={g.name}>
                <tr className="group">
                  <th colSpan={4} scope="colgroup">
                    {g.name} · {g.progress} ({String(g.pct)} %)
                  </th>
                </tr>
                {g.points.map((p) => (
                  <tr key={p.id}>
                    <td>{p.id}</td>
                    <td>
                      {p.text}
                      {p.critical ? <b className="crit"> {TEXTS.t146}</b> : null}
                    </td>
                    <td>{p.status}</td>
                    <td>{p.date}</td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </section>
      </div>
      <div className="acta-page">
        <section>
          <h2>{declaracion?.title}</h2>
          <p>{m.declaration}</p>
          <Boxes boxes={m.acceptance} />
          <VerdictLine verdict={m.verdict} />
        </section>
        <section>
          <h2>{firmas?.title}</h2>
          <Signatures lines={m.signatures} />
        </section>
      </div>
    </ActaSheet>
  );
}
