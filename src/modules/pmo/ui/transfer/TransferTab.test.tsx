// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Client, ProjectView } from '../../../../renderer/api';
import { err, expectNoViolations, fakeClient, ok } from '../../../../renderer/test-utils';
import { computeProject } from '../../main/compute';
import { ANNEX_A_PARAMS } from '../../domain/types';
import type { Project } from '../../model';
import { newTransfer } from '../../transfer/template';
import type { TransferData } from '../../transfer/types';
import { TEXTS } from '../../transfer/texts';
import { scadaProject, TODAY } from '../test-fixtures';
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
  } = {},
) {
  const update = vi.fn(
    opts.update ??
      ((_id: string, _s: string, rows: unknown) => ok(viewOf({ transfer: rows as TransferData }))),
  );
  const saveDraft = vi.fn(() => ok(null));
  const get = vi.fn(opts.get ?? (() => ok(viewOf())));
  const client: Client = fakeClient({
    projects: {
      get: get as Client['projects']['get'],
      update: update as unknown as Client['projects']['update'],
    },
    drafts: { get: () => ok(opts.draft ?? null), save: saveDraft, discard: () => ok(null) },
  });
  return { client, update, saveDraft, get };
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
      'Paquete',
      'Pendientes',
      'Contratos y servicios',
      'Cierre y firmas',
    ]);
    expect(chips[0]?.getAttribute('aria-pressed')).toBe('true');
    await userEvent.click(screen.getByRole('button', { name: 'Paquete' }));
    expect(screen.getByRole('button', { name: 'Paquete' }).getAttribute('aria-pressed')).toBe('true');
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
    await userEvent.click(screen.getByRole('button', { name: 'Paquete' }));
    expect(screen.getByRole('button', { name: 'Paquete' }).getAttribute('aria-pressed')).toBe('true');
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
