import { describe, expect, it } from 'vitest';
import type { DeliveryList } from '../../../shared/delivery-list';
import type { Point, TransferData } from './types';
import { removePoint } from './edit';
import { applyList, capturedPoints, createdMessage, isGenericList, isUntouchedGeneric } from './delivery';
import { addGroup } from './edit';
import { seedTransfer } from './seed';
import { newTransfer } from './template';
import { TEXTS } from './texts';
import { transferIssues } from './validate';

// T702 · aplicar una lista de entrega y decir cuánto trae (LE-01, LE-03, LE-07). Lista inventada.

const LIST: DeliveryList = {
  groups: [
    { groupId: 'G-01', name: 'Grupo uno' },
    { groupId: 'G-07', name: 'Cierre' },
  ],
  points: [
    {
      pointId: 'T-01',
      groupId: 'G-01',
      text: 'Primer punto',
      critical: true,
      owner: 'Alguien',
      suggestedFolder: '01 Carpeta',
      isFinalActPoint: false,
    },
    {
      pointId: 'T-02',
      groupId: 'G-07',
      text: 'Acta final',
      critical: false,
      owner: null,
      suggestedFolder: null,
      isFinalActPoint: true,
    },
  ],
};

describe('T702: applyList', () => {
  it('reemplaza grupos y puntos (pendientes y en blanco), ajusta contadores y conserva lo demás', () => {
    const before = newTransfer();
    const t = applyList(before, LIST);
    expect(t.groups).toEqual(LIST.groups);
    expect(t.points).toEqual(
      LIST.points.map((p) => ({
        ...p,
        phaseId: null,
        status: 'pendiente',
        date: null,
        evidence: null,
        notes: null,
      })),
    );
    expect(t.counters).toEqual({ ...before.counters, point: 3, group: 8 });
    expect({ ...t, groups: [], points: [], counters: null }).toEqual({
      ...before,
      groups: [],
      points: [],
      counters: null,
    });
    expect(transferIssues(t)).toEqual([]);
  });

  it('LE-01: la semilla con lista la aplica; sin lista queda la plantilla', () => {
    const empty = {
      system: null,
      goLive: null,
      techLead: null,
      opsTechOwner: null,
      modality: null,
      sections: null,
    };
    expect(seedTransfer(newTransfer(), { ...empty, list: LIST }).points).toHaveLength(2);
    expect(seedTransfer(newTransfer(), empty)).toEqual(newTransfer());
  });
});

describe('T702: createdMessage (LE-07)', () => {
  it('con la plantilla dice lo mismo que el texto aprobado', () => {
    expect(createdMessage(newTransfer())).toBe(TEXTS.t006);
  });

  it('cuenta la lista real y las fases', () => {
    const t = applyList(newTransfer(), LIST);
    expect(createdMessage(t)).toContain('2 puntos en 2 grupos (1 críticos), 10 contratos, 6 firmas');
    const phase = t.phases[0];
    if (phase === undefined) throw new Error('sin fase');
    expect(createdMessage({ ...t, phases: [phase, { ...phase, phaseId: 'F-02' }] })).toContain('y 2 fases.');
  });
});

/** La plantilla genérica con el punto T-05 cambiado. */
const touched = (patch: Partial<Point>): TransferData => {
  const t = newTransfer();
  return { ...t, points: t.points.map((p) => (p.pointId === 'T-05' ? { ...p, ...patch } : p)) };
};

describe('T703: lista genérica y puntos tocados (LE-04, LE-05)', () => {
  it('la plantilla genérica está sin tocar y nada cuenta como capturado', () => {
    expect(isUntouchedGeneric(newTransfer())).toBe(true);
    expect(isGenericList(newTransfer(), LIST)).toBe(true);
    expect(capturedPoints(newTransfer())).toBe(0);
  });

  it('el orden de las propiedades y lo que no son puntos no cuentan', () => {
    const t = newTransfer();
    const points = t.points.map((p) => Object.fromEntries(Object.entries(p).reverse()) as unknown as Point);
    const other = { ...t, points, delivery: { ...t.delivery, system: 'Planta' } };
    expect(isUntouchedGeneric(other)).toBe(true);
  });

  it.each<[string, Partial<Point>]>([
    ['estado cumplido', { status: 'cumplido' }],
    ['no aplica', { status: 'na' }],
    ['fecha', { date: '2027-01-01' }],
    ['evidencia', { evidence: 'acta.pdf' }],
    ['notas', { notes: 'pendiente de firma' }],
    ['fase', { phaseId: 'F-01' }],
    ['texto', { text: 'Otro texto' }],
    ['responsable', { owner: 'Otra persona' }],
    ['carpeta', { suggestedFolder: 'otra' }],
    ['crítico', { critical: false }],
    ['grupo', { groupId: 'G-02' }],
  ])('%s: ya está tocada y ese punto se perdería', (_name, patch) => {
    const t = touched(patch);
    expect(isUntouchedGeneric(t)).toBe(false);
    expect(isGenericList(t, LIST)).toBe(true);
    expect(capturedPoints(t)).toBe(1);
  });

  it('un punto agregado, uno quitado o un grupo renombrado también la tocan', () => {
    const t = newTransfer();
    const [first] = t.points;
    if (first === undefined) throw new Error('sin puntos');
    const added = { ...t, points: [...t.points, { ...first, pointId: 'T-45' }] };
    const removed = { ...t, points: t.points.slice(1) };
    const renamed = { ...t, groups: t.groups.map((g, i) => (i === 0 ? { ...g, name: 'Mío' } : g)) };
    expect([added, removed, renamed].map(isUntouchedGeneric)).toEqual([false, false, false]);
    expect([added, removed, renamed].map(capturedPoints)).toEqual([1, 0, 0]);
  });

  it('un grupo añadido también la toca', () => {
    const t = addGroup(newTransfer(), 'Mi grupo');
    expect(isUntouchedGeneric(t)).toBe(false);
    expect(capturedPoints(t)).toBe(0);
  });

  it('con la lista propia ya puesta (aun con cambios) no es genérica', () => {
    const t = applyList(newTransfer(), LIST);
    expect(isGenericList(t, LIST)).toBe(false);
    expect(isGenericList({ ...t, points: [] }, LIST)).toBe(false);
  });
});

describe('CR-12 · tras renumerar, la plantilla se sigue reconociendo', () => {
  it('quitar un punto no convierte los demás en capturados ni deja de ser la genérica', () => {
    const t = removePoint(newTransfer(), 'T-04');
    expect(capturedPoints(t)).toBe(0);
    expect(isGenericList(t, LIST)).toBe(true);
    expect(capturedPoints(applyList(t, LIST))).toBeGreaterThan(0);
  });
});
