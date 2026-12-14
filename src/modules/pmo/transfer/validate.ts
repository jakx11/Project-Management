import { MAX_NOTES, MAX_TEXT, type IsoDay, type TransferData } from './types';

// T409 · reglas de §5 del modelo sobre el documento ya tipado. Pura: no lee reloj. La forma (zod) la valida
// el principal; aquí van las reglas que la forma no dice, con el mensaje en español de cada una.

export interface Issue {
  path: string;
  message: string;
}

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidDay(day: string): boolean {
  const m = ISO.exec(day);
  if (m === null) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(0);
  date.setUTCFullYear(y, mo - 1, d);
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

export function transferIssues(t: TransferData): Issue[] {
  const issues: Issue[] = [];
  const add = (path: string, message: string) => issues.push({ path, message });

  const day = (path: string, value: IsoDay | null) => {
    if (value !== null && !isValidDay(value))
      add(path, `La fecha ${value} no es válida. Usa el formato AAAA-MM-DD.`);
  };
  const text = (path: string, value: string | null) => {
    if (value !== null && value.length > MAX_TEXT)
      add(
        path,
        `El texto es demasiado largo (${String(value.length)} caracteres; el máximo es ${String(MAX_TEXT)}).`,
      );
  };
  const notes = (path: string, value: string | null) => {
    if (value !== null && value.length > MAX_NOTES)
      add(
        path,
        `Las notas son demasiado largas (${String(value.length)} caracteres; el máximo es ${String(MAX_NOTES)}).`,
      );
  };
  const percent = (path: string, label: string, value: number | null) => {
    if (value !== null && !(Number.isFinite(value) && value >= 0 && value <= 100))
      add(path, `${label} debe estar entre 0 y 100.`);
  };
  const unique = (path: string, ids: string[]) => {
    const seen = new Set<string>();
    ids.forEach((id, i) => {
      if (seen.has(id)) add(`${path}[${String(i)}]`, `El ID ${id} está repetido.`);
      seen.add(id);
    });
  };

  const d = t.delivery;
  text('delivery.system', d.system);
  day('delivery.goLive', d.goLive);
  text('delivery.deliveredBy.techLead', d.deliveredBy.techLead);
  text('delivery.deliveredBy.cyberLead', d.deliveredBy.cyberLead);
  text('delivery.receivedBy.serviceOwner', d.receivedBy.serviceOwner);
  text('delivery.receivedBy.supportOwner', d.receivedBy.supportOwner);
  text('delivery.receivedBy.opsTechOwner', d.receivedBy.opsTechOwner);
  text('delivery.documentVersion', d.documentVersion);

  const phaseIds = new Set(t.phases.map((f) => f.phaseId));
  const groupIds = new Set(t.groups.map((g) => g.groupId));
  unique(
    'phases',
    t.phases.map((f) => f.phaseId),
  );
  unique(
    'groups',
    t.groups.map((g) => g.groupId),
  );
  t.phases.forEach((f, i) => {
    const p = `phases[${String(i)}]`;
    text(`${p}.name`, f.name);
    text(`${p}.scope`, f.scope);
    day(`${p}.transferDate`, f.transferDate);
    day(`${p}.goLiveDate`, f.goLiveDate);
    day(`${p}.transferActDate`, f.transferActDate);
    day(`${p}.finalActDate`, f.finalActDate);
  });
  t.groups.forEach((g, i) => text(`groups[${String(i)}].name`, g.name));

  unique(
    'points',
    t.points.map((p) => p.pointId),
  );
  t.points.forEach((pt, i) => {
    const p = `points[${String(i)}]`;
    if (!groupIds.has(pt.groupId)) add(`${p}.groupId`, `El grupo ${pt.groupId} no existe.`);
    if (pt.phaseId !== null && !phaseIds.has(pt.phaseId))
      add(`${p}.phaseId`, `La fase ${pt.phaseId} no existe.`);
    text(`${p}.text`, pt.text);
    text(`${p}.owner`, pt.owner);
    day(`${p}.date`, pt.date);
    text(`${p}.evidence`, pt.evidence);
    notes(`${p}.notes`, pt.notes);
    text(`${p}.suggestedFolder`, pt.suggestedFolder);
  });

  unique(
    'punchList',
    t.punchList.map((i) => i.itemId),
  );
  t.punchList.forEach((it, i) => {
    const p = `punchList[${String(i)}]`;
    if (it.phaseId !== null && !phaseIds.has(it.phaseId))
      add(`${p}.phaseId`, `La fase ${it.phaseId} no existe.`);
    text(`${p}.description`, it.description);
    text(`${p}.owner`, it.owner);
    day(`${p}.commitDate`, it.commitDate);
    text(`${p}.impact`, it.impact);
    day(`${p}.closeDate`, it.closeDate);
    notes(`${p}.notes`, it.notes);
  });

  unique(
    'contracts',
    t.contracts.map((c) => c.contractId),
  );
  t.contracts.forEach((c, i) => {
    const p = `contracts[${String(i)}]`;
    text(`${p}.vendor`, c.vendor);
    text(`${p}.item`, c.item);
    day(`${p}.start`, c.start);
    day(`${p}.end`, c.end);
    if (c.start !== null && c.end !== null && isValidDay(c.start) && isValidDay(c.end) && c.end < c.start)
      add(`${p}.end`, `El fin (${c.end}) es anterior al inicio. Corrige una de las dos fechas.`);
    text(`${p}.sla`, c.sla);
    text(`${p}.contact247`, c.contact247);
    text(`${p}.capacity`, c.capacity);
    day(`${p}.deliveryDate`, c.deliveryDate);
    day(`${p}.monitoringDate`, c.monitoringDate);
    notes(`${p}.notes`, c.notes);
  });

  const ind = t.indicators;
  percent('indicators.availabilityPct', 'La disponibilidad', ind.availabilityPct);
  percent('indicators.scheduleCompliancePct', 'El cumplimiento del cronograma', ind.scheduleCompliancePct);
  percent('indicators.budgetCompliancePct', 'El cumplimiento del presupuesto', ind.budgetCompliancePct);
  if (ind.cyberIncidents !== null && !(Number.isInteger(ind.cyberIncidents) && ind.cyberIncidents >= 0))
    add('indicators.cyberIncidents', 'Los incidentes deben ser un número entero de 0 o más.');
  if (ind.actualCost !== null && !Number.isFinite(ind.actualCost))
    add('indicators.actualCost', 'El costo real debe ser un número.');

  if (t.signatures.length !== 6)
    add('signatures', `Debe haber exactamente 6 firmas (hay ${String(t.signatures.length)}).`);
  t.signatures.forEach((s, i) => {
    const p = `signatures[${String(i)}]`;
    text(`${p}.role`, s.role);
    text(`${p}.name`, s.name);
    day(`${p}.date`, s.date);
  });

  t.lessons.forEach((l, i) => {
    const p = `lessons[${String(i)}]`;
    text(`${p}.topic`, l.topic);
    text(`${p}.lesson`, l.lesson);
    text(`${p}.owner`, l.owner);
    day(`${p}.date`, l.date);
  });

  return issues;
}
