import { longDate } from '../../../../renderer/ui/format';
import { Tip } from '../../../../renderer/ui/Tip';
import type { PlantCell, PlantRow, PlantsView } from '../../portfolio/plants';
import { PlantLink, StatusPill } from './PlantsTabParts';

// Las vistas de la pestaña «Plantas» bajo el estatus: mapa de los 12 pasos, fechas clave con los próximos hitos,
// atrasados y alertas, y cómo se calcula.

interface Props {
  view: PlantsView;
  openProject: (key: string) => void;
}

export const SECTIONS = [
  ['plt-estatus', 'Estatus'],
  ['plt-mapa', 'Mapa de pasos'],
  ['plt-fechas', 'Fechas clave'],
  ['plt-atrasos', 'Atrasos y alertas'],
  ['plt-criterios', 'Cómo se calcula'],
] as const;

/** Atajos a las secciones. Botones y no anclas: la app navega con el `#` de la dirección. */
export const Jump = () => (
  <nav className="chips plt-jump" aria-label="Secciones del reporte">
    {SECTIONS.map(([id, label]) => (
      <button
        key={id}
        type="button"
        className="chip"
        onClick={() => {
          document.getElementById(id)?.scrollIntoView({ block: 'start' });
        }}
      >
        {label}
      </button>
    ))}
  </nav>
);

const CELL: Record<PlantCell['kind'], { text: (pct: number) => string; title: (pct: number) => string }> = {
  late: { text: (p) => `⚠ ${String(p)}`, title: (p) => `con puntos atrasados, ${String(p)} % hecho` },
  ready: { text: () => '✓', title: () => 'compuerta lista' },
  partial: { text: (p) => String(p), title: (p) => `${String(p)} % de puntos hechos` },
  none: { text: () => '–', title: () => 'sin avance' },
};

function StepMap({ view, openProject }: Props) {
  const steps = view.rows[0]?.report.steps ?? [];
  return (
    <section className="panel sec" id="plt-mapa" aria-labelledby="plt-h-map">
      <div className="panel-h">
        <h2 id="plt-h-map">Mapa de pasos del Checklist</h2>
        <span className="meta">
          ✓ compuerta lista · número = % hecho · ⚠ en rojo = atrasado · – sin avance
        </span>
      </div>
      <div className="tablewrap">
        <table className="data plt-map" aria-label="Mapa de pasos del Checklist">
          <thead>
            <tr>
              <th scope="col">Planta</th>
              {steps.map((s) => (
                <th key={s.n} scope="col" title={s.name} aria-label={`Paso ${String(s.n)}: ${s.name}`}>
                  {s.n}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.rows.map((r) => (
              <tr key={r.key}>
                <th scope="row">
                  <PlantLink id={r.key} name={r.name} openProject={openProject} />
                </th>
                {r.cells.map((c) => (
                  <td
                    key={c.n}
                    className={`plt-c ${c.kind}`}
                    title={`Paso ${String(c.n)}: ${CELL[c.kind].title(c.pct)}`}
                  >
                    {CELL[c.kind].text(c.pct)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const DATE_LABEL: Record<string, string> = {
  construccion: 'Inicio de obra',
  internet: 'Internet',
  colaboradores: 'Colaboradores',
  equipos: 'Equipos',
  mudanza: 'Mudanza',
  pruebas: 'Pruebas',
  energizacion: 'Energización',
  cod: 'COD',
};

function KeyDates({ view, openProject }: Props) {
  const keys = view.rows[0]?.keyDates ?? [];
  return (
    <section className="panel sec" id="plt-fechas" aria-labelledby="plt-h-dates">
      <div className="panel-h">
        <h2 id="plt-h-dates">Fechas clave de construcción</h2>
        <Tip label="Qué se resalta" text="Las fechas dentro de los 30 días siguientes a la fecha de corte." />
      </div>
      <div className="tablewrap">
        <table className="data" aria-label="Fechas clave de construcción">
          <thead>
            <tr>
              <th scope="col">Planta</th>
              {keys.map((k) => (
                <th key={k.key} scope="col" title={k.name}>
                  {DATE_LABEL[k.key] ?? k.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.rows.map((r) => (
              <tr key={r.key}>
                <th scope="row">
                  <PlantLink id={r.key} name={r.name} openProject={openProject} />
                </th>
                {r.keyDates.map((k) => (
                  <td key={k.key} className="nowrap">
                    {k.date === null ? (
                      <span className="plt-muted">sin fecha</span>
                    ) : k.soon ? (
                      <b className="plt-warn">{longDate(k.date)}</b>
                    ) : (
                      longDate(k.date)
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Milestones({ view }: Pick<Props, 'view'>) {
  return (
    <section className="panel sec" aria-labelledby="plt-h-next">
      <div className="panel-h">
        <h2 id="plt-h-next">Próximos hitos (30 días)</h2>
      </div>
      {view.milestones.length === 0 ? (
        <p className="mini-empty">Ninguna fecha clave en los 30 días siguientes al corte.</p>
      ) : (
        <div className="tablewrap">
          <table className="data" aria-label="Próximos hitos (30 días)">
            <thead>
              <tr>
                <th scope="col">Fecha</th>
                <th scope="col">En</th>
                <th scope="col">Planta</th>
                <th scope="col">Hito</th>
              </tr>
            </thead>
            <tbody>
              {view.milestones.map((m) => (
                <tr key={`${m.key}-${m.label}`}>
                  <td className="nowrap">{longDate(m.date)}</td>
                  <td className="nowrap">{m.days} d</td>
                  <td>{m.name}</td>
                  <td>{m.label}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function Late({ view }: Pick<Props, 'view'>) {
  return (
    <section className="panel sec" id="plt-atrasos" aria-labelledby="plt-h-late">
      <div className="panel-h">
        <h2 id="plt-h-late">Puntos atrasados ({view.late.length})</h2>
        <Tip
          label="Qué es un punto atrasado"
          text="Un punto del Checklist en ☐ con fecha compromiso anterior a la fecha de corte. ☑ y N/A nunca cuentan."
        />
      </div>
      {view.late.length === 0 ? (
        <p className="mini-empty">Sin puntos atrasados.</p>
      ) : (
        <div className="tablewrap">
          <table className="data" aria-label="Puntos atrasados">
            <thead>
              <tr>
                <th scope="col">Planta</th>
                <th scope="col">#</th>
                <th scope="col">Qué hacer</th>
                <th scope="col">Responsable</th>
                <th scope="col">Compromiso</th>
                <th scope="col" className="r">
                  Atraso
                </th>
              </tr>
            </thead>
            <tbody>
              {view.late.map((l) => (
                <tr key={`${l.key}-${l.id}`}>
                  <td>{l.name}</td>
                  <td>{l.id}</td>
                  <td>{l.text}</td>
                  <td>{l.owner}</td>
                  <td className="nowrap">{l.due === null ? '' : longDate(l.due)}</td>
                  <td className="r nowrap">
                    <span className="late">{l.days} d</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

const ALERT_COLUMNS: [string, (r: PlantRow) => number][] = [
  ['Req. Alta', (r) => r.report.requirements.pendingHigh.length],
  ['Tickets abiertos', (r) => r.report.tickets.open],
  ['Incompletos', (r) => r.report.tickets.incomplete],
  ['Fechas sin recibir', (r) => r.missingDates],
  ['Firmas pendientes', (r) => r.unsigned],
  ['Sin fecha compromiso', (r) => r.undated],
];

function Alerts({ view }: Pick<Props, 'view'>) {
  return (
    <section className="panel sec" aria-labelledby="plt-h-alerts">
      <div className="panel-h">
        <h2 id="plt-h-alerts">Alertas por planta</h2>
      </div>
      <div className="tablewrap">
        <table className="data" aria-label="Alertas por planta">
          <thead>
            <tr>
              <th scope="col">Planta</th>
              {ALERT_COLUMNS.map(([label]) => (
                <th key={label} scope="col" className="r">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.rows.map((r) => (
              <tr key={r.key}>
                <td>{r.name}</td>
                {ALERT_COLUMNS.map(([label, value]) => (
                  <td key={label} className="r">
                    {value(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const RULES = [
  ['Rojo', '3 o más puntos atrasados, o COD a 30 días o menos (o vencido) con compuertas sin cerrar.'],
  ['Ámbar', '1 o 2 puntos atrasados, o COD a 90 días o menos con avance menor a 70 %.'],
  [
    'Verde',
    'Lo demás. Si hay puntos sin fecha compromiso, se avisa al lado: no pueden contar como atrasados.',
  ],
] as const;

export function Criteria() {
  return (
    <section className="panel sec" id="plt-criterios" aria-labelledby="plt-h-rules">
      <div className="panel-h">
        <h2 id="plt-h-rules">Cómo se calcula</h2>
      </div>
      <div className="tablewrap">
        <table className="data" aria-label="Cómo se calcula">
          <thead>
            <tr>
              <th scope="col">Estatus</th>
              <th scope="col">Regla</th>
            </tr>
          </thead>
          <tbody>
            {RULES.map(([status, rule]) => (
              <tr key={status}>
                <td>
                  <StatusPill status={status} />
                </td>
                <td>{rule}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note">
        Atrasado: punto del Checklist en ☐ con fecha compromiso anterior al corte. El avance de una planta es
        hechos entre aplicables; el promedio es la media simple de las plantas.
      </p>
    </section>
  );
}

export function PlantViews({ view, openProject }: Props) {
  return (
    <>
      <Jump />
      <StepMap view={view} openProject={openProject} />
      <KeyDates view={view} openProject={openProject} />
      <Milestones view={view} />
      <Late view={view} />
      <Alerts view={view} />
      <Criteria />
    </>
  );
}
