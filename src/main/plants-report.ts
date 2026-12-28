import type { PlantRow, PlantsView } from '../modules/pmo/portfolio/plants';
import { day, kpi, PARTS_STYLE, partsCsp, reportPage, table } from './report-parts';
import { escapeHtml as e } from './report-shell';

// El reporte de Plantas (spec reportes-gerencia, CR-15, CR-18): sale de `plantsView`, igual que la pestaña. Arriba lo
// ejecutivo (es lo que va al PDF); la ficha completa de cada planta, plegada al final del HTML.

const STYLE = `${PARTS_STYLE}@media print,screen and (min-width:601px){.k{grid-column:span 3}}
.strip{display:grid;grid-template-columns:minmax(110px,220px) 1fr;gap:10px;align-items:center;padding:3px 0;font-size:13px;break-inside:avoid}
.strip ol{display:grid;grid-template-columns:repeat(12,1fr);gap:3px;list-style:none;margin:0;padding:0;text-align:center;font-size:10px}
.strip li::before{content:"";display:block;height:12px;border-radius:3px;background:var(--track)}
li.st-ready::before{background:var(--good)}li.st-late::before{background:var(--crit)}li.st-partial::before{background:var(--s1)}
h3{font-size:13px;margin:10px 0 4px}
@media screen and (max-width:600px){.strip{grid-template-columns:1fr}}
@media print{details.card[open]{display:block;break-before:page}details.card[open] tr{break-inside:avoid}}
`;

export const PLANTS_REPORT_CSP = partsCsp(STYLE);

const TONE = { Rojo: 'bad', Ámbar: 'mid', Verde: 'ok' } as const;
const num = (v: number): string => String(v).replace('.', ',');
const or = (v: string | number | null): string => (v === null ? '—' : e(String(v)));
const status = (r: PlantRow): string => `<span class="${TONE[r.status]}">${r.status}</span>`;

const SIGN = { ready: '✓', late: '⚠', partial: '', none: '' } as const;
const codText = (days: number): string =>
  days < 0 ? `vencido hace ${String(-days)} d` : days === 0 ? 'es hoy' : `en ${String(days)} d`;

const latePoints = (late: PlantsView['late'], withPlant: boolean): string =>
  late.length === 0
    ? '<p class="muted">Sin puntos atrasados.</p>'
    : table(
        [...(withPlant ? ['Planta'] : []), '#', 'Qué hacer', 'Responsable', 'Compromiso', 'Atraso'],
        late.map((l) => [
          ...(withPlant ? [e(l.name)] : []),
          e(l.id),
          e(l.text),
          e(l.owner),
          day(l.due),
          `${String(l.days)} d`,
        ]),
      );

const alerts = (r: PlantRow): string =>
  [
    r.report.requirements.pendingHigh.length > 0
      ? `${String(r.report.requirements.pendingHigh.length)} req. Alta por confirmar`
      : '',
    r.report.tickets.open > 0 ? `${String(r.report.tickets.open)} tickets abiertos` : '',
    r.report.tickets.incomplete > 0 ? `${String(r.report.tickets.incomplete)} tickets incompletos` : '',
    r.undated > 0 ? `${String(r.undated)} puntos sin fecha` : '',
    r.missingDates > 0 ? `${String(r.missingDates)} fechas clave sin recibir` : '',
    r.unsigned > 0 ? `${String(r.unsigned)} firmas pendientes` : '',
  ]
    .filter((x) => x !== '')
    .join(' · ') || '—';

const strip = (r: PlantRow): string =>
  `<div class="strip"><span>${e(r.name)}</span><ol>${r.cells
    .map(
      (c) =>
        `<li class="st-${c.kind}" title="${e(r.report.steps.find((s) => s.n === c.n)?.name ?? '')}: ${String(c.pct)} %">${String(c.n)}${SIGN[c.kind]}<br>${String(c.pct)} %</li>`,
    )
    .join('')}</ol></div>`;

const block = (title: string, head: string[], rows: string[][], none: string): string =>
  `<h3>${title}</h3>${rows.length === 0 ? `<p class="muted">${none}</p>` : table(head, rows)}`;

/** La ficha de una planta: lo mismo que traía la hoja impresa de la pestaña. */
function sheet(r: PlantRow, open: boolean): string {
  const p = r.report;
  const current = r.current === null ? undefined : p.steps.find((s) => s.n === r.current?.n);
  const identity = [
    p.code ?? r.key,
    p.types.join(' + '),
    p.capacityMw === null ? 'sin dato de MW' : `${num(p.capacityMw)} MW`,
    `Gerente: ${r.manager ?? 'Sin gerente'}`,
    p.modality === null ? '' : `Modalidad: ${p.modality}`,
    p.sections === null ? '' : `Secciones: ${String(p.sections)}`,
    p.opsRep === null ? '' : `Representante de Operaciones: ${p.opsRep}`,
    p.epcRep === null ? '' : `Representante EPC: ${p.epcRep}`,
    r.closed ? 'Cerrada' : '',
  ].filter((s) => s !== '');
  return `<details class="card c12"${open ? ' open' : ''}><summary>Ficha de ${e(r.name)}</summary>
<p class="muted">${e(identity.join(' · '))}</p>
<p>${status(r)}${r.reasons.length === 0 ? '' : ` · ${e(r.reasons.join('; '))}`}</p>
<p>Avance ${num(r.pct)} % (${String(r.done)} de ${String(r.active)} puntos del Checklist) · compuertas ${String(r.gatesReady)}/${String(r.gates)} · ${r.current === null ? 'las 12 listas' : `paso actual ${String(r.current.n)}`} · ${String(r.undated)} pendientes sin fecha · ${r.cod === null ? 'COD sin fecha' : `COD ${day(r.cod)}, ${codText(r.codDays ?? 0)}`}</p>
${block(
  'Fechas clave',
  ['Fecha clave', 'Fecha'],
  r.keyDates.map((k) => [e(k.name), day(k.date)]),
  'Sin fechas clave.',
)}
<h3>Puntos atrasados (${String(r.late.length)})</h3>${latePoints(
    r.late.map((l) => ({ ...l, key: r.key, name: r.name })),
    false,
  )}
<p class="muted">Cuestionario ${String(p.answered)}/${String(p.answerable)} · requerimientos confirmados ${num(p.requirements.confirmedPct)} %</p>
${block(
  'Pasos',
  ['#', 'Paso', 'Hecho', 'Compuerta', 'Atrasados'],
  p.steps.map((s) => [
    String(s.n),
    e(s.name),
    `${String(r.cells.find((c) => c.n === s.n)?.pct ?? 0)} %`,
    s.gateReady ? '✓ Lista' : 'Pendiente',
    String(r.late.filter((l) => l.step === s.n).length),
  ]),
  'Sin pasos.',
)}
${block(
  'Siguientes puntos del paso actual',
  ['#', 'Qué hacer', 'Tipo', 'Responsable', 'Compromiso'],
  (current?.points ?? [])
    .filter((x) => x.mark === '☐')
    .map((x) => [e(x.id), e(x.text), x.gate ? 'Compuerta' : 'Acción', e(x.owner), day(x.due)]),
  r.current === null ? 'Las 12 compuertas están listas.' : 'Sin puntos pendientes en el paso.',
)}
${block(
  'Requerimientos por área',
  ['Área', 'Sí', 'Por confirmar', 'No', '% confirmado'],
  p.requirements.areas.map((a) => [
    e(a.area),
    String(a.yes),
    String(a.toConfirm),
    String(a.no),
    `${num(a.confirmedPct)} %`,
  ]),
  'Sin requerimientos.',
)}
${block(
  `Requerimientos de prioridad Alta por confirmar (${String(p.requirements.pendingHigh.length)})`,
  ['ID', 'Área', 'Requerimiento'],
  p.requirements.pendingHigh.map((x) => [e(x.id), e(x.area), e(x.text)]),
  'Ninguno.',
)}
${block(
  `Tickets abiertos (${String(p.tickets.open)}; ${String(p.tickets.incomplete)} incompletos en total)`,
  ['ID en Esfera', 'Razón', 'Estado', 'Dato que falta'],
  p.tickets.list.map((t) => [or(t.id), or(t.reason), e(t.status), e(t.missing.join(', ') || 'Completo')]),
  'Sin tickets abiertos.',
)}
${block(
  `Personal (${String(p.people.length)})`,
  ['Nombre', 'Rol', 'Estado'],
  p.people.map((x) => [e(x.name), or(x.role), or(x.status)]),
  'Sin personas registradas.',
)}
${block(
  `Equipos (${String(p.equipment.defined)} de ${String(p.equipment.total)} definidos)`,
  ['ID', 'Equipo', 'Ubicación', 'Cantidad', 'Estado'],
  p.equipment.list.map((x) => [e(x.id), or(x.type), or(x.location), or(x.quantity), or(x.status)]),
  'Sin equipos.',
)}
${block(
  `Firmas (${String(p.approvals.length - r.unsigned)} de ${String(p.approvals.length)})`,
  ['Rol', 'Nombre', 'Fecha', 'Firma'],
  p.approvals.map((a) => [e(a.role), or(a.name), day(a.date), a.signed ? '☑ Firmado' : 'Pendiente']),
  'Sin roles de firma.',
)}
</details>`;
}

export function buildPlantsReport(
  v: PlantsView,
  input: {
    cutoff: string;
    generatedLabel: string;
    filtersText: string;
    /** En PDF las fichas van abiertas, una por página al final (spec plantas-reporte). */
    openSheets?: boolean;
  },
): string {
  const t = v.totals;
  const unreadable =
    v.unreadable.length === 0
      ? ''
      : `<section class="card c12"><h2>Plantas que no se pudieron leer</h2>${table(
          ['Planta', 'Gerente', 'Motivo'],
          v.unreadable.map((p) => [e(p.name), e(p.manager ?? 'Sin gerente'), e(p.issue)]),
        )}</section>`;
  const empty = !v.any
    ? 'No hay plantas publicadas en la carpeta del equipo.'
    : v.unreadable.length > 0
      ? ''
      : 'Ninguna planta cumple los filtros.';
  const content =
    v.rows.length === 0
      ? empty === ''
        ? ''
        : `<section class="card c12"><p class="muted">${empty}</p></section>`
      : `${kpi('Plantas', String(t.plants), `${num(t.mw)} MW${t.withoutMw > 0 ? ` · ${String(t.withoutMw)} sin dato` : ''}`, '', '')}
${kpi('En rojo', String(t.red), `${String(t.amber)} en ámbar · ${String(t.green)} en verde`, t.red > 0 ? 'bad' : '')}
${kpi('Avance promedio', t.avgPct === null ? '—' : `${num(t.avgPct)} %`, `${String(t.gatesReady)} de ${String(t.gates)} compuertas`)}
${kpi('Puntos atrasados', String(t.late), `${String(t.undated)} pendientes sin fecha`, t.late > 0 ? 'bad' : '')}
<section class="card c12"><h2>Lectura del portafolio</h2><ul>${v.reading.map((line) => `<li>${e(line)}</li>`).join('')}</ul></section>
<section class="card c12 flow"><h2>Los 12 pasos por planta</h2>${v.rows.map(strip).join('')}<p class="muted">✓ verde: compuerta lista; ⚠ rojo: con atrasos; azul: empezado. Bajo cada paso, su % hecho.</p></section>
<section class="card c12 flow"><h2>Estatus por planta</h2>${table(
          ['Estatus', 'Planta', 'Gerente', 'Paso actual', 'Avance', 'Motivo'],
          v.rows.map((r) => [
            status(r),
            e(r.name),
            e(r.manager ?? 'Sin gerente'),
            r.current === null ? 'Las 12 listas' : e(`${String(r.current.n)} · ${r.current.name}`),
            `${num(r.pct)} %`,
            e(r.reasons.join('; ') || '—'),
          ]),
        )}</section>
<section class="card c12 flow"><h2>Fechas clave</h2>${table(
          ['Planta', ...(v.rows[0]?.keyDates.map((k) => e(k.name)) ?? [])],
          v.rows.map((r) => [
            e(r.name),
            ...r.keyDates.map((k) => (k.soon ? `<span class="mid">${day(k.date)}</span>` : day(k.date))),
          ]),
        )}</section>
<section class="card c12 flow"><h2>Puntos atrasados (${String(v.late.length)})</h2>${latePoints(v.late, true)}</section>
<section class="card c12 flow"><h2>Próximas fechas clave (30 días)</h2>${
          v.milestones.length === 0
            ? '<p class="muted">Ninguna en los próximos 30 días.</p>'
            : table(
                ['Planta', 'Fecha clave', 'Fecha', 'Faltan'],
                v.milestones.map((m) => [e(m.name), e(m.label), day(m.date), `${String(m.days)} d`]),
              )
        }</section>
<section class="card c12 flow"><h2>Otras alertas</h2><p>${String(t.pendingHigh)} requerimientos Alta por confirmar · ${String(t.openTickets)} tickets abiertos · ${String(t.incompleteTickets)} incompletos</p>${table(
          ['Planta', 'Alertas'],
          v.rows.map((r) => [e(r.name), e(alerts(r))]),
        )}<p class="muted"><b>Cómo se decide el estatus.</b> Rojo: 3 o más puntos atrasados, o COD a 30 días o menos con compuertas sin cerrar. Ámbar: 1 o 2 atrasados, o COD a 90 días o menos con avance menor a 70 %. Verde: lo demás.</p></section>
${v.rows.map((r) => sheet(r, input.openSheets === true)).join('\n')}`;
  const meta = input.filtersText === '' ? '' : ` · ${e(input.filtersText)}`;
  return reportPage({
    style: STYLE,
    title: 'Reporte de plantas nuevas',
    heading: 'Plantas nuevas',
    meta: `Corte ${day(input.cutoff)} · generado ${e(input.generatedLabel)}${meta}`,
    body: `${content}\n${unreadable}`,
  });
}
