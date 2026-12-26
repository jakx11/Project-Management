import { describe, expect, it } from 'vitest';
import { CATALOG } from './catalog';
import { initialDocument } from './initial';
import { plantReport } from './report';
import { DATE_KEYS, type PlantData, type Ticket } from './types';

// Campo a campo, lo que el reporte toma del documento de la planta (CR-04, CR-07, CR-08, CR-11). Datos inventados.

function defined<T>(value: T | null | undefined): T {
  if (value == null) throw new Error('Falta un dato de la prueba.');
  return value;
}

const ticket = (patch: Partial<Ticket>): Ticket => ({
  esferaId: null,
  date: null,
  requester: null,
  reason: null,
  ipFrom: null,
  ipTo: null,
  network: null,
  ports: null,
  info: null,
  status: null,
  attendedOn: null,
  assignee: null,
  vendor: null,
  ...patch,
});

const entry = (doc: PlantData, id: string) => defined(doc.checklist[id]);
const gates = (n: number) =>
  defined(CATALOG.steps.find((s) => s.n === n)).items.filter((i) => i.tipo === 'Compuerta');

describe('plantReport: detalle del mapeo', () => {
  it('la compuerta está lista solo en el paso con todas sus compuertas hechas', () => {
    const doc = initialDocument();
    for (const item of gates(1)) doc.checklist[item.id] = { ...entry(doc, item.id), mark: '☑' };
    const steps = plantReport(doc).steps;
    expect(steps.map((s) => s.gateReady).slice(0, 2)).toEqual([true, false]);
  });

  it('cada punto dice si es compuerta y quién responde: la persona, el rol escrito o el sugerido', () => {
    const doc = initialDocument();
    const gate = defined(gates(1)[0]);
    doc.checklist[gate.id] = { ...entry(doc, gate.id), name: null, role: 'Rol escrito a mano' };
    const points = plantReport(doc).steps.flatMap((s) => s.points);
    expect(points.find((p) => p.id === gate.id)).toMatchObject({ gate: true, owner: 'Rol escrito a mano' });
    expect(points.filter((p) => p.gate)).toHaveLength(
      CATALOG.steps.flatMap((s) => s.items).filter((i) => i.tipo === 'Compuerta').length,
    );
  });

  it('CR-08: trae las ocho fechas clave, cada una con la suya', () => {
    const doc = initialDocument();
    DATE_KEYS.forEach((key, i) => {
      doc.dates[key] = { ...doc.dates[key], date: `2027-03-0${String(i + 1)}` };
    });
    expect(plantReport(doc).keyDates.map((k) => [k.key, k.date])).toEqual(
      DATE_KEYS.map((key, i) => [key, `2027-03-0${String(i + 1)}`]),
    );
  });

  it('identificación, equipos, firmas, tickets y áreas salen tal como están', () => {
    const doc = initialDocument();
    doc.info = { ...doc.info, modality: 'Modalidad de ejemplo', opsRep: 'Ops Uno', epcRep: 'Epc Dos' };
    const first = defined(doc.equipment[0]);
    doc.equipment = [
      { ...first, id: 'EQ-1', quantity: 3 },
      { ...first, id: null },
    ];
    doc.approvals = [{ ...defined(doc.approvals[0]), name: 'Persona Uno', signed: '☐', date: null }];
    doc.tickets = [ticket({ esferaId: 'E-9', status: 'En revisión' })];
    const requirement = defined(doc.requirements[0]);
    doc.areas = ['Área A'];
    doc.requirements = [
      { ...requirement, id: 'R1', area: 'Área fuera de la lista', status: 'Sí' },
      { ...requirement, id: 'R2', area: null, status: 'Sí' },
    ];
    const report = plantReport(doc);
    expect(report).toMatchObject({ modality: 'Modalidad de ejemplo', opsRep: 'Ops Uno', epcRep: 'Epc Dos' });
    expect(report.equipment.list.map((e) => [e.id, e.quantity])).toEqual([['EQ-1', 3]]);
    expect(report.approvals.map((a) => [a.name, a.signed])).toEqual([['Persona Uno', false]]);
    expect(report.tickets.list.map((t) => [t.id, t.status])).toEqual([['E-9', 'En revisión']]);
    expect(report.requirements.areas.map((a) => a.area)).toEqual(['Área fuera de la lista', 'Sin área']);
  });

  it('la ubicación del proyecto cuenta como respuesta del cuestionario', () => {
    const doc = initialDocument();
    expect(plantReport(doc, { location: 'Lugar de ejemplo' }).answered).toBe(plantReport(doc).answered + 1);
  });
});
