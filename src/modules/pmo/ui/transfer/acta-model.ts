import type { GeneralData } from '../../model';
import { classifyEnd } from '../../transfer/summary';
import { DECLARATIONS, TEXTS } from '../../transfer/texts';
import type {
  Contract,
  IsoDay,
  Point,
  PunchItem,
  Signature,
  TransferData,
  TransferSummary,
  Verdict,
} from '../../transfer/types';

// T435 · modelo puro de las dos actas (spec «Imprimir las actas»; CT-23). Todo lo que las hojas muestran sale de
// aquí; las cifras y los veredictos vienen de `summary` (la única regla `summarize`), nunca se recalculan.

export interface ActaInput {
  id: string;
  general: GeneralData;
  transfer: TransferData;
  summary: TransferSummary;
  today: IsoDay;
}

export interface Row {
  label: string;
  value: string;
}
export interface ActaSection {
  key: string;
  title: string;
}
export interface Checkbox {
  label: string;
  checked: boolean;
}
export interface SignatureLine {
  role: string;
}
export interface PunchRow {
  id: string;
  description: string;
  severity: string;
  status: string;
  phase: string;
  owner: string;
  commitDate: string;
}
export interface PointRow {
  id: string;
  text: string;
  critical: boolean;
  status: string;
  date: string;
}
export interface GroupRow {
  name: string;
  /** «cumplidos de activos». */
  progress: string;
  pct: number;
  points: PointRow[];
}
export interface ContractRow {
  id: string;
  type: string;
  item: string;
  vendor: string;
  end: string;
  state: string;
}

const DASH = '—';
const fmtDate = (d: IsoDay | null): string =>
  d === null ? DASH : `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const text = (v: string | null): string => (v === null || v === '' ? DASH : v);
const money = (n: number | null): string =>
  n === null ? DASH : n.toLocaleString('en-US', { maximumFractionDigits: 2 });
const pctText = (n: number | null): string => (n === null ? DASH : `${String(n)} %`);

const statusGlyph = (p: Point): string => (p.status === 'cumplido' ? '☑' : p.status === 'na' ? 'N/A' : '☐');

function deliveryRows(input: ActaInput): Row[] {
  const { general: g, transfer: t } = input;
  const d = t.delivery;
  return [
    { label: 'Proyecto', value: `${input.id} · ${g.name}` },
    { label: 'Sistema, servicio o activo entregado', value: text(d.system) },
    { label: 'Tipo de proyecto', value: text(g.projectType) },
    { label: 'Ubicación o ámbito (sitio, área o unidad)', value: text(g.location) },
    { label: 'Modalidad de entrega', value: input.summary.modalityLabel },
    { label: 'Fecha de entrada en operación (Go-Live)', value: fmtDate(d.goLive) },
    { label: 'Gerente de proyecto', value: text(g.projectManager) },
    { label: 'Líder técnico (TI/OT)', value: text(d.deliveredBy.techLead) },
    { label: 'Líder de Ciberseguridad', value: text(d.deliveredBy.cyberLead) },
    { label: 'Dueño del servicio (Operaciones)', value: text(d.receivedBy.serviceOwner) },
    { label: 'Responsable de soporte y mantenimiento', value: text(d.receivedBy.supportOwner) },
    { label: 'Responsable técnico de operación (TI/OT)', value: text(d.receivedBy.opsTechOwner) },
    { label: 'Sponsor Ejecutivo', value: text(g.sponsor) },
    { label: 'Versión y fecha del documento', value: text(d.documentVersion) },
  ];
}

const phaseName = (t: TransferData, id: string | null): string =>
  id === null ? DASH : (t.phases.find((f) => f.phaseId === id)?.name ?? DASH);

const openPunch = (t: TransferData): PunchItem[] => t.punchList.filter((i) => i.status !== 'Cerrado');

function punchRows(t: TransferData): PunchRow[] {
  return openPunch(t).map((i) => ({
    id: i.itemId,
    description: i.description,
    severity: i.severity,
    status: i.status,
    phase: phaseName(t, i.phaseId),
    owner: text(i.owner),
    commitDate: fmtDate(i.commitDate),
  }));
}

const pointRow = (p: Point): PointRow => ({
  id: p.pointId,
  text: p.text,
  critical: p.critical,
  status: statusGlyph(p),
  date: fmtDate(p.date),
});

const blankSignatures = (signatures: readonly Signature[]): SignatureLine[] =>
  signatures.map((s) => ({ role: s.role }));

const verdictOf = (v: Verdict): Verdict => ({ ok: v.ok, text: v.text, reasons: [...v.reasons] });

// ------------------------------------------------------------------------------------------ Acta de Transferencia

export interface ActaTransferenciaModel {
  org: string;
  title: string;
  sections: ActaSection[];
  delivery: Row[];
  phases: {
    name: string;
    scope: string;
    transferDate: string;
    goLive: string;
    status: string;
    signed: string;
  }[];
  punch: PunchRow[];
  groups: GroupRow[];
  declaration: string;
  acceptance: Checkbox[];
  verdict: Verdict;
  signatures: SignatureLine[];
}

export function buildActaTransferencia(input: ActaInput): ActaTransferenciaModel {
  const { transfer: t, summary: s } = input;
  return {
    org: TEXTS.t140,
    title: TEXTS.t141,
    sections: [
      { key: 'entrega', title: TEXTS.t142 },
      { key: 'fases', title: TEXTS.t143 },
      { key: 'pendientes', title: TEXTS.t144 },
      { key: 'paquete', title: TEXTS.t145 },
      { key: 'declaracion', title: TEXTS.t147 },
      { key: 'firmas', title: TEXTS.t152 },
    ],
    delivery: deliveryRows(input),
    phases: t.phases.map((f) => ({
      name: f.name,
      scope: text(f.scope),
      transferDate: fmtDate(f.transferDate),
      goLive: fmtDate(f.goLiveDate),
      status: f.status,
      signed: f.transferActSigned ? '☑' : '☐',
    })),
    punch: punchRows(t),
    groups: t.groups.map((g) => {
      const bucket = s.byGroup.find((b) => b.id === g.groupId);
      return {
        name: g.name,
        progress: `${String(bucket?.done ?? 0)} de ${String(bucket?.active ?? 0)}`,
        pct: bucket?.pct ?? 0,
        points: t.points.filter((p) => p.groupId === g.groupId).map(pointRow),
      };
    }),
    declaration: DECLARATIONS.transfer,
    acceptance: [
      { label: TEXTS.t149, checked: false },
      { label: TEXTS.t150, checked: false },
    ],
    verdict: verdictOf(s.verdictTransfer),
    signatures: blankSignatures(t.signatures),
  };
}

// ------------------------------------------------------------------------------------------ Acta de Aceptación Final

export interface ActaFinalModel {
  org: string;
  title: string;
  sections: ActaSection[];
  project: Row[];
  background: { name: string; transferDate: string; actDate: string; signed: string; acceptance: string }[];
  warranty: Row[];
  verification: Row[];
  criticalUnmet: PointRow[];
  observations: PunchRow[];
  closing: PointRow[];
  indicators: Row[];
  contracts: ContractRow[];
  declaration: string;
  acceptance: Checkbox[];
  verdict: Verdict;
  signatures: SignatureLine[];
}

function contractRow(c: Contract, today: IsoDay): ContractRow {
  const kind = classifyEnd(c.end, today);
  return {
    id: c.contractId,
    type: c.type,
    item: c.item,
    vendor: text(c.vendor),
    end: fmtDate(c.end),
    state: kind === 'dueSoon' ? 'Por vencer' : 'Vigente',
  };
}

export function buildActaFinal(input: ActaInput): ActaFinalModel {
  const { transfer: t, summary: s, general: g } = input;
  const active = t.points.filter((p) => p.status !== 'na');
  return {
    org: TEXTS.t155,
    title: TEXTS.t156,
    sections: [
      { key: 'datos', title: TEXTS.t157 },
      { key: 'antecedentes', title: TEXTS.t158 },
      { key: 'garantia', title: TEXTS.t159 },
      { key: 'verificacion', title: TEXTS.t164 },
      { key: 'criticos', title: TEXTS.t165 },
      { key: 'observaciones', title: TEXTS.t167 },
      { key: 'cierre', title: TEXTS.t168 },
      { key: 'indicadores', title: TEXTS.t169 },
      { key: 'garantias', title: TEXTS.t170 },
      { key: 'declaracion', title: TEXTS.t171 },
      { key: 'firmas', title: TEXTS.t174 },
    ],
    project: [
      { label: 'Proyecto', value: `${input.id} · ${g.name}` },
      { label: 'Tipo de proyecto', value: text(g.projectType) },
      { label: 'Ubicación o ámbito (sitio, área o unidad)', value: text(g.location) },
      { label: 'Gerente de proyecto', value: text(g.projectManager) },
      { label: 'Sponsor Ejecutivo', value: text(g.sponsor) },
      { label: 'Modalidad de entrega', value: s.modalityLabel },
    ],
    background: t.phases.map((f) => ({
      name: f.name,
      transferDate: fmtDate(f.transferDate),
      actDate: fmtDate(f.transferActDate),
      signed: f.transferActSigned ? '☑' : '☐',
      acceptance: text(f.acceptance),
    })),
    warranty: [
      { label: TEXTS.t161, value: '' },
      { label: TEXTS.t162, value: '' },
      { label: TEXTS.t163, value: '' },
    ],
    verification: [
      { label: 'Puntos cumplidos', value: `${String(s.donePoints)} de ${String(s.activePoints)}` },
      {
        label: 'Actas de Transferencia firmadas',
        value: `${String(s.phasesSigned)} de ${String(s.phases)}`,
      },
      {
        label: 'Puntos críticos cumplidos',
        value: `${String(s.critical.done)} de ${String(s.critical.active)}`,
      },
      { label: 'Pendientes abiertos de severidad Alta', value: String(s.open.high) },
      { label: 'Pendientes abiertos de severidad Media', value: String(s.open.medium) },
      { label: 'Pendientes abiertos de severidad Baja', value: String(s.open.low) },
      { label: 'Firmas recogidas', value: `${String(s.signaturesDone)} de ${String(t.signatures.length)}` },
      { label: 'Lecciones aprendidas registradas', value: String(t.lessons.length) },
    ],
    criticalUnmet: active.filter((p) => p.critical && p.status !== 'cumplido').map(pointRow),
    observations: punchRows(t),
    closing: t.points.filter((p) => p.groupId === 'G-07').map(pointRow),
    indicators: [
      {
        label: 'Disponibilidad del sistema durante el periodo de estabilización (%)',
        value: pctText(t.indicators.availabilityPct),
      },
      {
        label: 'Incidentes de ciberseguridad durante el proyecto (n.º)',
        value: t.indicators.cyberIncidents === null ? DASH : String(t.indicators.cyberIncidents),
      },
      {
        label: 'Cumplimiento del cronograma (real contra planificado, %)',
        value: pctText(
          s.scheduleCompliance.source === 'cronograma'
            ? s.scheduleCompliance.pct
            : t.indicators.scheduleCompliancePct,
        ),
      },
      {
        label: 'Cumplimiento del presupuesto (real contra planificado, %)',
        value: pctText(t.indicators.budgetCompliancePct),
      },
      { label: 'Presupuesto aprobado', value: money(g.approvedBudgetUsd) },
      { label: 'Costo real', value: money(t.indicators.actualCost) },
      {
        label: 'Variación del costo',
        value:
          s.costVariationPct === null
            ? DASH
            : `${s.costVariationPct > 0 ? '+' : ''}${s.costVariationPct.toFixed(1).replace('.', ',')} %`,
      },
    ],
    contracts: t.contracts
      .filter((c) => classifyEnd(c.end, input.today) !== 'expired')
      .map((c) => contractRow(c, input.today)),
    declaration: DECLARATIONS.final,
    acceptance: [
      { label: TEXTS.t149, checked: false },
      { label: TEXTS.t173, checked: false },
    ],
    verdict: verdictOf(s.verdictFinal),
    signatures: blankSignatures(t.signatures),
  };
}
