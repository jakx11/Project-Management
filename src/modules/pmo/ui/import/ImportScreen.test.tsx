// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Client } from '../../../../renderer/api';
import { err, expectNoViolations, fakeClient, ok } from '../../../../renderer/test-utils';
import {
  ERROR_TEXTS,
  NOTHING_TO_IMPORT,
  NOTHING_TO_IMPORT_DRAFTS,
  STATE_LABELS,
  UI_TEXTS,
  errorText,
  noticeDraft,
} from '../../import/reasons';
import { ImportScreen } from './ImportScreen';
import { scadaView } from '../test-fixtures';
import { P012, P014, importPreview, preview } from './test-fixtures';

// T230: armazón de la importación (boceto pmo-importacion, estados 05, 06, 12, 22, 26–31; D4, D15, D17).

afterEach(() => {
  window.location.hash = '';
});

function show(client: Client, target: string | null = null, onDone = vi.fn()) {
  document.documentElement.lang = 'es';
  document.title = 'PULSE PMO';
  return render(
    <main>
      <ImportScreen client={client} target={target} onDone={onDone} />
    </main>,
  );
}

const noUndo = () => ok({ undo: null });
const chooseFile = () => screen.getByRole('button', { name: UI_TEXTS.chooseFile });

describe('T230: pantalla de importación (armazón)', () => {
  it('al montar llama a import.status una vez y muestra el inicio con «Elegir archivo .xlsx»', async () => {
    const status = vi.fn(noUndo);
    show(fakeClient({ import: { status } }));
    expect(await screen.findByRole('heading', { level: 1, name: UI_TEXTS.importFromExcel })).toBeTruthy();
    expect(screen.getByText(UI_TEXTS.eyebrowCreate)).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: UI_TEXTS.chooseBook })).toBeTruthy();
    expect(screen.getByText(UI_TEXTS.step1Create)).toBeTruthy();
    expect(chooseFile()).toBeTruthy();
    await waitFor(() => expect(status).toHaveBeenCalledTimes(1));
    await expectNoViolations();
  });

  it('el botón llama a import.inspect con target null (crear) o con el ID (completar)', async () => {
    const user = userEvent.setup();
    const inspect = vi.fn(() => ok({ canceled: true as const }));
    show(fakeClient({ import: { status: noUndo, inspect } }));
    await user.click(chooseFile());
    expect(inspect).toHaveBeenCalledWith({ target: null });

    document.body.innerHTML = '';
    const inspect2 = vi.fn(() => ok({ canceled: true as const }));
    show(fakeClient({ import: { status: noUndo, inspect: inspect2 } }), 'P-014');
    expect(
      await screen.findByRole('heading', { level: 1, name: /P-014.*Completar desde Excel/ }),
    ).toBeTruthy();
    expect(screen.getByText(UI_TEXTS.eyebrowComplete)).toBeTruthy();
    expect(screen.getByText(UI_TEXTS.step1Complete('P-014'))).toBeTruthy();
    await user.click(chooseFile());
    expect(inspect2).toHaveBeenCalledWith({ target: 'P-014' });
  });

  it('cancelar el cuadro no cambia nada: ni mensaje en el inicio ni se pierde la vista previa abierta', async () => {
    const user = userEvent.setup();
    let canceled = true;
    const inspect = vi.fn(() => (canceled ? ok({ canceled: true as const }) : ok(importPreview())));
    show(fakeClient({ import: { status: noUndo, inspect } }));
    await user.click(chooseFile());
    await waitFor(() => expect(inspect).toHaveBeenCalledTimes(1));
    expect(chooseFile()).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();

    canceled = false;
    await user.click(chooseFile());
    expect(await screen.findByRole('heading', { level: 2, name: UI_TEXTS.bookProjects })).toBeTruthy();
    canceled = true;
    await user.click(screen.getByRole('button', { name: UI_TEXTS.chooseOtherFile }));
    await waitFor(() => expect(inspect).toHaveBeenCalledTimes(3));
    expect(await screen.findByRole('heading', { level: 2, name: UI_TEXTS.bookProjects })).toBeTruthy();
    expect(screen.getByText('PULSE_Proyectos_LAndino.xlsx')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('mientras lee el libro muestra «Leyendo el libro…» en una región de estado', async () => {
    const user = userEvent.setup();
    show(fakeClient({ import: { status: noUndo, inspect: () => new Promise(() => undefined) } }));
    await user.click(chooseFile());
    expect((await screen.findByRole('status')).textContent).toContain(UI_TEXTS.loading);
    await expectNoViolations();
  });

  const READ_ERRORS: [string, string][] = [
    ['NotXlsx', ERROR_TEXTS.NotXlsx],
    ['FileTooBig', ERROR_TEXTS.FileTooBig],
    [
      'Unreadable',
      errorText('Unreadable', { reason: 'No es un libro PULSE: no tiene la hoja «Proyectos».' }),
    ],
    ['NoProjects', ERROR_TEXTS.NoProjects],
    ['TargetNotInBook', errorText('TargetNotInBook', { id: 'P-014' })],
    ['TargetNotInApp', errorText('TargetNotInApp', { id: 'P-014' })],
    ['Unexpected', ERROR_TEXTS.Unexpected],
  ];

  it.each(READ_ERRORS)(
    '%s: muestra su motivo en español, sin ruta, y deja elegir otro archivo',
    async (code, text) => {
      const user = userEvent.setup();
      const inspect = vi.fn(() => err(code, text));
      show(fakeClient({ import: { status: noUndo, inspect } }));
      await user.click(chooseFile());
      const alert = await screen.findByRole('alert');
      expect(alert.textContent).toContain(text);
      expect(alert.textContent).toContain(UI_TEXTS.cannotRead);
      expect(alert.textContent).not.toMatch(/[A-Za-z]:\\|\/Users\/|\.xlsx\b.*\\/);
      await user.click(screen.getByRole('button', { name: UI_TEXTS.chooseOtherFile }));
      expect(inspect).toHaveBeenCalledTimes(2);
    },
  );

  it('NoTeamFolder: aviso «Sin carpeta» con el camino a la carpeta y el botón de archivo deshabilitado', async () => {
    const user = userEvent.setup();
    show(
      fakeClient({
        import: { status: noUndo, inspect: () => err('NoTeamFolder', ERROR_TEXTS.NoTeamFolder) },
      }),
    );
    await user.click(chooseFile());
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain(ERROR_TEXTS.NoTeamFolder);
    expect(alert.textContent).toContain(UI_TEXTS.noFolder);
    expect(screen.getByRole('link', { name: UI_TEXTS.chooseTeamFolder }).getAttribute('href')).toBe(
      '#/carpeta',
    );
    expect((chooseFile() as HTMLButtonElement).disabled).toBe(true);
    await expectNoViolations();
  });

  it('nothingToImport: muestra el aviso «Nada que importar» y deshabilita «Importar»', async () => {
    const user = userEvent.setup();
    const book = [P012, preview({ sourceId: 'P-014', state: 'upToDate', choices: [] })];
    show(
      fakeClient({
        import: {
          status: noUndo,
          inspect: () => ok(importPreview({ projects: book, nothingToImport: true })),
        },
      }),
    );
    await user.click(chooseFile());
    expect(await screen.findByText(NOTHING_TO_IMPORT)).toBeTruthy();
    expect(screen.getAllByText(STATE_LABELS.upToDate).length).toBeGreaterThan(0);
    const apply = screen.getByRole('button', { name: UI_TEXTS.importN(0) }) as HTMLButtonElement;
    expect(apply.disabled).toBe(true);
    expect(screen.getByText(UI_TEXTS.noneMarked)).toBeTruthy();
    await expectNoViolations();
  });

  it('nothingToImport por borradores (reservas T238): dice que hay secciones en borrador, no «Nada que importar»', async () => {
    const user = userEvent.setup();
    const blocked = preview({
      sourceId: 'P-014',
      state: 'upToDate',
      choices: [],
      notices: [{ kind: 'draft', text: noticeDraft('milestones') }],
      draftBlocked: true,
    });
    show(
      fakeClient({
        import: {
          status: noUndo,
          inspect: () => ok(importPreview({ projects: [blocked], nothingToImport: true, draftBlocked: 1 })),
        },
      }),
    );
    await user.click(chooseFile());
    expect(await screen.findByText(NOTHING_TO_IMPORT_DRAFTS, { exact: false })).toBeTruthy();
    expect(NOTHING_TO_IMPORT_DRAFTS).toBe(
      'Sin cambios que importar; hay secciones en borrador que no se tocan.',
    );
    expect(screen.queryByText(NOTHING_TO_IMPORT, { exact: false })).toBeNull();
    await expectNoViolations();
  });

  it('nothingToImport con avisos que no son de borrador (draftBlocked 0): «Nada que importar», no borradores', async () => {
    const user = userEvent.setup();
    const quiet = preview({
      sourceId: 'P-014',
      state: 'upToDate',
      choices: [],
      notices: [{ kind: 'dropped', text: 'H-01 repetido en el libro: se usa la primera fila.' }],
    });
    show(
      fakeClient({
        import: {
          status: noUndo,
          inspect: () => ok(importPreview({ projects: [quiet], nothingToImport: true, draftBlocked: 0 })),
        },
      }),
    );
    await user.click(chooseFile());
    expect(await screen.findByText(NOTHING_TO_IMPORT, { exact: false })).toBeTruthy();
    expect(screen.queryByText(NOTHING_TO_IMPORT_DRAFTS, { exact: false })).toBeNull();
  });

  it('modo completar: «Proyecto cerrado» solo si el proyecto de la app está «Cerrado»', async () => {
    const user = userEvent.setup();
    const book = importPreview({
      mode: { complete: 'P-014' },
      projects: [{ ...P014, choices: ['complete'] }],
    });
    const closed = scadaView();
    closed.general = { ...closed.general, status: 'Cerrado' };
    show(
      fakeClient({
        import: { status: noUndo, inspect: () => ok(book) },
        projects: { get: () => ok(closed) },
      }),
      'P-014',
    );
    await user.click(chooseFile());
    expect(await screen.findByText(UI_TEXTS.closedProject)).toBeTruthy();

    document.body.innerHTML = '';
    show(
      fakeClient({
        import: { status: noUndo, inspect: () => ok(book) },
        projects: { get: () => ok(scadaView()) },
      }),
      'P-014',
    );
    await screen.findByText(scadaView().general.name);
    await user.click(chooseFile());
    await screen.findByRole('region', { name: UI_TEXTS.summaryRegion });
    expect(screen.queryByText(UI_TEXTS.closedProject)).toBeNull();
  });

  it('los avisos del libro se listan sobre la vista previa', async () => {
    const user = userEvent.setup();
    const warning = 'La hoja «Pruebas» no tiene la columna «Severidad si falla».';
    show(
      fakeClient({
        import: { status: noUndo, inspect: () => ok(importPreview({ bookWarnings: [warning] })) },
      }),
    );
    await user.click(chooseFile());
    expect(await screen.findByText(warning)).toBeTruthy();
    expect(screen.getByText(UI_TEXTS.previewNote)).toBeTruthy();
    expect(screen.getByText(UI_TEXTS.projectsInBook(6))).toBeTruthy();
  });
});

describe('T235: el foco no se pierde al cambiar de fase', () => {
  it('de «Leyendo el libro…» a la vista previa, el foco llega al encabezado de la lista', async () => {
    const user = userEvent.setup();
    show(fakeClient({ import: { status: noUndo, inspect: () => ok(importPreview()) } }));
    await user.click(chooseFile());
    const heading = await screen.findByRole('heading', { level: 2, name: UI_TEXTS.bookProjects });
    await waitFor(() => expect(document.activeElement).toBe(heading));
    await expectNoViolations();
  });

  it('modo completar: el foco llega al detalle del proyecto', async () => {
    const user = userEvent.setup();
    const book = importPreview({
      mode: { complete: 'P-014' },
      projects: [{ ...P014, choices: ['complete'] }],
    });
    show(fakeClient({ import: { status: noUndo, inspect: () => ok(book) } }), 'P-014');
    await user.click(chooseFile());
    const detail = await screen.findByRole('region', { name: /Modernización SCADA/ });
    await waitFor(() => expect(document.activeElement).toBe(detail));
  });

  it('si la lectura falla, el foco llega al aviso del error', async () => {
    const user = userEvent.setup();
    show(fakeClient({ import: { status: noUndo, inspect: () => err('NotXlsx', ERROR_TEXTS.NotXlsx) } }));
    await user.click(chooseFile());
    const alert = await screen.findByRole('alert');
    await waitFor(() => expect(document.activeElement).toBe(alert));
    await expectNoViolations();
  });
});
