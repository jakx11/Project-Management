import { TEXTS } from '../../transfer/texts';
import { buildActaFinal, type ActaInput, type PointRow } from './acta-model';
import { ActaHead, ActaSheet, Boxes, Pairs, Signatures, VerdictLine } from './acta-parts';

// T435 · Acta de Aceptación Final (boceto estados 43–44): A4 vertical, dos hojas, siempre en claro. El periodo de
// garantía y las firmas van en blanco, para llenar a mano.

const TITLE_ID = 'acta-final-title';

function Points({ rows, label }: { rows: PointRow[]; label: string }) {
  return (
    <table className="acta-table" aria-label={label}>
      <thead>
        <tr>
          <th>ID</th>
          <th>Punto de verificación</th>
          <th>Estado</th>
          <th>Fecha</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((p) => (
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
    </table>
  );
}

export function ActaFinal({ input }: { input: ActaInput }) {
  const m = buildActaFinal(input);
  const title = (key: string): string => m.sections.find((s) => s.key === key)?.title ?? '';
  return (
    <ActaSheet orientation="portrait" titleId={TITLE_ID}>
      <div className="acta-page">
        <ActaHead org={m.org} title={m.title} titleId={TITLE_ID} id={input.id} name={input.general.name} />
        <section>
          <h2>{title('datos')}</h2>
          <Pairs rows={m.project} />
        </section>
        <section>
          <h2>{title('antecedentes')}</h2>
          {m.background.length === 0 ? <p className="empty">{TEXTS.t166}</p> : null}
          <table className="acta-table" hidden={m.background.length === 0} aria-label={title('antecedentes')}>
            <thead>
              <tr>
                <th>Fase o módulo</th>
                <th>Transferencia</th>
                <th>Fecha del acta</th>
                <th>Acta firmada</th>
                <th>Aceptación</th>
              </tr>
            </thead>
            <tbody>
              {m.background.map((f) => (
                <tr key={f.name}>
                  <td>{f.name}</td>
                  <td>{f.transferDate}</td>
                  <td>{f.actDate}</td>
                  <td>{f.signed}</td>
                  <td>{f.acceptance}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section>
          <h2>{title('garantia')}</h2>
          <p className="hint">{TEXTS.t160}</p>
          <Pairs rows={m.warranty} />
        </section>
        <section>
          <h2>{title('verificacion')}</h2>
          <Pairs rows={m.verification} />
        </section>
        <section>
          <h2>{title('criticos')}</h2>
          {m.criticalUnmet.length === 0 ? (
            <p className="empty">{TEXTS.t166}</p>
          ) : (
            <Points rows={m.criticalUnmet} label={title('criticos')} />
          )}
        </section>
        <section>
          <h2>{title('observaciones')}</h2>
          {m.observations.length === 0 ? (
            <p className="empty">{TEXTS.t166}</p>
          ) : (
            <table className="acta-table" aria-label={title('observaciones')}>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Pendiente</th>
                  <th>Severidad</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {m.observations.map((p) => (
                  <tr key={p.id}>
                    <td>{p.id}</td>
                    <td>{p.description}</td>
                    <td>{p.severity}</td>
                    <td>{p.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
      <div className="acta-page">
        <section>
          <h2>{title('cierre')}</h2>
          {m.closing.length === 0 ? (
            <p className="empty">{TEXTS.t166}</p>
          ) : (
            <Points rows={m.closing} label={title('cierre')} />
          )}
        </section>
        <section>
          <h2>{title('indicadores')}</h2>
          <Pairs rows={m.indicators} />
        </section>
        <section>
          <h2>{title('garantias')}</h2>
          {m.contracts.length === 0 ? (
            <p className="empty">{TEXTS.t166}</p>
          ) : (
            <table className="acta-table" aria-label={title('garantias')}>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Tipo</th>
                  <th>Equipo o servicio</th>
                  <th>Proveedor</th>
                  <th>Fin</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {m.contracts.map((c) => (
                  <tr key={c.id}>
                    <td>{c.id}</td>
                    <td>{c.type}</td>
                    <td>{c.item}</td>
                    <td>{c.vendor}</td>
                    <td>{c.end}</td>
                    <td>{c.state}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        <section>
          <h2>{title('declaracion')}</h2>
          <p>{m.declaration}</p>
          <Boxes boxes={m.acceptance} />
          <VerdictLine verdict={m.verdict} />
        </section>
        <section>
          <h2>{title('firmas')}</h2>
          <Signatures lines={m.signatures} />
        </section>
      </div>
    </ActaSheet>
  );
}
