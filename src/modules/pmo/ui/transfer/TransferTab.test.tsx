// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Client, ProjectView } from '../../../../renderer/api';
import { err, expectNoViolations, fakeClient, ok, PDF_DOC } from '../../../../renderer/test-utils';
import { computeProject } from '../../main/compute';
import { ANNEX_A_PARAMS } from '../../domain/types';
import type { Project } from '../../model';
import { newTransfer } from '../../transfer/template';
import type { TransferData } from '../../transfer/types';
import { TEXTS } from '../../transfer/texts';
import { scadaProject, TODAY } from '../test-fixtures';
import { ExportBar } from './ExportBar';
import { TransferTab } from './TransferTab';

// T427 · la pestaña: estados cargando / error al abrir / listo, plantilla sin guardar (CT-01), barra de guardar,
// guardado, error al guardar, pendiente de publicar y solo lectura (copia de otra persona, CT-26).

const viewOf = (patch: Partial<Project> = {}): ProjectView => {
  const project = scadaProject(patch);
  return { ...project, computed: computeProject(project, ANNEX_A_PARAMS, TODAY), notices: [] };
};

function setup(
  opts: {
    get?: () => Promise<unknown>;
    update?: (id: string, section: string, rows: unknown) => Promise<unknown>;
    draft?: Record<string, unknown> | null;
    exportExcel?: (id: string) => Promise<unknown>;
    exportPdf?: (args: { projectId: string; act: string }) => Promise<unknown>;
  } = {},
) {
  const update = vi.fn(
    opts.update ??
      ((_id: string, _s: string, rows: unknown) => ok(viewOf({ transfer: rows as TransferData }))),
  );
  const saveDraft = vi.fn(() => ok(null));
  const get = vi.fn(opts.get ?? (() => ok(viewOf())));
  const exportExcel = vi.fn(opts.exportExcel ?? (() => ok({ saved: true })));
  const exportPdf = vi.fn(opts.exportPdf ?? (() => ok(PDF_DOC)));
  const client: Client = fakeClient({
    transfer: {
      exportExcel: exportExcel as unknown as Client['transfer']['exportExcel'],
      exportPdf: exportPdf as unknown as Client['transfer']['exportPdf'],
    },
    projects: {
      get: get as Client['projects']['get'],
      update: update as unknown as Client['projects']['update'],
    },
    drafts: { get: () => ok(opts.draft ?? null), save: saveDraft, discard: () => ok(null) },
  });
  return { client, update, saveDraft, get, exportExcel, exportPdf };
}

function show(client: Client, props: { readOnly?: boolean; onSaved?: (v: ProjectView) => void } = {}) {
  document.documentElement.lang = 'es';
  document.title = 'PULSE PMO';
  return render(
    <main>
      <TransferTab client={client} id="P-014" today={TODAY} {...props} />
    </main>,
  );
}

describe('T427: estados de bloque', () => {
  it('cargando: dice «Abriendo la transferencia…» y marca ocupado', () => {
    const c = setup({ get: () => new Promise(() => undefined) });
    show(c.client);
    expect(screen.getByText(TEXTS.t212)).toBeTruthy();
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it('error al abrir (también con la transferencia dañada): el mensaje y «Reintentar», sin transferencia vacía', async () => {
    let n = 0;
    const c = setup({
      get: () => {
        n += 1;
        return n === 1
          ? err('TransferUnreadable', 'La transferencia de este proyecto no se puede leer.')
          : ok(viewOf());
      },
    });
    show(c.client);
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('La transferencia de este proyecto no se puede leer.');
    expect(alert.textContent).toContain(TEXTS.t176);
    expect(screen.queryByRole('button', { name: TEXTS.t065 })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('button', { name: TEXTS.t065 })).toBeTruthy();
  });
});

describe('T427: sin transferencia (CT-01)', () => {
  it('muestra la plantilla con el aviso «Transferencia creada» y no escribe nada hasta guardar', async () => {
    const c = setup();
    show(c.client);
    expect(await screen.findByText(TEXTS.t005)).toBeTruthy();
    expect(screen.getByText(TEXTS.t006)).toBeTruthy();
    expect(screen.getByText('0 de 44 puntos activos')).toBeTruthy();
    expect(c.update).not.toHaveBeenCalled();
    expect(c.saveDraft).not.toHaveBeenCalled();
    const save = screen.getByRole('button', { name: TEXTS.t065 });
    expect((save as HTMLButtonElement).disabled).toBe(false);
  });

  it('las seis vistas son chips en orden y se cambia de una a otra', async () => {
    const c = setup();
    show(c.client);
    await screen.findByText(TEXTS.t005);
    const chips = screen.getAllByRole('button').filter((b) => b.hasAttribute('aria-pressed'));
    expect(chips.map((b) => b.textContent)).toEqual([
      'Resumen',
      'Entrega',
      'Verificación',
      'Pendientes',
      'Contratos y servicios',
      'Cierre y firmas',
    ]);
    expect(chips[0]?.getAttribute('aria-pressed')).toBe('true');
    await userEvent.click(screen.getByRole('button', { name: 'Verificación' }));
    expect(screen.getByRole('button', { name: 'Verificación' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Resumen' }).getAttribute('aria-pressed')).toBe('false');
  });

  it('«Guardar transferencia» envía la plantilla, quita el aviso y dice «Guardado exitosamente»', async () => {
    const onSaved = vi.fn();
    const c = setup();
    show(c.client, { onSaved });
    await userEvent.click(await screen.findByRole('button', { name: TEXTS.t065 }));
    await waitFor(() => expect(c.update).toHaveBeenCalledTimes(1));
    expect(c.update.mock.calls[0]?.[0]).toBe('P-014');
    expect(c.update.mock.calls[0]?.[1]).toBe('transfer');
    expect((c.update.mock.calls[0]?.[2] as TransferData).points).toHaveLength(44);
    expect(await screen.findByText('Guardado exitosamente')).toBeTruthy();
    expect(screen.queryByText(TEXTS.t005)).toBeNull();
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it('un error al guardar se dice y la plantilla sigue en pantalla', async () => {
    const c = setup({ update: () => err('Unexpected', 'Algo falló y no se guardó nada.') });
    show(c.client);
    await userEvent.click(await screen.findByRole('button', { name: TEXTS.t065 }));
    expect(await screen.findByText('Algo falló y no se guardó nada.')).toBeTruthy();
    expect(screen.getByText(TEXTS.t005)).toBeTruthy();
  });
});

describe('T427: con transferencia guardada', () => {
  const stored = (): TransferData => newTransfer();

  it('no hay aviso de creada, la barra dice «Sin cambios.» y guardar está deshabilitado', async () => {
    const c = setup({ get: () => ok(viewOf({ transfer: stored() })) });
    show(c.client);
    await screen.findByRole('button', { name: TEXTS.t065 });
    expect(screen.queryByText(TEXTS.t005)).toBeNull();
    expect(screen.getByText('Sin cambios.')).toBeTruthy();
    expect((screen.getByRole('button', { name: TEXTS.t065 }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('un borrador de una sesión anterior se recupera y se avisa con texto', async () => {
    const edited: TransferData = {
      ...stored(),
      points: stored().points.map((p) => (p.pointId === 'T-01' ? { ...p, status: 'cumplido' as const } : p)),
    };
    const c = setup({
      get: () => ok(viewOf({ transfer: stored() })),
      draft: edited as unknown as Record<string, unknown>,
    });
    show(c.client);
    expect(await screen.findByText(TEXTS.t208)).toBeTruthy();
    expect(screen.getByText(/Se recuperó 1 cambio; falta pulsar «Guardar transferencia»/)).toBeTruthy();
    expect(screen.getByText('1 de 44 puntos activos')).toBeTruthy();
    expect((screen.getByRole('button', { name: TEXTS.t065 }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('proyecto con publicación pendiente: «Pendiente de publicar» con texto', async () => {
    const c = setup({
      get: () => ok(viewOf({ transfer: stored(), publicationStatus: 'Pendiente de publicar' })),
    });
    show(c.client);
    expect(await screen.findByText('Pendiente de publicar')).toBeTruthy();
  });
});

describe('T427: solo lectura (copia de otra persona)', () => {
  it('avisa con texto, no muestra la barra de guardar y las vistas siguen disponibles', async () => {
    const c = setup({ get: () => ok(viewOf({ transfer: newTransfer() })) });
    show(c.client, { readOnly: true });
    expect(await screen.findByText(TEXTS.t210)).toBeTruthy();
    expect(screen.getByText(TEXTS.t211)).toBeTruthy();
    expect(screen.queryByRole('button', { name: TEXTS.t065 })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Descartar cambios' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Verificación' }));
    expect(screen.getByRole('button', { name: 'Verificación' }).getAttribute('aria-pressed')).toBe('true');
    expect(c.update).not.toHaveBeenCalled();
    expect(c.saveDraft).not.toHaveBeenCalled();
  });

  it('el aviso de «creada» no sale en solo lectura aunque no haya transferencia', async () => {
    const c = setup();
    show(c.client, { readOnly: true });
    await screen.findByText(TEXTS.t210);
    expect(screen.queryByText(TEXTS.t005)).toBeNull();
  });
});

describe('T427: accesibilidad', () => {
  it('0 violaciones de axe con la plantilla abierta', async () => {
    const c = setup();
    show(c.client);
    await screen.findByText(TEXTS.t005);
    await expectNoViolations();
  });
});

describe('T437 · exportar e imprimir (CT-24, CT-23)', () => {
  const stored = (): TransferData => newTransfer();
  const NOT_SAVED = 'Guarde la transferencia para exportarla o imprimirla.';
  const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;

  it('CT-24: sin transferencia guardada los tres botones están deshabilitados y la explicación se ve', async () => {
    const c = setup();
    show(c.client);
    await screen.findByText(TEXTS.t005);
    for (const name of [TEXTS.t007, TEXTS.t008, TEXTS.t009]) {
      expect(button(name).disabled).toBe(true);
      expect(button(name).getAttribute('aria-describedby')).toBe('tc-export-why');
    }
    expect(document.getElementById('tc-export-why')?.textContent).toBe(NOT_SAVED);
    expect(c.exportExcel).not.toHaveBeenCalled();
  });

  it('CT-24: con cambios sin guardar también se deshabilitan (el libro sale de lo guardado)', async () => {
    const edited: TransferData = {
      ...stored(),
      points: stored().points.map((p) => (p.pointId === 'T-01' ? { ...p, status: 'cumplido' as const } : p)),
    };
    const c = setup({
      get: () => ok(viewOf({ transfer: stored() })),
      draft: edited as unknown as Record<string, unknown>,
    });
    show(c.client);
    await screen.findByText(TEXTS.t208);
    expect(button(TEXTS.t007).disabled).toBe(true);
    expect(document.getElementById('tc-export-why')?.textContent).toBe(NOT_SAVED);
  });

  it('CT-24: guardada, «Exportar a Excel» pide el libro solo con el ID, dice «Preparando…» y confirma', async () => {
    let finish: (v: unknown) => void = () => undefined;
    const c = setup({
      get: () => ok(viewOf({ transfer: stored() })),
      exportExcel: () => new Promise((resolve) => (finish = resolve)),
    });
    show(c.client);
    await screen.findByRole('button', { name: TEXTS.t007 });
    expect(button(TEXTS.t007).disabled).toBe(false);
    expect(document.getElementById('tc-export-why')).toBeNull();
    await userEvent.click(button(TEXTS.t007));
    expect(c.exportExcel).toHaveBeenCalledWith('P-014');
    expect(screen.getByRole('button', { name: TEXTS.t175 }).getAttribute('aria-disabled')).toBe('true');
    finish(await ok({ saved: true }));
    expect(await screen.findByText(TEXTS.t200)).toBeTruthy();
    expect(c.update).not.toHaveBeenCalled();
  });

  it('CT-24: cancelar el cuadro no muestra ninguna confirmación', async () => {
    const c = setup({
      get: () => ok(viewOf({ transfer: stored() })),
      exportExcel: () => ok({ saved: false }),
    });
    show(c.client);
    await userEvent.click(await screen.findByRole('button', { name: TEXTS.t007 }));
    await waitFor(() => expect(c.exportExcel).toHaveBeenCalled());
    await waitFor(() => expect(button(TEXTS.t007).getAttribute('aria-disabled')).toBeNull());
    expect(screen.queryByText(TEXTS.t200)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CT-24: un error se dice en español con «Reintentar» y reintentar vuelve a pedir', async () => {
    let calls = 0;
    const c = setup({
      get: () => ok(viewOf({ transfer: stored() })),
      exportExcel: () => {
        calls += 1;
        return calls === 1
          ? err(
              'CannotWrite',
              'No se pudo guardar el archivo. Si está abierto en Excel, ciérrelo y vuelva a intentarlo.',
            )
          : ok({ saved: true });
      },
    });
    show(c.client);
    await userEvent.click(await screen.findByRole('button', { name: TEXTS.t007 }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('No se pudo guardar el archivo.');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText(TEXTS.t200)).toBeTruthy();
    expect(c.exportExcel).toHaveBeenCalledTimes(2);
  });

  it('CT-24: un rechazo de la llamada (no un error devuelto) también se dice con el mensaje genérico', async () => {
    const c = setup({
      get: () => ok(viewOf({ transfer: stored() })),
      exportExcel: () => Promise.reject(new Error('boom')),
    });
    show(c.client);
    await userEvent.click(await screen.findByRole('button', { name: TEXTS.t007 }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('No se pudo exportar la transferencia. Vuelva a intentarlo.');
    expect(alert.textContent).not.toContain('boom');
  });

  it('CT-24: al reintentar y cancelar el cuadro, el aviso de error anterior desaparece', async () => {
    let calls = 0;
    const c = setup({
      get: () => ok(viewOf({ transfer: stored() })),
      exportExcel: () => {
        calls += 1;
        return calls === 1 ? err('CannotWrite', 'No se pudo guardar el archivo.') : ok({ saved: false });
      },
    });
    show(c.client);
    await userEvent.click(await screen.findByRole('button', { name: TEXTS.t007 }));
    await screen.findByRole('alert');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await waitFor(() => expect(c.exportExcel).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('CT-24: un error técnico (ruta, pila) se cambia por el mensaje genérico', async () => {
    const c = setup({
      get: () => ok(viewOf({ transfer: stored() })),
      exportExcel: () => err('Unexpected', 'Error: EPERM C:\\Users\\ana\\x.xlsx at Object.open'),
    });
    show(c.client);
    await userEvent.click(await screen.findByRole('button', { name: TEXTS.t007 }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).not.toMatch(/EPERM|C:/);
    expect(alert.textContent).toContain('No se pudo exportar la transferencia. Vuelva a intentarlo.');
  });

  it('CT-23: imprimir monta el acta mientras se genera el PDF y la quita después', async () => {
    const seen: { act: string; orientation: string | null | undefined }[] = [];
    const c = setup({
      get: () => ok(viewOf({ transfer: stored() })),
      exportPdf: (args) => {
        seen.push({
          act: args.act,
          orientation: document.querySelector('.acta-sheet')?.getAttribute('data-orientation'),
        });
        return ok(PDF_DOC);
      },
    });
    show(c.client);
    await screen.findByRole('button', { name: TEXTS.t008 });
    expect(document.querySelector('.acta-sheet')).toBeNull();
    await userEvent.click(button(TEXTS.t008));
    await waitFor(() => expect(c.exportPdf).toHaveBeenCalledTimes(1));
    await userEvent.click(button(TEXTS.t009));
    await waitFor(() => expect(c.exportPdf).toHaveBeenCalledTimes(2));
    expect(c.exportPdf).toHaveBeenNthCalledWith(1, { projectId: 'P-014', act: 'transferencia' });
    expect(c.exportPdf).toHaveBeenNthCalledWith(2, { projectId: 'P-014', act: 'final' });
    expect(seen).toEqual([
      { act: 'transferencia', orientation: 'landscape' },
      { act: 'final', orientation: 'portrait' },
    ]);
    await waitFor(() => expect(document.querySelector('.acta-sheet')).toBeNull());
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar PDF' }));
    expect(await screen.findByText('PDF guardado.')).toBeTruthy();
  });

  it('CT-23: si el PDF falla, el acta se quita, se dice y se puede reintentar', async () => {
    const c = setup({
      get: () => ok(viewOf({ transfer: stored() })),
      exportPdf: () => err('PdfFailed', 'No se pudo guardar el PDF. Vuelva a intentarlo.'),
    });
    show(c.client);
    await userEvent.click(await screen.findByRole('button', { name: TEXTS.t008 }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('No se pudo guardar el PDF.');
    expect(document.querySelector('.acta-sheet')).toBeNull();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy();
  });

  it('CT-23: con cambios sin guardar el aviso de error no ofrece «Reintentar» (no se imprime lo no guardado)', () => {
    const note = {
      kind: 'error',
      text: 'No se pudo guardar el PDF. Vuelva a intentarlo.',
      job: 'final',
    } as const;
    const { container, rerender } = render(
      <ExportBar enabled job={null} note={note} run={() => undefined} />,
    );
    const scope = within(container);
    expect(scope.getByRole('button', { name: 'Reintentar' })).toBeTruthy();
    rerender(<ExportBar enabled={false} job={null} note={note} run={() => undefined} />);
    expect(scope.queryByRole('button', { name: 'Reintentar' })).toBeNull();
    expect(scope.getByRole('alert').textContent).toContain('No se pudo guardar el PDF.');
  });
});
