// En pruebas, los índices del documento inicial existen siempre.
/* eslint-disable @typescript-eslint/no-non-null-assertion */
import { CATALOG } from './catalog';
import { initialDocument } from './initial';
import { energyPlantPort } from './port';
import { plantSummary } from './summary';
import type { PlantData } from './types';

const parse = (doc: unknown) => energyPlantPort.parse(doc);
const issuesOf = (doc: unknown) => {
  const result = parse(doc);
  return result.ok ? [] : result.issues;
};

describe('esquema del documento (CA-16)', () => {
  it('acepta el documento vacío y lo devuelve igual', () => {
    const doc = energyPlantPort.empty();
    const result = parse(doc);
    expect(result).toEqual({ ok: true, value: doc });
  });

  it('rechaza texto en un número con un mensaje en español y el campo marcado', () => {
    const doc = initialDocument();
    (doc.info as { capacityMw: unknown }).capacityMw = 'cincuenta';
    expect(issuesOf(doc)).toEqual([
      { field: 'plant.info.capacityMw', message: 'Capacidad (MW): escriba un número, 0 o más.' },
    ]);
  });

  it('rechaza una fecha que no existe', () => {
    const doc = initialDocument();
    doc.dates.cod.date = '2027-02-30';
    expect(issuesOf(doc)).toEqual([
      { field: 'plant.dates.cod.date', message: 'Fecha de COD: escriba una fecha válida (AAAA-MM-DD).' },
    ]);
  });

  it('las cantidades y puertos solo admiten enteros', () => {
    const doc = initialDocument();
    doc.equipment[0]!.copperPorts = 2.5;
    expect(issuesOf(doc)).toEqual([
      {
        field: 'plant.equipment[0].copperPorts',
        message: 'Equipos, fila 1 — Puertos de cobre: escriba un número entero, 0 o más.',
      },
    ]);
  });

  it('respeta los topes de filas', () => {
    const limits = {
      requirements: 200,
      equipment: 80,
      people: 30,
      tickets: 50,
      assumptions: 30,
      approvals: 10,
      changes: 15,
      areas: 20,
    } as const;
    for (const [key, max] of Object.entries(limits)) {
      const doc = initialDocument() as unknown as Record<string, unknown[]>;
      const sample: Record<string, unknown> = {
        people: {
          name: null,
          role: null,
          origin: null,
          device: null,
          sap: '☐',
          prometheus: '☐',
          autodesk: '☐',
          office365: '☐',
          otherAccess: null,
          requiredDate: null,
          status: null,
        },
        tickets: Object.fromEntries(
          [
            'esferaId',
            'date',
            'requester',
            'reason',
            'ipFrom',
            'ipTo',
            'network',
            'ports',
            'info',
            'status',
            'attendedOn',
            'assignee',
            'vendor',
          ].map((k) => [k, null]),
        ),
        assumptions: { id: null, text: null, owner: null, reviewDate: null },
        changes: { version: null, date: null, description: null, approvedBy: null },
        areas: 'Área',
      };
      const row = sample[key] ?? doc[key]?.[0];
      doc[key] = Array.from({ length: max }, () => structuredClone(row));
      expect(issuesOf(doc), key).toEqual([]);
      doc[key]?.push(structuredClone(row));
      expect(issuesOf(doc)[0]?.message, key).toContain(`deje ${String(max)} filas como máximo.`);
    }
  });

  it('rechaza textos de más de 2000 caracteres, preguntas desconocidas y puntos que faltan', () => {
    const long = initialDocument();
    long.checklist['1.1']!.notes = 'a'.repeat(2001);
    expect(issuesOf(long)[0]?.message).toContain('2000 caracteres');
    const unknown = initialDocument();
    unknown.answers.G1 = { answer: 'x', detail: null };
    expect(parse(unknown).ok).toBe(false);
    const missing = initialDocument();
    delete missing.checklist['1.1'];
    expect(parse(missing).ok).toBe(false);
  });

  it('rechaza un documento que no es el de una planta', () => {
    expect(parse(null).ok).toBe(false);
    expect(parse({ schemaVersion: 2 }).ok).toBe(false);
  });

  it('rechaza un documento demasiado grande', () => {
    const doc = initialDocument();
    const big = 'á'.repeat(2000);
    for (const item of Object.values(doc.checklist)) {
      item.notes = big;
      item.name = big;
      item.role = big;
    }
    for (const requirement of doc.requirements) requirement.text = requirement.notes = big;
    expect(issuesOf(doc)[0]?.message).toContain('demasiado grande');
  });
});

describe('resumen que consume el núcleo (PlantDigest)', () => {
  const ready = (doc: PlantData, n: number): void => {
    for (const item of CATALOG.steps[n - 1]!.items)
      if (item.tipo === 'Compuerta') doc.checklist[item.id]!.mark = '☑';
  };

  it('de una planta nueva: paso 1 pendiente, 8 fechas sin recibir y nada respondido', () => {
    const digest = energyPlantPort.digest(initialDocument());
    expect(digest).toMatchObject({
      checklistPct: 0,
      done: 0,
      pending: 141,
      gatesReady: 0,
      cod: null,
      answered: 0,
    });
    expect(digest.nextStep).toMatchObject({ n: 1, approver: 'Sponsor Ejecutivo' });
    expect(digest.nextStep?.gatePending).toBe(digest.nextStep?.gateTotal);
    expect(digest.keyDates.map((k) => k.key)).toEqual([
      'construccion',
      'internet',
      'colaboradores',
      'equipos',
      'mudanza',
      'pruebas',
      'energizacion',
      'cod',
    ]);
    expect(digest.keyDates[0]?.name).toBe('Inicio de construcción de la planta');
    expect(digest.steps).toHaveLength(12);
  });

  it('cuenta las respuestas, incluidas las que salen de «Proyecto»', () => {
    const doc = initialDocument();
    doc.info.types = ['Solar'];
    doc.info.modality = 'Definitiva (one-shot)';
    doc.answers.C1 = { answer: 'Sí', detail: null };
    doc.answers.C3 = { answer: null, detail: 'solo comentario' };
    expect(energyPlantPort.digest(doc).answered).toBe(3);
    expect(energyPlantPort.digest(doc, { location: 'Guatemala' }).answered).toBe(4);
  });

  it('una fecha clave tiene sus pasos listos solo con todas sus compuertas listas', () => {
    const doc = initialDocument();
    doc.dates.cod.date = '2027-06-30';
    ready(doc, 11);
    const cod = () => energyPlantPort.digest(doc).keyDates.find((k) => k.key === 'cod');
    expect(cod()).toMatchObject({ date: '2027-06-30', stepsReady: false });
    ready(doc, 12);
    expect(cod()?.stepsReady).toBe(true);
    expect(energyPlantPort.digest(doc).cod).toBe('2027-06-30');
  });

  it('con las 12 compuertas listas no hay siguiente paso', () => {
    const doc = initialDocument();
    for (let n = 1; n <= 12; n += 1) ready(doc, n);
    expect(energyPlantPort.digest(doc)).toMatchObject({ gatesReady: 12, nextStep: null });
  });
});

describe('resumen de la planta (CA-09)', () => {
  it('cuenta como la hoja «Resumen»', () => {
    const doc = initialDocument();
    doc.requirements[0]!.status = 'Sí';
    doc.requirements[1]!.status = 'No';
    doc.equipment[0]!.status = 'Aprobado';
    doc.approvals[0]!.signed = '☑';
    const summary = plantSummary(doc);
    expect(summary.requirements).toMatchObject({ total: 87, yes: 1, no: 1, toConfirm: 85, applicable: 86 });
    expect(summary.requirements.confirmedPct).toBe(1.2);
    expect(summary.equipment).toEqual({ defined: 1, total: 10 });
    expect(summary.approvals).toEqual({ signed: 1, total: 7 });
    expect(summary).toMatchObject({ people: 0, openTickets: 0, incompleteTickets: 0, datesReceived: 0 });
  });
});
