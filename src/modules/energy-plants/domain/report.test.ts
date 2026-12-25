import { describe, expect, it } from 'vitest';
import { initialDocument } from './initial';
import { energyPlantPort } from './port';
import { plantReport } from './report';
import { parsePlant } from './schema';
import type { PlantData, Ticket } from './types';

// T901: los datos neutros de la planta para el reporte (CR-07, CR-13). Datos inventados.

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

function defined<T>(value: T | null | undefined): T {
  if (value == null) throw new Error('Falta un dato de la prueba.');
  return value;
}
const entry = (doc: PlantData, id: string) => defined(doc.checklist[id]);
const requirement = (doc: PlantData) => defined(doc.requirements[0]);

function sample(): PlantData {
  const doc = initialDocument();
  doc.info = { ...doc.info, pid: 'P-900', capacityMw: 50, types: ['Solar', 'BESS'], sections: 2 };
  doc.dates.cod = { date: '2027-05-01', deliveredBy: null, receivedOn: null };
  doc.checklist['1.1'] = { ...entry(doc, '1.1'), mark: '☑', due: '2027-01-05', name: 'Persona Uno' };
  doc.checklist['1.2'] = { ...entry(doc, '1.2'), mark: 'N/A' };
  doc.requirements = [
    { ...requirement(doc), id: 'R1', area: 'Área A', priority: 'Alta', status: 'Por confirmar' },
    { ...requirement(doc), id: 'R2', area: 'Área A', status: 'Sí' },
    { ...requirement(doc), id: 'R3', area: 'Área A', status: 'No' },
    { ...requirement(doc), id: null, area: 'Área A', status: 'Sí' },
  ];
  doc.areas = ['Área A', 'Área sin requerimientos'];
  doc.tickets = [
    ticket({ esferaId: 'E-1', reason: 'Regla', status: 'Abierto' }),
    ticket({ esferaId: 'E-2', reason: 'Cerrado ya', status: 'Cerrado' }),
    ticket({}),
  ];
  doc.people = [
    {
      name: 'Persona Dos',
      role: 'Operador',
      origin: null,
      device: null,
      sap: '☐',
      prometheus: '☐',
      autodesk: '☐',
      office365: '☐',
      otherAccess: null,
      requiredDate: null,
      status: 'Pendiente',
    },
  ];
  doc.approvals[0] = { ...defined(doc.approvals[0]), name: 'Persona Tres', signed: '☑', date: '2027-01-02' };
  return doc;
}

describe('plantReport', () => {
  const report = plantReport(sample());

  it('CR-07: trae los 12 pasos con sus puntos, marca, compromiso y responsable', () => {
    expect(report.steps).toHaveLength(12);
    expect(report.steps.flatMap((s) => s.points)).toHaveLength(141);
    const [first, second, third] = defined(report.steps[0]).points;
    expect(first).toMatchObject({ id: '1.1', mark: '☑', due: '2027-01-05', owner: 'Persona Uno' });
    expect(second?.mark).toBe('N/A');
    expect(third?.owner).toBe(entry(sample(), defined(third).id).role);
    expect(first?.text.length).toBeGreaterThan(10);
    expect(defined(report.steps[0]).gateReady).toBe(false);
    expect(defined(report.steps[0]).name).toBeTruthy();
  });

  it('identificación, fechas clave, cuestionario, equipos y firmas', () => {
    expect(report).toMatchObject({ code: 'P-900', capacityMw: 50, types: ['Solar', 'BESS'], sections: 2 });
    expect(report.keyDates).toHaveLength(8);
    expect(report.keyDates.at(-1)).toMatchObject({ key: 'cod', date: '2027-05-01' });
    expect(report.answerable).toBe(45);
    expect(report.answered).toBe(1);
    expect(report.equipment.total).toBeGreaterThan(0);
    expect(report.equipment.list).toHaveLength(report.equipment.total);
    expect(report.approvals[0]).toEqual({
      role: defined(sample().approvals[0]).role,
      name: 'Persona Tres',
      date: '2027-01-02',
      signed: true,
    });
    expect(report.people).toEqual([{ name: 'Persona Dos', role: 'Operador', status: 'Pendiente' }]);
  });

  it('requerimientos, tickets abiertos e incompletos con las reglas del Resumen', () => {
    expect(report.requirements.areas).toEqual([
      { area: 'Área A', yes: 1, toConfirm: 1, no: 1, confirmedPct: 50 },
    ]);
    expect(report.requirements.confirmedPct).toBe(50);
    expect(report.requirements.pendingHigh).toEqual([
      { id: 'R1', area: 'Área A', text: requirement(sample()).text },
    ]);
    expect(report.tickets.open).toBe(1);
    expect(report.tickets.incomplete).toBe(2);
    expect(report.tickets.list).toEqual([
      {
        id: 'E-1',
        reason: 'Regla',
        status: 'Abierto',
        missing: ['IP origen', 'IP destino', 'red', 'puertos'],
      },
    ]);
  });

  it('CR-13: un documento publicado por 2.0 (sin «manual») se lee igual', () => {
    const old = JSON.parse(JSON.stringify(initialDocument())) as PlantData;
    const parsed = parsePlant(old);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(energyPlantPort.report(parsed.value).steps).toHaveLength(12);
  });
});
