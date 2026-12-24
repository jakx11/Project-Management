// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { addGroup, removePoint, renameGroup } from '../modules/pmo/transfer/edit';
import { seedTransfer } from '../modules/pmo/transfer/seed';
import { newTransfer } from '../modules/pmo/transfer/template';
import type { TransferData } from '../modules/pmo/transfer/types';
import { TransferTab } from '../modules/pmo/ui/transfer/TransferTab';
import type { Client } from './api';
import { plantScreens } from './plant-screens';
import { plantClient, plantDoc, plantView, TODAY } from './plant-test-utils';
import { err, expectNoViolations, ok, renderApp } from './test-utils';

// T702/T703 · «Transferencia y cierre» de una planta con la lista oficial (LE-01 a LE-07).

afterEach(() => {
  window.location.hash = '';
});

const openTab = () => '#/p/P-007/transferencia';

describe('T702: planta sin transferencia guardada', () => {
  it('LE-01/LE-07: abre con 33 puntos, 21 críticos y el mensaje cuenta la lista real', async () => {
    renderApp(plantClient(plantView()), openTab());
    expect(await screen.findByText('0 de 33 puntos activos')).toBeTruthy();
    expect(screen.getByText('0 de 21 cumplidos')).toBeTruthy();
    expect(screen.getByText(/33 puntos en 7 grupos \(21 críticos\)/)).toBeTruthy();
    expect(screen.queryByText(/44 puntos/)).toBeNull();
  });

  it('LE-01: un proyecto que no es planta abre con los 44 de siempre', async () => {
    renderApp(plantClient(plantView(undefined, { plant: null })), openTab());
    expect(await screen.findByText('0 de 44 puntos activos')).toBeTruthy();
    expect(screen.getByText(/44 puntos en 7 grupos \(28 críticos\)/)).toBeTruthy();
  });
});

/** Una transferencia guardada con la lista genérica y datos fuera de los puntos. */
function genericStored(patch: (t: TransferData) => void = () => undefined): TransferData {
  const t = newTransfer();
  t.delivery.system = 'Planta guardada';
  t.punchList = [
    {
      itemId: 'P-01',
      description: 'Rotular gabinetes',
      severity: 'Baja',
      phaseId: null,
      owner: null,
      commitDate: null,
      impact: null,
      status: 'Abierto',
      closeDate: null,
      notes: null,
    },
  ];
  t.counters.punch = 2;
  patch(t);
  return t;
}

const markDone = (t: TransferData) => {
  for (const p of t.points.slice(0, 2)) p.status = 'cumplido';
};

const storedView = (transfer: TransferData) => plantView(plantDoc(), { transfer });

function setup(
  transfer: TransferData,
  opts: { draft?: unknown; draftGet?: () => Promise<unknown>; update?: () => Promise<unknown> } = {},
) {
  const update = vi.fn((_id: string, _section: string, data: unknown) =>
    opts.update === undefined ? ok(storedView(data as TransferData)) : opts.update(),
  );
  const client = plantClient(storedView(transfer), {
    projects: { update: update as unknown as Client['projects']['update'] },
    drafts: {
      get: (opts.draftGet ??
        (() => ok((opts.draft ?? null) as Record<string, unknown> | null))) as Client['drafts']['get'],
    },
  });
  const sent = () => update.mock.calls[0]?.[2] as TransferData;
  return { client, update, sent, user: userEvent.setup() };
}

const SWITCH = 'Cambiar a la lista de plantas';

describe('T703: planta con la lista genérica sin puntos tocados (LE-04)', () => {
  it('al abrir cambia los puntos, guarda, avisa y conserva lo demás', async () => {
    const stored = genericStored();
    const s = setup(stored);
    renderApp(s.client, openTab());
    expect(await screen.findByText(/Se cambió a la lista de plantas/)).toBeTruthy();
    expect(screen.getByText('0 de 33 puntos activos')).toBeTruthy();
    expect(s.update).toHaveBeenCalledTimes(1);
    expect(s.sent().points).toHaveLength(33);
    expect(s.sent().delivery).toEqual(stored.delivery);
    expect(s.sent().punchList).toEqual(stored.punchList);
    expect(s.sent().contracts).toEqual(stored.contracts);
    expect(s.sent().phases).toEqual(stored.phases);
    expect(s.sent().signatures).toEqual(stored.signatures);
    expect(screen.queryByRole('button', { name: SWITCH })).toBeNull();
    await expectNoViolations();
  });

  it('un borrador sin cambios no lo impide', async () => {
    const stored = genericStored();
    const s = setup(stored, { draft: structuredClone(stored) });
    renderApp(s.client, openTab());
    expect(await screen.findByText(/Se cambió a la lista de plantas/)).toBeTruthy();
    expect(s.update).toHaveBeenCalledTimes(1);
  });

  it('con un borrador con cambios no cambia solo: ofrece el botón', async () => {
    const stored = genericStored();
    const draft = structuredClone(stored);
    draft.delivery.system = 'Otro nombre';
    const s = setup(stored, { draft });
    renderApp(s.client, openTab());
    // Lo guardado se ve antes de que llegue el borrador: se espera la recuperación.
    expect(await screen.findByText(/La app se cerró antes de guardar/)).toBeTruthy();
    expect(screen.getByText('0 de 44 puntos activos')).toBeTruthy();
    expect(screen.getByRole('button', { name: SWITCH })).toBeTruthy();
    expect(screen.queryByText(/Se cambió a la lista de plantas/)).toBeNull();
    expect(s.update).not.toHaveBeenCalled();
  });

  it('si el guardado falla, conserva la lista guardada y muestra el error', async () => {
    const s = setup(genericStored(), {
      update: () => err('Unexpected', 'No se pudo guardar. Vuelve a intentarlo.'),
    });
    renderApp(s.client, openTab());
    expect(await screen.findByText('0 de 44 puntos activos')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('No se pudo guardar. Vuelve a intentarlo.');
    expect(screen.queryByText(/Se cambió a la lista de plantas/)).toBeNull();
  });

  it('solo cambia al abrir: un guardado a mitad de sesión no vuelve a dispararlo', async () => {
    const stored = genericStored(markDone);
    const draft = structuredClone(stored);
    draft.delivery.system = 'Otro nombre';
    // Como en la app: al guardar, el borrador desaparece.
    let pending: unknown = draft;
    const s = setup(stored, {
      draftGet: () => ok(pending as Record<string, unknown> | null),
      update: () => {
        pending = null;
        return ok(storedView(genericStored()));
      },
    });
    renderApp(s.client, openTab());
    await s.user.click(await screen.findByRole('button', { name: 'Guardar transferencia' }));
    expect(await screen.findByText('0 de 44 puntos activos')).toBeTruthy();
    await waitFor(() => expect(screen.getByRole('button', { name: SWITCH })).toBeTruthy());
    expect(s.update).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/Se cambió a la lista de plantas/)).toBeNull();
  });

  it('si no se puede leer el borrador, no cambia solo: puede haber trabajo sin guardar', async () => {
    const s = setup(genericStored(), { draftGet: () => err('Unexpected', 'No se pudo leer el borrador.') });
    renderApp(s.client, openTab());
    expect(await screen.findByRole('button', { name: SWITCH })).toBeTruthy();
    expect(screen.getByText('0 de 44 puntos activos')).toBeTruthy();
    expect(s.update).not.toHaveBeenCalled();
  });

  it('en solo lectura no cambia nada ni ofrece cambiar', async () => {
    for (const transfer of [genericStored(), genericStored(markDone)]) {
      const s = setup(transfer);
      const view = render(
        <TransferTab
          client={s.client}
          id="P-007"
          today={TODAY}
          readOnly
          seedOf={plantScreens.transferSeed}
        />,
      );
      expect(await screen.findByText(/de 44 puntos activos/)).toBeTruthy();
      expect(screen.queryByRole('button', { name: SWITCH })).toBeNull();
      expect(s.update).not.toHaveBeenCalled();
      view.unmount();
    }
  });
});

describe('T703: planta con puntos capturados (LE-05)', () => {
  it('conserva la lista, avisa y ofrece el botón; cancelar no cambia nada', async () => {
    const s = setup(genericStored(markDone));
    renderApp(s.client, openTab());
    await s.user.click(await screen.findByRole('button', { name: SWITCH }));
    const dialog = screen.getByRole('dialog', { name: SWITCH });
    expect(dialog.textContent).toContain('Se pierden 2 puntos capturados.');
    await expectNoViolations();
    await s.user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('2 de 44 puntos activos')).toBeTruthy();
    expect(s.update).not.toHaveBeenCalled();
  });

  it('al confirmar reemplaza los puntos, conserva los pendientes y se guarda con «Guardar»', async () => {
    const stored = genericStored(markDone);
    const s = setup(stored);
    renderApp(s.client, openTab());
    await s.user.click(await screen.findByRole('button', { name: SWITCH }));
    await s.user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cambiar la lista' }));
    expect(screen.getByText('0 de 33 puntos activos')).toBeTruthy();
    expect(screen.queryByRole('button', { name: SWITCH })).toBeNull();
    await s.user.click(screen.getByRole('button', { name: 'Guardar transferencia' }));
    await waitFor(() => expect(s.update).toHaveBeenCalledTimes(1));
    expect(s.sent().points).toHaveLength(33);
    expect(s.sent().punchList).toEqual(stored.punchList);
  });

  it('con un solo punto capturado lo dice en singular', async () => {
    const s = setup(
      genericStored((t) => {
        const [first] = t.points;
        if (first !== undefined) first.notes = 'algo';
      }),
    );
    renderApp(s.client, openTab());
    await s.user.click(await screen.findByRole('button', { name: SWITCH }));
    expect(screen.getByRole('dialog').textContent).toContain('Se pierde 1 punto capturado.');
  });

  it('Escape en la confirmación equivale a cancelar', async () => {
    const s = setup(genericStored(markDone));
    renderApp(s.client, openTab());
    await s.user.click(await screen.findByRole('button', { name: SWITCH }));
    await s.user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('2 de 44 puntos activos')).toBeTruthy();
    expect(s.update).not.toHaveBeenCalled();
  });

  it.each<[string, (t: TransferData) => void, string]>([
    [
      'un grupo renombrado',
      (t) => Object.assign(t, renameGroup(t, 'G-01', 'Mi grupo')),
      'Se descarta 1 grupo renombrado o añadido.',
    ],
    [
      'un grupo renombrado y uno añadido',
      (t) => Object.assign(t, addGroup(renameGroup(t, 'G-01', 'Mi grupo'), 'Extra')),
      'Se descartan 2 grupos renombrados o añadidos.',
    ],
  ])('la confirmación dice que se descarta %s', async (_name, patch, expected) => {
    const s = setup(genericStored(patch));
    renderApp(s.client, openTab());
    await s.user.click(await screen.findByRole('button', { name: SWITCH }));
    const text = screen.getByRole('dialog').textContent;
    expect(text).toContain('por los 33 de la lista de plantas');
    expect(text).toContain('No hay puntos capturados que se pierdan.');
    expect(text).toContain(expected);
  });

  it('sin grupos propios, la confirmación no habla de grupos', async () => {
    const s = setup(genericStored(markDone));
    renderApp(s.client, openTab());
    await s.user.click(await screen.findByRole('button', { name: SWITCH }));
    expect(screen.getByRole('dialog').textContent).not.toContain('renombrado');
  });

  it('un proyecto que no es planta no ofrece nada ni cambia', async () => {
    const s = setup(genericStored());
    const view = plantView(undefined, { plant: null, transfer: genericStored() });
    renderApp(
      plantClient(view, { projects: { update: s.update as unknown as Client['projects']['update'] } }),
      openTab(),
    );
    expect(await screen.findByText('0 de 44 puntos activos')).toBeTruthy();
    expect(screen.queryByRole('button', { name: SWITCH })).toBeNull();
    expect(s.update).not.toHaveBeenCalled();
  });
});

/** Borrador que dejó la 2.0.0 en una planta sin transferencia guardada: la plantilla genérica sembrada. */
function oldDraft(patch: (t: TransferData) => void = () => undefined): TransferData {
  const seed = plantScreens.transferSeed(plantView());
  if (seed === undefined) throw new Error('la vista de ejemplo no es planta');
  const withoutList = { ...seed };
  delete withoutList.list;
  const t = seedTransfer(newTransfer(), withoutList);
  t.delivery.system = 'Nombre escrito a mano';
  t.punchList = genericStored().punchList;
  t.counters.punch = 2;
  patch(t);
  return t;
}

function setupDraft(draft: TransferData) {
  const update = vi.fn((_id: string, _section: string, data: unknown) =>
    ok(storedView(data as TransferData)),
  );
  const client = plantClient(plantView(), {
    projects: { update: update as unknown as Client['projects']['update'] },
    drafts: { get: () => ok(draft as unknown as Record<string, unknown>) },
  });
  const sent = () => update.mock.calls[0]?.[2] as TransferData;
  return { client, update, sent, user: userEvent.setup() };
}

describe('T703: borrador de la 2.0.0 de una transferencia de planta nunca guardada', () => {
  it('sin puntos tocados pasa a la lista de plantas, avisa y conserva lo escrito', async () => {
    const draft = oldDraft();
    const s = setupDraft(draft);
    renderApp(s.client, openTab());
    // La plantilla de plantas se ve antes de que llegue el borrador: se espera el aviso de la recuperación.
    expect(
      await screen.findByText(/Se cambió a la lista de plantas\. No había puntos capturados/),
    ).toBeTruthy();
    expect(screen.getByText('0 de 33 puntos activos')).toBeTruthy();
    expect(screen.queryByRole('button', { name: SWITCH })).toBeNull();
    expect(s.update).not.toHaveBeenCalled();
    await s.user.click(screen.getByRole('button', { name: 'Guardar transferencia' }));
    await waitFor(() => expect(s.update).toHaveBeenCalledTimes(1));
    expect(s.sent().points).toHaveLength(33);
    expect(s.sent().delivery).toEqual(draft.delivery);
    expect(s.sent().punchList).toEqual(draft.punchList);
    await waitFor(() => expect(screen.queryByText(/Se cambió a la lista de plantas/)).toBeNull());
  });

  it('al descartar el borrador recuperado, el aviso del cambio desaparece', async () => {
    const s = setupDraft(oldDraft());
    renderApp(s.client, openTab());
    expect(await screen.findByText(/Se cambió a la lista de plantas/)).toBeTruthy();
    await s.user.click(screen.getByRole('button', { name: 'Descartar cambios' }));
    await waitFor(() => expect(screen.queryByText(/Se cambió a la lista de plantas/)).toBeNull());
    expect(s.update).not.toHaveBeenCalled();
  });

  it.each<[string, (t: TransferData) => void, string]>([
    ['un grupo renombrado', (t) => Object.assign(t, renameGroup(t, 'G-01', 'Mi grupo')), '0 de 44'],
    ['un punto quitado', (t) => Object.assign(t, removePoint(t, 'T-05')), '0 de 43'],
  ])('con solo %s, sin puntos capturados, se conserva y muestra el aviso', async (_name, patch, count) => {
    const s = setupDraft(oldDraft(patch));
    renderApp(s.client, openTab());
    expect(await screen.findByText(/La app se cerró antes de guardar/)).toBeTruthy();
    expect(screen.getByText(`${count} puntos activos`)).toBeTruthy();
    expect(screen.getByRole('button', { name: SWITCH })).toBeTruthy();
    expect(screen.queryByText(/Se cambió a la lista de plantas/)).toBeNull();
    expect(s.update).not.toHaveBeenCalled();
  });

  it('con puntos tocados los conserva y ofrece el botón', async () => {
    const s = setupDraft(oldDraft(markDone));
    renderApp(s.client, openTab());
    expect(await screen.findByText('2 de 44 puntos activos')).toBeTruthy();
    expect(screen.getByRole('button', { name: SWITCH })).toBeTruthy();
    expect(screen.queryByText(/Se cambió a la lista de plantas/)).toBeNull();
    expect(s.update).not.toHaveBeenCalled();
  });
});
