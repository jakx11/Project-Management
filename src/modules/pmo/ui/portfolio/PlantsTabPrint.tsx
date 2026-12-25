import type { ReactNode } from 'react';
import { longDate } from '../../../../renderer/ui/format';
import type { PlantRow, PlantsView } from '../../portfolio/plants';
import { codText, pctText, StatusPill } from './PlantsTabParts';

// Lo que solo sale en el PDF del reporte (spec plantas-reporte): la lectura del portafolio y una sección por planta
// visible. En pantalla está oculto (`.plt-print`).

export function PortfolioReading({ view }: { view: PlantsView }) {
  return (
    <section className="panel sec plt-print" aria-label="Lectura del portafolio">
      <div className="panel-h">
        <h2>Lectura del portafolio</h2>
      </div>
      <ul className="plt-reading">
        {view.reading.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </section>
  );
}

const dateText = (iso: string | null): string => (iso === null ? 'sin fecha' : longDate(iso));
const orDash = (value: string | number | null): string => (value === null ? '—' : String(value));

/** Título y tabla; sin filas, la frase de `empty`. */
function Block({
  title,
  head,
  rows,
  empty,
}: {
  title: string;
  head: string[];
  rows: { key: string; cells: ReactNode[] }[];
  empty: string;
}) {
  return (
    <div className="plt-block">
      <h3>{title}</h3>
      {rows.length === 0 ? (
        <p className="mini-empty">{empty}</p>
      ) : (
        <div className="tablewrap free">
          <table className="data" aria-label={title}>
            <thead>
              <tr>
                {head.map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key}>
                  {row.cells.map((cell, i) => (
                    <td key={head[i]}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Sheet({ row }: { row: PlantRow }) {
  const { report } = row;
  const identification = [
    report.code ?? row.key,
    report.types.join(' + '),
    report.capacityMw === null ? 'sin dato de MW' : `${String(report.capacityMw).replace('.', ',')} MW`,
    `Gerente: ${row.manager ?? 'Sin gerente'}`,
    report.modality === null ? '' : `Modalidad: ${report.modality}`,
    report.sections === null ? '' : `Secciones: ${String(report.sections)}`,
    report.opsRep === null ? '' : `Representante de Operaciones: ${report.opsRep}`,
    report.epcRep === null ? '' : `Representante EPC: ${report.epcRep}`,
    row.closed ? 'Cerrada' : '',
  ].filter((s) => s !== '');
  const current = row.current === null ? undefined : report.steps.find((s) => s.n === row.current?.n);
  const figures: [string, string, string][] = [
    ['Avance del Checklist', pctText(row.pct), `${String(row.done)} de ${String(row.active)} puntos`],
    [
      'Compuertas',
      `${String(row.gatesReady)}/${String(row.gates)}`,
      row.current === null ? 'las 12 listas' : `paso actual ${String(row.current.n)}`,
    ],
    ['Cuestionario', `${String(report.answered)}/${String(report.answerable)}`, 'preguntas respondidas'],
    ['Requerimientos', pctText(report.requirements.confirmedPct), 'confirmados'],
    ['Puntos atrasados', String(row.late.length), `${String(row.undated)} pendientes sin fecha`],
    [
      'COD',
      row.cod === null ? '—' : longDate(row.cod),
      row.codDays === null ? 'sin fecha' : codText(row.codDays),
    ],
  ];
  return (
    <section className="plt-print plt-sheet" aria-label={`Detalle de ${row.name}`}>
      <h2>{row.name}</h2>
      <p className="plt-id">{identification.join(' · ')}</p>
      <p className="plt-state">
        <StatusPill status={row.status} /> {row.reasons.join('; ')}
      </p>
      <ul className="kpis plt-k6">
        {figures.map(([label, value, note]) => (
          <li className="kpi" key={label}>
            <p className="kl">{label}</p>
            <div className="kv num">{value}</div>
            <p className="ks">{note}</p>
          </li>
        ))}
      </ul>
      <Block
        title="Pasos"
        head={['#', 'Paso', 'Hecho', 'Compuerta', 'Atrasados']}
        empty="Sin pasos."
        rows={report.steps.map((s) => ({
          key: String(s.n),
          cells: [
            s.n,
            s.name,
            `${String(row.cells.find((c) => c.n === s.n)?.pct ?? 0)} %`,
            s.gateReady ? '✓ Lista' : 'Pendiente',
            row.late.filter((l) => l.step === s.n).length,
          ],
        }))}
      />
      <Block
        title="Fechas clave"
        head={['Fecha clave', 'Fecha']}
        empty="Sin fechas clave."
        rows={row.keyDates.map((k) => ({ key: k.key, cells: [k.name, dateText(k.date)] }))}
      />
      <Block
        title={`Puntos atrasados (${String(row.late.length)})`}
        head={['#', 'Qué hacer', 'Responsable', 'Compromiso', 'Atraso']}
        empty="Sin puntos atrasados."
        rows={row.late.map((l) => ({
          key: l.id,
          cells: [l.id, l.text, l.owner, dateText(l.due), `${String(l.days)} d`],
        }))}
      />
      <Block
        title="Siguientes puntos del paso actual"
        head={['#', 'Qué hacer', 'Tipo', 'Responsable', 'Compromiso']}
        empty={row.current === null ? 'Las 12 compuertas están listas.' : 'Sin puntos pendientes en el paso.'}
        rows={(current?.points ?? [])
          .filter((p) => p.mark === '☐')
          .map((p) => ({
            key: p.id,
            cells: [p.id, p.text, p.gate ? 'Compuerta' : 'Acción', p.owner, dateText(p.due)],
          }))}
      />
      <Block
        title="Requerimientos por área"
        head={['Área', 'Sí', 'Por confirmar', 'No', '% confirmado']}
        empty="Sin requerimientos."
        rows={report.requirements.areas.map((a) => ({
          key: a.area,
          cells: [a.area, a.yes, a.toConfirm, a.no, pctText(a.confirmedPct)],
        }))}
      />
      <Block
        title={`Requerimientos de prioridad Alta por confirmar (${String(report.requirements.pendingHigh.length)})`}
        head={['ID', 'Área', 'Requerimiento']}
        empty="Ninguno."
        rows={report.requirements.pendingHigh.map((r, i) => ({
          key: `${r.id}-${String(i)}`,
          cells: [r.id, r.area, r.text],
        }))}
      />
      <Block
        title={`Tickets abiertos (${String(report.tickets.open)}; ${String(report.tickets.incomplete)} incompletos en total)`}
        head={['ID en Esfera', 'Razón', 'Estado', 'Dato que falta']}
        empty="Sin tickets abiertos."
        rows={report.tickets.list.map((t, i) => ({
          key: String(i),
          cells: [orDash(t.id), orDash(t.reason), t.status, t.missing.join(', ') || 'Completo'],
        }))}
      />
      <Block
        title={`Personal (${String(report.people.length)})`}
        head={['Nombre', 'Rol', 'Estado']}
        empty="Sin personas registradas."
        rows={report.people.map((p, i) => ({
          key: String(i),
          cells: [p.name, orDash(p.role), orDash(p.status)],
        }))}
      />
      <Block
        title={`Equipos (${String(report.equipment.defined)} de ${String(report.equipment.total)} definidos)`}
        head={['ID', 'Equipo', 'Ubicación', 'Cantidad', 'Estado']}
        empty="Sin equipos."
        rows={report.equipment.list.map((e, i) => ({
          key: `${e.id}-${String(i)}`,
          cells: [e.id, orDash(e.type), orDash(e.location), orDash(e.quantity), orDash(e.status)],
        }))}
      />
      <Block
        title={`Firmas (${String(report.approvals.length - row.unsigned)} de ${String(report.approvals.length)})`}
        head={['Rol', 'Nombre', 'Fecha', 'Firma']}
        empty="Sin roles de firma."
        rows={report.approvals.map((a, i) => ({
          key: String(i),
          cells: [a.role, orDash(a.name), dateText(a.date), a.signed ? '☑ Firmado' : 'Pendiente'],
        }))}
      />
    </section>
  );
}

export const PlantSheets = ({ view }: { view: PlantsView }) => (
  <>
    {view.rows.map((row) => (
      <Sheet key={row.key} row={row} />
    ))}
  </>
);
