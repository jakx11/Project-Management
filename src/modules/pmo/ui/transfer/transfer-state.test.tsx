// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Client, ProjectView } from '../../../../renderer/api';
import { err, fakeClient, ok } from '../../../../renderer/test-utils';
import { computeProject } from '../../main/compute';
import { ANNEX_A_PARAMS } from '../../domain/types';
import { newTransfer } from '../../transfer/template';
import type { TransferData } from '../../transfer/types';
import { scadaProject, TODAY } from '../test-fixtures';
import type { Project } from '../../model';
import { useTransfer, useTransferView } from './transfer-state';

// T426 · estado de la pestaña: plantilla sin guardar, documento guardado, borrador `P-###:transfer`, resumen en
// vivo, solo lectura y «empezó» = guardada al menos una vez (CT-01, CT-27, plan D-6).

const viewOf = (patch: Partial<Project> = {}): ProjectView => {
  const project = scadaProject(patch);
  return { ...project, computed: computeProject(project, ANNEX_A_PARAMS, TODAY), notices: [] };
};

function setup(opts: {
  draft?: Record<string, unknown> | null;
  update?: (id: string, section: string, rows: unknown) => Promise<ReturnType<typeof ok>>;
  get?: (id: string) => ReturnType<typeof ok> | ReturnType<typeof err>;
  discard?: () => Promise<unknown>;
}) {
  const update = vi.fn(
    opts.update ??
      ((_id: string, _section: string, rows: unknown) => ok(viewOf({ transfer: rows as TransferData }))),
  );
  const saveDraft = vi.fn(() => ok(null));
  const discardDraft = vi.fn(opts.discard ?? (() => ok(null)));
  const getDraft = vi.fn(() => ok(opts.draft ?? null));
  const get = vi.fn(opts.get ?? (() => ok(viewOf())));
  const client: Client = fakeClient({
    projects: {
      get: get as Client['projects']['get'],
      update: update as unknown as Client['projects']['update'],
    },
    drafts: {
      get: getDraft,
      save: saveDraft,
      discard: discardDraft as unknown as Client['drafts']['discard'],
    },
  });
  return { client, update, saveDraft, discardDraft, getDraft, get };
}

const withTransfer = (): TransferData => {
  const t = newTransfer();
  return { ...t, points: t.points.map((p) => (p.pointId === 'T-01' ? { ...p, status: 'cumplido' } : p)) };
};

describe('T426: abrir', () => {
  it('sin transferencia muestra la plantilla (CT-01) y no escribe nada', async () => {
    const c = setup({});
    const { result } = renderHook(() => useTransfer(c.client, viewOf(), TODAY));
    await act(async () => {
      await Promise.resolve();
    });
    const t = result.current.transfer;
    expect(t.points).toHaveLength(44);
    expect(t.points.filter((p) => p.critical)).toHaveLength(28);
    expect(t.groups).toHaveLength(7);
    expect(t.contracts).toHaveLength(10);
    expect(t.signatures).toHaveLength(6);
    expect(t.phases.map((f) => f.name)).toEqual(['Proyecto completo']);
    expect(result.current.summary.packagePct).toBe(0);
    expect(result.current.started).toBe(false);
    expect(result.current.saved).toBe(false);
    expect(result.current.changes).toBe(0);
    expect(c.update).not.toHaveBeenCalled();
    expect(c.saveDraft).not.toHaveBeenCalled();
    expect(c.discardDraft).not.toHaveBeenCalled();
  });

  it('con transferencia guardada parte de ella: empezó y está guardada', async () => {
    const c = setup({});
    const stored = withTransfer();
    const { result } = renderHook(() => useTransfer(c.client, viewOf({ transfer: stored }), TODAY));
    expect(result.current.started).toBe(true);
    expect(result.current.saved).toBe(true);
    expect(result.current.transfer.points.find((p) => p.pointId === 'T-01')?.status).toBe('cumplido');
    expect(result.current.summary.donePoints).toBe(1);
  });

  it('el resumen se calcula con «hoy» local y el presupuesto del proyecto', async () => {
    const c = setup({});
    const stored = { ...newTransfer(), indicators: { ...newTransfer().indicators, actualCost: 105000 } };
    const view = viewOf({
      transfer: stored,
      general: { ...scadaProject().general, approvedBudgetUsd: 100000 },
    });
    const { result } = renderHook(() => useTransfer(c.client, view, '2027-03-01'));
    expect(result.current.summary.costVariationPct).toBe(5);
  });
});

describe('T426: borrador (CT-27)', () => {
  it('editar un punto guarda el borrador bajo P-###:transfer y cuenta un cambio', async () => {
    const c = setup({});
    const view = viewOf();
    const { result } = renderHook(() => useTransfer(c.client, view, TODAY));
    act(() => {
      result.current.edit((t) => ({
        ...t,
        points: t.points.map((p) => (p.pointId === 'T-01' ? { ...p, status: 'cumplido' } : p)),
      }));
    });
    expect(result.current.changes).toBe(1);
    expect(result.current.summary.donePoints).toBe(1);
    await waitFor(() => expect(c.saveDraft).toHaveBeenCalled());
    const [key, values] = c.saveDraft.mock.calls[0] as unknown as [string, TransferData];
    expect(key).toBe(`${view.id}:transfer`);
    expect(values.points.find((p) => p.pointId === 'T-01')?.status).toBe('cumplido');
  });

  it('tras un cierre simulado recupera el borrador y lo dice', async () => {
    const edited = withTransfer();
    const c = setup({ draft: edited as unknown as Record<string, unknown> });
    const { result } = renderHook(() => useTransfer(c.client, viewOf(), TODAY));
    await waitFor(() => expect(result.current.restored).toBe(true));
    expect(result.current.transfer.points.find((p) => p.pointId === 'T-01')?.status).toBe('cumplido');
    expect(result.current.changes).toBe(1);
    // recuperar no es guardar: la transferencia sigue sin empezar
    expect(result.current.started).toBe(false);
    expect(c.update).not.toHaveBeenCalled();
  });

  it('descartar vuelve a lo guardado y borra el borrador', async () => {
    const c = setup({});
    const { result } = renderHook(() => useTransfer(c.client, viewOf(), TODAY));
    act(() => {
      result.current.edit(() => withTransfer());
    });
    await act(async () => {
      await result.current.discard();
    });
    expect(c.discardDraft).toHaveBeenCalledWith(`P-014:transfer`);
    expect(result.current.changes).toBe(0);
    expect(result.current.transfer.points.find((p) => p.pointId === 'T-01')?.status).toBe('pendiente');
  });
});

describe('T426: guardar', () => {
  it('la plantilla sin editar también se guarda («Guardar transferencia») y entonces empezó', async () => {
    const c = setup({});
    const { result } = renderHook(() => useTransfer(c.client, viewOf(), TODAY));
    let outcome: Awaited<ReturnType<typeof result.current.save>> | undefined;
    await act(async () => {
      outcome = await result.current.save();
    });
    expect(outcome?.ok).toBe(true);
    expect(c.update).toHaveBeenCalledTimes(1);
    expect(c.update.mock.calls[0]?.[0]).toBe('P-014');
    expect(c.update.mock.calls[0]?.[1]).toBe('transfer');
    expect(result.current.started).toBe(true);
    expect(result.current.saved).toBe(true);
  });

  it('un dato no válido no se envía y el error sale en español bajo su campo', async () => {
    const c = setup({});
    const { result } = renderHook(() => useTransfer(c.client, viewOf(), TODAY));
    act(() => {
      result.current.edit((t) => ({
        ...t,
        contracts: t.contracts.map((x, i) =>
          i === 0 ? { ...x, start: '2027-02-01', end: '2027-01-10' } : x,
        ),
      }));
    });
    await act(async () => {
      await result.current.save();
    });
    expect(c.update).not.toHaveBeenCalled();
    expect(result.current.errors['contracts.0.end']).toContain('anterior al inicio');
  });

  it('un fallo del servicio se dice y conserva lo editado', async () => {
    const c = setup({ update: () => err('Unexpected', 'Algo falló y no se guardó nada.') as never });
    const { result } = renderHook(() => useTransfer(c.client, viewOf(), TODAY));
    act(() => {
      result.current.edit(() => withTransfer());
    });
    await act(async () => {
      await result.current.save();
    });
    expect(result.current.failure).toBe('Algo falló y no se guardó nada.');
    expect(result.current.changes).toBe(1);
    expect(result.current.started).toBe(false);
  });

  it('avisa a quien llama con la vista guardada', async () => {
    const c = setup({});
    const onSaved = vi.fn();
    const { result } = renderHook(() => useTransfer(c.client, viewOf(), TODAY, { onSaved }));
    await act(async () => {
      await result.current.save();
    });
    expect(onSaved).toHaveBeenCalledTimes(1);
  });
});

describe('T426: solo lectura', () => {
  it('no edita, no guarda borrador y no escribe', async () => {
    const c = setup({});
    const { result } = renderHook(() =>
      useTransfer(c.client, viewOf({ transfer: withTransfer() }), TODAY, { readOnly: true }),
    );
    expect(result.current.readOnly).toBe(true);
    act(() => {
      result.current.edit((t) => ({ ...t, points: [] }));
    });
    await act(async () => {
      await result.current.save();
    });
    expect(result.current.transfer.points).toHaveLength(44);
    expect(c.saveDraft).not.toHaveBeenCalled();
    expect(c.update).not.toHaveBeenCalled();
  });
});

describe('T426: cargar la vista', () => {
  it('lee el proyecto con projects.get y pasa a listo', async () => {
    const c = setup({});
    const { result } = renderHook(() => useTransferView(c.client, 'P-014'));
    expect(result.current.state).toBe('loading');
    await waitFor(() => expect(result.current.state).toBe('ready'));
    expect(result.current.view?.id).toBe('P-014');
  });

  it('con la transferencia dañada muestra el error al abrir (no una transferencia vacía) y se puede reintentar', async () => {
    let calls = 0;
    const c = setup({
      get: () => {
        calls += 1;
        return calls === 1
          ? (err('TransferUnreadable', 'La transferencia de este proyecto no se puede leer.') as never)
          : (ok(viewOf()) as never);
      },
    });
    const { result } = renderHook(() => useTransferView(c.client, 'P-014'));
    await waitFor(() => expect(result.current.state).toBe('error'));
    expect(result.current.message).toBe('La transferencia de este proyecto no se puede leer.');
    expect(result.current.view).toBeNull();
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.state).toBe('ready'));
  });

  it('si projects.get lanza, dice que no se pudo abrir', async () => {
    const c = setup({
      get: () => {
        throw new Error('boom');
      },
    });
    const { result } = renderHook(() => useTransferView(c.client, 'P-014'));
    await waitFor(() => expect(result.current.state).toBe('error'));
    expect(result.current.message).toContain('No se pudo abrir');
  });
});

describe('T426: revertir una edición (hallazgo del revisor)', () => {
  it('la edición siguiente parte del valor revertido aunque el descarte del borrador aún no responda', async () => {
    const discard = vi.fn(() => new Promise<unknown>(() => undefined));
    const c = setup({ discard });
    const { result } = renderHook(() => useTransfer(c.client, viewOf(), TODAY));
    const mark = (id: string, status: 'cumplido' | 'pendiente') => (t: TransferData) => ({
      ...t,
      points: t.points.map((p) => (p.pointId === id ? { ...p, status } : p)),
    });
    act(() => result.current.edit(mark('T-01', 'cumplido')));
    act(() => result.current.edit(mark('T-01', 'pendiente')));
    // cualquier re-render antes de que responda el descarte
    act(() => result.current.clearErrors());
    act(() => result.current.edit(mark('T-02', 'cumplido')));
    const status = (id: string) => result.current.transfer.points.find((p) => p.pointId === id)?.status;
    expect(status('T-01')).toBe('pendiente');
    expect(status('T-02')).toBe('cumplido');
    expect(result.current.changes).toBe(1);
    await waitFor(() => {
      expect(discard).toHaveBeenCalledTimes(1);
    });
  });
});
