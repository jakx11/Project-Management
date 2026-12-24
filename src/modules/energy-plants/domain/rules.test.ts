// En pruebas, los índices del documento inicial existen siempre.
/* eslint-disable @typescript-eslint/no-non-null-assertion */
import { initialDocument } from './initial';
import { parsePlant } from './schema';
import {
  applyAutoRequirements,
  checklistPct,
  codesOf,
  gateReady,
  isUndecided,
  nextStepNumber,
  questionOff,
  ANSWERABLE_IDS,
  ticketState,
  traceabilityPct,
} from './rules';
import type { PlantData } from './types';
import { CATALOG } from './catalog';

const gateItems = (n: number): string[] =>
  CATALOG.steps[n - 1]!.items.filter((i) => i.tipo === 'Compuerta').map((i) => i.id);

const closeGate = (doc: PlantData, n: number, mark: '☑' | 'N/A' = '☑'): void => {
  for (const id of gateItems(n)) doc.checklist[id]!.mark = mark;
};

const answer = (doc: PlantData, id: string, value: string): void => {
  doc.answers[id] = { answer: value, detail: null };
};

describe('compuertas (CA-08)', () => {
  it('lista solo con todos los puntos «Compuerta» en ☑ o N/A', () => {
    const doc = initialDocument();
    expect(gateReady(doc, 1)).toBe(false);
    closeGate(doc, 1, 'N/A');
    expect(gateReady(doc, 1)).toBe(true);
    doc.checklist[gateItems(1)[0]!]!.mark = '☐';
    expect(gateReady(doc, 1)).toBe(false);
  });

  it('el siguiente paso es el primero sin compuerta lista, aunque haya posteriores listos', () => {
    const doc = initialDocument();
    expect(nextStepNumber(doc)).toBe(1);
    closeGate(doc, 2);
    expect(nextStepNumber(doc)).toBe(1);
    closeGate(doc, 1);
    expect(nextStepNumber(doc)).toBe(3);
    for (let n = 3; n <= 12; n += 1) closeGate(doc, n);
    expect(nextStepNumber(doc)).toBeNull();
  });
});

describe('avance del checklist (CA-09)', () => {
  it('es ☑/(☑+☐): los N/A no cuentan', () => {
    const doc = initialDocument();
    expect(checklistPct(doc)).toBe(0);
    const ids = Object.keys(doc.checklist);
    ids.slice(0, 41).forEach((id) => (doc.checklist[id]!.mark = 'N/A'));
    ids.slice(41, 66).forEach((id) => (doc.checklist[id]!.mark = '☑'));
    expect(checklistPct(doc)).toBe(25);
  });
});

describe('cuestionario (CA-07)', () => {
  it('45 respondibles: las 48 menos G1–G3', () => {
    expect(ANSWERABLE_IDS).toHaveLength(45);
    expect(ANSWERABLE_IDS).toContain('A1');
    expect(ANSWERABLE_IDS).not.toContain('G1');
  });

  it('una respuesta negativa apaga la pregunta y sus dependientes', () => {
    const doc = initialDocument();
    expect(questionOff(doc, 'B1')).toBe(false);
    answer(doc, 'B1', 'No');
    expect(['B1', 'B2', 'B3', 'B4'].map((id) => questionOff(doc, id))).toEqual([true, true, true, true]);
    answer(doc, 'E1', 'Ninguno');
    expect(questionOff(doc, 'E4')).toBe(true);
    answer(doc, 'D17', 'No');
    expect(questionOff(doc, 'D18')).toBe(true);
    answer(doc, 'F1', 'No');
    expect(questionOff(doc, 'F3')).toBe(true);
    expect(questionOff(doc, 'C1')).toBe(false);
  });

  it('«Por definir» y «Por confirmar» son sin decidir', () => {
    expect(isUndecided('Por definir con el EPC')).toBe(true);
    expect(isUndecided('Por confirmar')).toBe(true);
    expect(isUndecided('No')).toBe(false);
    expect(isUndecided(null)).toBe(false);
  });
});

describe('requerimientos automáticos (CA-10)', () => {
  const req = (doc: PlantData, id: string) => doc.requirements.find((r) => r.id === id)!;

  it('saca del origen los códigos y los rangos; ignora los IDs de requerimiento', () => {
    expect(codesOf('D8, D9 — Energía')).toEqual(['D8', 'D9']);
    expect(codesOf('C1 a C3')).toEqual(['C1', 'C2', 'C3']);
    expect(codesOf('DIS-01, C5')).toEqual(['C5']);
    expect(codesOf('Operaciones')).toEqual([]);
  });

  it('con todas las preguntas citadas en «No» pasa a «No» y vuelve al cambiar la respuesta', () => {
    const doc = initialDocument();
    answer(doc, 'F1', 'No');
    const first = applyAutoRequirements(doc);
    expect(first.changed).toBe(5);
    expect(req(first.doc, 'COM-05')).toMatchObject({ status: 'No', auto: true });
    expect(req(doc, 'COM-05').status).toBe('Por confirmar');

    answer(first.doc, 'F1', 'Sí');
    const back = applyAutoRequirements(first.doc);
    expect(back.changed).toBe(5);
    expect(req(back.doc, 'COM-05')).toMatchObject({ status: 'Por confirmar', auto: false });
  });

  it('si una de las preguntas citadas aplica, no cambia', () => {
    const doc = initialDocument();
    answer(doc, 'C5', 'No');
    // «A3, B2, C5»: A3 sigue aplicando.
    expect(req(applyAutoRequirements(doc).doc, 'RED-08').status).toBe('Por confirmar');
  });

  it('nunca toca lo marcado a mano', () => {
    const doc = initialDocument();
    req(doc, 'SRV-01').status = 'Sí';
    answer(doc, 'C1', 'No');
    expect(req(applyAutoRequirements(doc).doc, 'SRV-01').status).toBe('Sí');
    req(doc, 'SRV-01').status = 'No';
    answer(doc, 'C1', 'Sí');
    expect(applyAutoRequirements(doc)).toMatchObject({ changed: 0 });
  });

  it('trazabilidad: ☑ / (5 × requerimientos sin «No» − N/A)', () => {
    const doc = initialDocument();
    doc.requirements = doc.requirements.slice(0, 3);
    doc.requirements[0]!.trace = ['☑', '☑', '☑', 'N/A', '☐'];
    doc.requirements[2]!.status = 'No';
    doc.requirements[2]!.trace = ['☑', '☑', '☑', '☑', '☑'];
    expect(traceabilityPct(doc)).toBe(33.3);
    doc.requirements = [];
    expect(traceabilityPct(doc)).toBe(0);
  });
});

describe('ticket completo (CA-12)', () => {
  const empty = {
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
  };

  it('una fila vacía no tiene estado', () => {
    expect(ticketState(empty)).toBeNull();
  });

  it('dice lo que falta, en el orden de la hoja', () => {
    expect(ticketState({ ...empty, requester: 'Persona de prueba' })).toEqual({
      complete: false,
      missing: ['ID en Esfera', 'razón', 'IP origen', 'IP destino', 'red', 'puertos'],
    });
  });

  it('pide proveedor solo si el encargado es externo', () => {
    const full = {
      ...empty,
      esferaId: 'T-1',
      reason: 'Abrir puerto',
      ipFrom: '10.0.0.1',
      ipTo: '10.0.0.2',
      network: 'OT',
      ports: '443',
    };
    expect(ticketState(full)).toEqual({ complete: true, missing: [] });
    expect(ticketState({ ...full, assignee: 'Externo' })).toEqual({
      complete: false,
      missing: ['proveedor'],
    });
    expect(ticketState({ ...full, assignee: 'Externo', vendor: 'Proveedor X' })?.complete).toBe(true);
  });
});

describe('requerimiento «Por confirmar» puesto a mano (CA-10)', () => {
  it('el cuestionario no lo cambia', () => {
    const doc = initialDocument();
    const target = doc.requirements.find((r) => codesOf(r.origin).length > 0)!;
    Object.assign(target, { status: 'Por confirmar', manual: true });
    for (const code of codesOf(target.origin)) answer(doc, code, 'No');
    const result = applyAutoRequirements(doc).doc;
    expect(result.requirements.find((r) => r.id === target.id)).toMatchObject({
      status: 'Por confirmar',
      auto: false,
    });
    const stored = initialDocument();
    stored.requirements[0]!.manual = true;
    expect(parsePlant(stored).ok).toBe(true);
  });
});
