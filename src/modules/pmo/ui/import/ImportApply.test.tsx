// @vitest-environment jsdom
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Client, ImportResult, ImportStatus } from '../../../../renderer/api';
import { err, expectNoViolations, fakeClient, ok } from '../../../../renderer/test-utils';
import { ERROR_TEXTS, FAILED_WRITE, UI_TEXTS, errorText, notAppliedSummary } from '../../import/reasons';
import { ImportScreen } from './ImportScreen';
import { P014, importPreview, importResult } from './test-fixtures';

// T234: aplicar, «Importar los demás», resultado y «Deshacer importación» (D8, D10–D13 del boceto aprobado).

afterEach(() => {
  window.location.hash = '';
});

const DONE = importResult({
  applied: [
    { sourceId: 'P-018', id: 'P-018', kind: 'created', filled: 31, added: 22, publication: 'Publicado' },
    {
      sourceId: 'P-019',
      id: 'P-019',
      kind: 'created',
      filled: 1,
      added: 1,
      publication: 'Pendiente de publicar',
    },
  ],
  undoAvailable: true,
});

const STATUS_AFTER: ImportStatus = {
  undo: { created: ['P-018', 'P-019'], completed: ['P-014'], source: 'portafolio' },
};

function show(overrides: Partial<Client['import']>, target: string | null = null, onDone = vi.fn()) {
  document.documentElement.lang = 'es';
  document.title = 'PULSE PMO';
  const client = fakeClient({
    import: { status: () => ok({ undo: null }), inspect: () => ok(importPreview()), ...overrides },
  });
  const view = render(
    <main>
      <ImportScreen client={client} target={target} onDone={onDone} />
    </main>,
  );
  return { ...view, client, onDone };
}

async function toPreview(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: UI_TEXTS.chooseFile }));
  return screen.findByRole('region', { name: UI_TEXTS.summaryRegion });
}

describe('T234: aplicar y resultado', () => {
  it('aplica con continueOnFailure falso, el foco llega al resultado y se puede ir a Mis proyectos', async () => {
    const user = userEvent.setup();
    let finish: (value: { ok: true; value: ImportResult }) => void = () => undefined;
    const apply = vi.fn(
      () => new Promise<{ ok: true; value: ImportResult }>((resolve) => (finish = resolve)),
    );
    const { onDone } = show({ apply });
    const bar = await toPreview(user);
    await user.click(within(bar).getByRole('button', { name: UI_TEXTS.importN(2) }));
    expect(apply).toHaveBeenCalledWith({
      token: 'tok-1',
      selections: [
        { sourceId: 'P-018', action: 'create' },
        { sourceId: 'P-019', action: 'create' },
      ],
      continueOnFailure: false,
    });
    const busy = within(bar).getByRole('button', { name: UI_TEXTS.importing }) as HTMLButtonElement;
    expect(busy.disabled).toBe(true);

    finish({ ok: true, value: DONE });
    const heading = await screen.findByRole('heading', { level: 2, name: UI_TEXTS.applied });
    await waitFor(() => expect(document.activeElement).toBe(heading));
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    expect(within(rows[0] as HTMLElement).getByText(UI_TEXTS.created)).toBeTruthy();
    expect(within(rows[0] as HTMLElement).getByText(UI_TEXTS.changes(31, 22))).toBeTruthy();
    expect(within(rows[0] as HTMLElement).getByText('Publicado')).toBeTruthy();
    expect(within(rows[1] as HTMLElement).getByText('Pendiente de publicar')).toBeTruthy();
    expect(within(rows[1] as HTMLElement).getByText(UI_TEXTS.publishesLater)).toBeTruthy();
    expect(
      within(rows[0] as HTMLElement)
        .getByRole('link', { name: 'Renovación de la red OT de la Subestación Norte' })
        .getAttribute('href'),
    ).toBe('#/p/P-018/resumen');
    expect(screen.getByText(UI_TEXTS.undoHint)).toBeTruthy();
    expect(screen.getByRole('button', { name: UI_TEXTS.undoImport })).toBeTruthy();
    await expectNoViolations();

    await user.click(screen.getByRole('button', { name: UI_TEXTS.goToMyProjects }));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('un fallo muestra el resumen y no aplica los demás hasta confirmar «Importar los demás» (mismo token)', async () => {
    const user = userEvent.setup();
    const failed = importResult({
      failed: [{ sourceId: 'P-019', reason: FAILED_WRITE }],
      notApplied: ['P-018'],
    });
    const partly = importResult({
      applied: [DONE.applied[0] as ImportResult['applied'][number]],
      failed: [{ sourceId: 'P-019', reason: FAILED_WRITE }],
      undoAvailable: true,
    });
    const apply = vi.fn((args: { continueOnFailure: boolean }) =>
      ok(args.continueOnFailure ? partly : failed),
    );
    show({ apply });
    const bar = await toPreview(user);
    await user.click(within(bar).getByRole('button', { name: UI_TEXTS.importN(2) }));

    const heading = await screen.findByRole('heading', { level: 2, name: UI_TEXTS.nothingImported });
    await waitFor(() => expect(document.activeElement).toBe(heading));
    expect(screen.getByText(FAILED_WRITE)).toBeTruthy();
    expect(screen.getByText(UI_TEXTS.notImportedPill)).toBeTruthy();
    expect(screen.getByText(notAppliedSummary(1))).toBeTruthy();
    expect(screen.getAllByText(UI_TEXTS.waiting).length).toBeGreaterThan(0);
    expect(apply).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: UI_TEXTS.undoImport })).toBeNull();
    await expectNoViolations();

    await user.click(screen.getByRole('button', { name: UI_TEXTS.importTheRest }));
    expect(apply).toHaveBeenCalledTimes(2);
    expect(apply).toHaveBeenLastCalledWith({
      token: 'tok-1',
      selections: [
        { sourceId: 'P-018', action: 'create' },
        { sourceId: 'P-019', action: 'create' },
      ],
      continueOnFailure: true,
    });
    expect(await screen.findByRole('heading', { level: 2, name: UI_TEXTS.appliedPartly })).toBeTruthy();
    expect(screen.getByText(FAILED_WRITE)).toBeTruthy();
    expect(screen.getByRole('button', { name: UI_TEXTS.undoImport })).toBeTruthy();
  });

  it('«Volver a la vista previa» tras un fallo conserva lo marcado', async () => {
    const user = userEvent.setup();
    const apply = vi.fn(() =>
      ok(importResult({ failed: [{ sourceId: 'P-019', reason: FAILED_WRITE }], notApplied: ['P-018'] })),
    );
    show({ apply });
    const bar = await toPreview(user);
    await user.click(screen.getByRole('radio', { name: 'Completar el existente' }));
    await user.click(within(bar).getByRole('button', { name: UI_TEXTS.importN(3) }));
    await user.click(await screen.findByRole('button', { name: UI_TEXTS.backToPreview }));
    const again = await screen.findByRole('region', { name: UI_TEXTS.summaryRegion });
    expect(within(again).getByRole('button', { name: UI_TEXTS.importN(3) })).toBeTruthy();
  });

  it.each([
    ['PreviewExpired', UI_TEXTS.chooseOtherFile],
    ['PreviewStale', UI_TEXTS.chooseOtherFile],
    ['Unexpected', UI_TEXTS.backToPreview],
    ['InvalidSelection', UI_TEXTS.backToPreview],
  ] as const)('%s al aplicar: aviso en español en el inicio con su acción', async (code, action) => {
    const user = userEvent.setup();
    show({ apply: () => err(code, ERROR_TEXTS[code]) });
    const bar = await toPreview(user);
    await user.click(within(bar).getByRole('button', { name: UI_TEXTS.importN(2) }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain(ERROR_TEXTS[code]);
    expect(alert.textContent).toContain(UI_TEXTS.notImportedPill);
    // El foco no cae a <body>: llega al aviso.
    await waitFor(() => expect(document.activeElement).toBe(alert));
    expect(within(alert).getByRole('button', { name: action })).toBeTruthy();
    expect(within(alert).queryByRole('button', { name: UI_TEXTS.chooseOtherFile }) === null).toBe(
      action !== UI_TEXTS.chooseOtherFile,
    );
  });

  it('InvalidSelection conserva la vista previa: «Volver a la vista previa» la recupera con lo marcado', async () => {
    const user = userEvent.setup();
    show({ apply: () => err('InvalidSelection', ERROR_TEXTS.InvalidSelection) });
    const bar = await toPreview(user);
    await user.click(screen.getByRole('radio', { name: 'Completar el existente' }));
    await user.click(within(bar).getByRole('button', { name: UI_TEXTS.importN(3) }));
    const alert = await screen.findByRole('alert');
    await user.click(within(alert).getByRole('button', { name: UI_TEXTS.backToPreview }));
    const again = await screen.findByRole('region', { name: UI_TEXTS.summaryRegion });
    expect(within(again).getByRole('button', { name: UI_TEXTS.importN(3) })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('un aplicar sin nada aplicado no borra la oferta de deshacer anterior', async () => {
    const user = userEvent.setup();
    const nothing = importResult({
      failed: [{ sourceId: 'P-019', reason: FAILED_WRITE }],
      notApplied: ['P-018'],
    });
    const apply = vi.fn((args: { continueOnFailure: boolean }) =>
      args.continueOnFailure ? err('Unexpected', ERROR_TEXTS.Unexpected) : ok(nothing),
    );
    show({ status: () => ok(STATUS_AFTER), apply });
    expect(await screen.findByText(UI_TEXTS.undoOffer(['P-018', 'P-019'], ['P-014']))).toBeTruthy();
    const bar = await toPreview(user);
    await user.click(within(bar).getByRole('button', { name: UI_TEXTS.importN(2) }));
    await user.click(await screen.findByRole('button', { name: UI_TEXTS.importTheRest }));
    // De vuelta al inicio por el error: la oferta de la importación anterior sigue.
    await screen.findByRole('alert');
    expect(screen.getByText(UI_TEXTS.undoOffer(['P-018', 'P-019'], ['P-014']))).toBeTruthy();
  });

  it('modo completar: un solo proyecto con «Completar P-014»', async () => {
    const user = userEvent.setup();
    const apply = vi.fn(() =>
      ok(
        importResult({
          applied: [
            {
              sourceId: 'P-014',
              id: 'P-014',
              kind: 'completed',
              filled: 2,
              added: 1,
              publication: 'Publicado',
            },
          ],
          undoAvailable: true,
        }),
      ),
    );
    show(
      {
        apply,
        inspect: () =>
          ok(importPreview({ mode: { complete: 'P-014' }, projects: [{ ...P014, choices: ['complete'] }] })),
      },
      'P-014',
    );
    const bar = await toPreview(user);
    expect(bar.textContent).toContain(UI_TEXTS.willFill(2));
    expect(bar.textContent).toContain(UI_TEXTS.willAdd(1));
    expect(bar.textContent).toContain(UI_TEXTS.differsNotApplied(1));
    expect(screen.queryByRole('heading', { name: UI_TEXTS.bookProjects })).toBeNull();
    await user.click(within(bar).getByRole('button', { name: UI_TEXTS.completeProject('P-014') }));
    expect(apply).toHaveBeenCalledWith({
      token: 'tok-1',
      selections: [{ sourceId: 'P-014', action: 'complete' }],
      continueOnFailure: false,
    });
    expect(await screen.findByText(UI_TEXTS.completed)).toBeTruthy();
  });
});

describe('T234: deshacer importación', () => {
  it('pide confirmación (foco en «Cancelar»), llama a import.undo y muestra lo quitado y lo restaurado', async () => {
    const user = userEvent.setup();
    const undo = vi.fn(() => ok({ restored: [], removed: ['P-018', 'P-019'], pending: [] }));
    show({ apply: () => ok(DONE), undo });
    const bar = await toPreview(user);
    await user.click(within(bar).getByRole('button', { name: UI_TEXTS.importN(2) }));
    await user.click(await screen.findByRole('button', { name: UI_TEXTS.undoImport }));

    const dialog = await screen.findByRole('dialog', { name: UI_TEXTS.undoConfirmTitle });
    expect(within(dialog).getByText(UI_TEXTS.undoConfirmBody)).toBeTruthy();
    expect(within(dialog).getByText(UI_TEXTS.toRemove)).toBeTruthy();
    expect(dialog.textContent).toContain('P-018');
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: UI_TEXTS.cancel }));
    await expectNoViolations();
    await user.click(within(dialog).getByRole('button', { name: UI_TEXTS.undoImport }));

    expect(undo).toHaveBeenCalledTimes(1);
    const heading = await screen.findByRole('heading', { level: 2, name: UI_TEXTS.undone });
    await waitFor(() => expect(document.activeElement).toBe(heading));
    expect(screen.getByText(UI_TEXTS.removed)).toBeTruthy();
    expect(screen.queryByRole('button', { name: UI_TEXTS.undoImport })).toBeNull();
  });

  it('si la importación creó proyectos, la confirmación avisa de que también se quitan sus borradores', async () => {
    const user = userEvent.setup();
    show({ status: () => ok(STATUS_AFTER) });
    await user.click(await screen.findByRole('button', { name: UI_TEXTS.undoImport }));
    const dialog = await screen.findByRole('dialog', { name: UI_TEXTS.undoConfirmTitle });
    expect(dialog.textContent).toContain('y los borradores que hayas empezado en ellos');
    expect(dialog.textContent).toContain(UI_TEXTS.createdDraftsToo(2));
    await expectNoViolations();
  });

  it('con un solo proyecto creado, el aviso de borradores va en singular', async () => {
    const user = userEvent.setup();
    show({ status: () => ok({ undo: { created: ['P-018'], completed: [], source: 'portafolio' } }) });
    await user.click(await screen.findByRole('button', { name: UI_TEXTS.undoImport }));
    const dialog = await screen.findByRole('dialog', { name: UI_TEXTS.undoConfirmTitle });
    expect(dialog.textContent).toContain('y los borradores que hayas empezado en él');
  });

  it('si la importación solo completó proyectos, la confirmación no habla de borradores', async () => {
    const user = userEvent.setup();
    show({ status: () => ok({ undo: { created: [], completed: ['P-014'], source: 'portafolio' } }) });
    await user.click(await screen.findByRole('button', { name: UI_TEXTS.undoImport }));
    const dialog = await screen.findByRole('dialog', { name: UI_TEXTS.undoConfirmTitle });
    expect(dialog.textContent).toContain('P-014');
    expect(dialog.textContent).not.toMatch(/borradores/);
  });

  it('«Cancelar» y Escape cierran la confirmación sin deshacer', async () => {
    const user = userEvent.setup();
    const undo = vi.fn();
    show({ apply: () => ok(DONE), undo });
    const bar = await toPreview(user);
    await user.click(within(bar).getByRole('button', { name: UI_TEXTS.importN(2) }));
    await user.click(await screen.findByRole('button', { name: UI_TEXTS.undoImport }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(undo).not.toHaveBeenCalled();
  });

  it.each(['UndoStale', 'NothingToUndo'] as const)(
    '%s se explica en español, retira la oferta y el foco llega al aviso',
    async (code) => {
      const user = userEvent.setup();
      show({ apply: () => ok(DONE), undo: () => err(code, ERROR_TEXTS[code]) });
      const bar = await toPreview(user);
      await user.click(within(bar).getByRole('button', { name: UI_TEXTS.importN(2) }));
      await user.click(await screen.findByRole('button', { name: UI_TEXTS.undoImport }));
      await user.click(
        within(await screen.findByRole('dialog')).getByRole('button', { name: UI_TEXTS.undoImport }),
      );
      const alert = await screen.findByRole('alert');
      expect(alert.textContent).toContain(ERROR_TEXTS[code]);
      expect(alert.textContent).toContain(UI_TEXTS.notUndone);
      expect(within(alert).queryByRole('button', { name: UI_TEXTS.retry })).toBeNull();
      expect(screen.queryByRole('button', { name: UI_TEXTS.undoImport })).toBeNull();
      expect(screen.queryByText(UI_TEXTS.undoHint)).toBeNull();
      await waitFor(() => expect(document.activeElement).toBe(alert));
    },
  );

  it('un aplicar con éxito quita el error de un deshacer anterior', async () => {
    const user = userEvent.setup();
    show({
      status: () => ok(STATUS_AFTER),
      undo: () => err('CannotUnpublish', errorText('CannotUnpublish', { id: 'P-018' })),
      apply: () => ok(DONE),
    });
    await user.click(await screen.findByRole('button', { name: UI_TEXTS.undoImport }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: UI_TEXTS.undoImport }),
    );
    expect((await screen.findByRole('alert')).textContent).toContain(UI_TEXTS.notUndone);
    const bar = await toPreview(user);
    await user.click(within(bar).getByRole('button', { name: UI_TEXTS.importN(2) }));
    expect(await screen.findByRole('heading', { level: 2, name: UI_TEXTS.applied })).toBeTruthy();
    expect(screen.queryByText(UI_TEXTS.notUndone)).toBeNull();
  });

  it('mientras deshace no vuelve a entrar: dos activaciones seguidas llaman a import.undo una sola vez', async () => {
    const user = userEvent.setup();
    const undo = vi.fn(() => new Promise<never>(() => undefined));
    show({ status: () => ok(STATUS_AFTER), undo });
    await user.click(await screen.findByRole('button', { name: UI_TEXTS.undoImport }));
    const confirm = within(await screen.findByRole('dialog')).getByRole('button', {
      name: UI_TEXTS.undoImport,
    });
    // Las dos en el mismo lote, antes de que React vuelva a pintar el botón deshabilitado.
    act(() => {
      confirm.click();
      confirm.click();
    });
    expect(undo).toHaveBeenCalledTimes(1);
  });

  it('CannotUnpublish: nada cambió, se ofrece «Reintentar» y el botón sigue', async () => {
    const user = userEvent.setup();
    const text = errorText('CannotUnpublish', { id: 'P-018' });
    const undo = vi.fn(() => err('CannotUnpublish', text));
    show({ apply: () => ok(DONE), undo });
    const bar = await toPreview(user);
    await user.click(within(bar).getByRole('button', { name: UI_TEXTS.importN(2) }));
    await user.click(await screen.findByRole('button', { name: UI_TEXTS.undoImport }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: UI_TEXTS.undoImport }),
    );
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain(text);
    await user.click(within(alert).getByRole('button', { name: UI_TEXTS.retry }));
    expect(await screen.findByRole('dialog', { name: UI_TEXTS.undoConfirmTitle })).toBeTruthy();
  });

  it('al volver a montar la pantalla, «Deshacer importación» sigue si import.status lo devuelve y no si da null', async () => {
    const user = userEvent.setup();
    const status = vi.fn(() => ok(STATUS_AFTER));
    const undo = vi.fn(() => ok({ restored: ['P-014'], removed: ['P-018', 'P-019'], pending: ['P-014'] }));
    const first = show({ status, undo });
    const offer = await screen.findByText(UI_TEXTS.undoOffer(['P-018', 'P-019'], ['P-014']));
    expect(offer).toBeTruthy();
    expect(screen.getByText(UI_TEXTS.canUndo)).toBeTruthy();
    await expectNoViolations();
    first.unmount();

    status.mockImplementation(() => ok({ undo: null }));
    const second = show({ status, undo });
    await waitFor(() => expect(status).toHaveBeenCalledTimes(2));
    await screen.findByRole('button', { name: UI_TEXTS.chooseFile });
    expect(screen.queryByRole('button', { name: UI_TEXTS.undoImport })).toBeNull();
    second.unmount();

    status.mockImplementation(() => ok(STATUS_AFTER));
    show({ status, undo });
    await user.click(await screen.findByRole('button', { name: UI_TEXTS.undoImport }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(UI_TEXTS.toRestore)).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: UI_TEXTS.undoImport }));
    expect(await screen.findByRole('heading', { level: 2, name: UI_TEXTS.undone })).toBeTruthy();
    expect(screen.getByText(UI_TEXTS.restored)).toBeTruthy();
    expect(screen.getByText('Pendiente de publicar')).toBeTruthy();
  });
});
