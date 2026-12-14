import { describe, expect, it } from 'vitest';
import { nextStep } from './next-step';
import { scadaView } from './test-fixtures';

const base = scadaView();
const withNext = (next: unknown, status: string = 'Activo') => ({
  ...base,
  general: { ...base.general, status: status as never },
  computed: { ...base.computed, nextControlPoint: next as never },
});

describe('nextStep: botón principal por pasos (CA-08, S9)', () => {
  it('sin clasificar: «Completar clasificación» en la pestaña de clasificación', () => {
    const view = {
      ...base,
      computed: {
        ...base.computed,
        classification: { kind: 'unclassified', reason: 'Sin clasificar: falta X' } as never,
        nextControlPoint: null,
      },
    };
    expect(nextStep(view)).toEqual({ label: 'Completar clasificación', tab: 'clasificacion' });
  });

  it('siguiente PC pendiente: «Registrar decisión de PCn» en la pestaña de PC', () => {
    expect(
      nextStep(withNext({ kind: 'next', n: 5, name: 'x', plannedDate: null, blockedByVeto: false })),
    ).toEqual({
      label: 'Registrar decisión de PC5',
      tab: 'pc',
    });
  });

  it('con veto Ciber/OT bloqueando el PC conserva el botón de registrar decisión', () => {
    expect(
      nextStep(withNext({ kind: 'next', n: 2, name: 'x', plannedDate: null, blockedByVeto: true })),
    ).toEqual({
      label: 'Registrar decisión de PC2',
      tab: 'pc',
    });
  });

  it('todos los PC aplicables aprobados y proyecto no cerrado: «Ir a Transferencia y cierre»', () => {
    for (const status of ['Activo', 'En pausa', 'Cancelado']) {
      expect(nextStep(withNext({ kind: 'allApproved' }, status))).toEqual({
        label: 'Ir a Transferencia y cierre',
        tab: 'transferencia',
      });
    }
  });

  it('proyecto cerrado: sin botón', () => {
    expect(nextStep(withNext({ kind: 'allApproved' }, 'Cerrado'))).toBeNull();
    expect(
      nextStep(
        withNext({ kind: 'next', n: 3, name: 'x', plannedDate: null, blockedByVeto: false }, 'Cerrado'),
      ),
    ).toBeNull();
  });

  it('sin siguiente PC calculado (null) y clasificado: sin botón', () => {
    expect(nextStep(withNext(null))).toBeNull();
  });
});
