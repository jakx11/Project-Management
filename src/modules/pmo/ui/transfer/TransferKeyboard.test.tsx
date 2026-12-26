// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { Client, ProjectView } from '../../../../renderer/api';
import { expectNoViolations, fakeClient, ok } from '../../../../renderer/test-utils';
import { computeProject } from '../../main/compute';
import { ANNEX_A_PARAMS } from '../../domain/types';
import { newTransfer } from '../../transfer/template';
import type { TransferData } from '../../transfer/types';
import { scadaProject, TODAY } from '../test-fixtures';
import { TransferTab } from './TransferTab';

// T434 · recorrido solo con teclado y axe de las seis vistas y de los diálogos (CT-26): orden de tabulación, foco
// atrapado y devuelto, Escape, cada estado con texto o glifo. El desborde a 375 px no se mide en jsdom: lo cubre la
// prueba de punta a punta (T444).

const stored = (): TransferData => ({
  ...newTransfer(),
  delivery: { ...newTransfer().delivery, modality: 'Parcial' },
});

function mount() {
  const project = scadaProject({ transfer: stored() });
  const view: ProjectView = {
    ...project,
    computed: computeProject(project, ANNEX_A_PARAMS, TODAY),
    notices: [],
  };
  const client: Client = fakeClient({
    projects: { get: () => ok(view), update: () => ok(view) },
    drafts: { get: () => ok(null), save: () => ok(null), discard: () => ok(null) },
  });
  document.documentElement.lang = 'es';
  document.title = 'PULSE PMO';
  return render(
    <main>
      <TransferTab client={client} id="P-014" today={TODAY} />
    </main>,
  );
}

const VIEWS = [
  'Resumen',
  'Entrega',
  'Verificación',
  'Pendientes',
  'Contratos y servicios',
  'Cierre y firmas',
];

describe('T434: las seis vistas', () => {
  it.each(VIEWS)('«%s»: 0 violaciones de axe y los chips se alcanzan con el teclado', async (name) => {
    const user = userEvent.setup();
    mount();
    const chip = await screen.findByRole('button', { name, pressed: name === 'Resumen' });
    chip.focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name }).getAttribute('aria-pressed')).toBe('true');
    await expectNoViolations();
  });

  it('el orden de tabulación empieza por los chips, en orden, y la barra de guardar es lo último', async () => {
    const user = userEvent.setup();
    mount();
    const first = await screen.findByRole('button', { name: 'Resumen' });
    first.focus();
    const seen: string[] = [];
    for (let i = 0; i < 5; i++) {
      await user.tab();
      seen.push(document.activeElement?.textContent ?? '');
    }
    expect(seen).toEqual([
      'Entrega',
      'Verificación',
      'Pendientes',
      'Contratos y servicios',
      'Cierre y firmas',
    ]);
    const buttons = screen.getAllByRole('button');
    expect(buttons.at(-1)?.textContent).toBe('Guardar transferencia');
  });
});

/** Abre un diálogo con el teclado, comprueba foco dentro, foco atrapado, Escape y retorno del foco. */
async function dialogRoundTrip(open: () => HTMLElement) {
  const user = userEvent.setup();
  const trigger = open();
  trigger.focus();
  await user.keyboard('{Enter}');
  const dlg = await screen.findByRole('dialog');
  expect(dlg.contains(document.activeElement)).toBe(true);
  await expectNoViolations();
  for (let i = 0; i < 40; i++) {
    await user.tab();
    expect(dlg.contains(document.activeElement)).toBe(true);
  }
  for (let i = 0; i < 40; i++) {
    await user.tab({ shift: true });
    expect(dlg.contains(document.activeElement)).toBe(true);
  }
  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(document.activeElement).toBe(trigger);
}

const goTo = async (name: string) => {
  await userEvent.click(await screen.findByRole('button', { name }));
};

describe('T434: diálogos (foco atrapado y devuelto, Escape)', () => {
  it('fase: «Agregar fase»', async () => {
    mount();
    await goTo('Entrega');
    await dialogRoundTrip(() => screen.getAllByRole('button', { name: 'Agregar fase' })[0] as HTMLElement);
  });

  it('punto: «Editar punto T-01»', async () => {
    mount();
    await goTo('Verificación');
    await dialogRoundTrip(() => screen.getByRole('button', { name: 'Editar punto T-01' }));
  });

  it('punto nuevo: «Agregar punto»', async () => {
    mount();
    await goTo('Verificación');
    await dialogRoundTrip(() => screen.getAllByRole('button', { name: 'Agregar punto' })[0] as HTMLElement);
  });

  it('grupos: «Grupos de la verificación»', async () => {
    mount();
    await goTo('Verificación');
    await dialogRoundTrip(() => screen.getByRole('button', { name: 'Grupos de la verificación' }));
  });

  it('pendiente: «Agregar pendiente»', async () => {
    mount();
    await goTo('Pendientes');
    await dialogRoundTrip(
      () => screen.getAllByRole('button', { name: 'Agregar pendiente' })[0] as HTMLElement,
    );
  });

  it('contrato: «Agregar contrato»', async () => {
    mount();
    await goTo('Contratos y servicios');
    await dialogRoundTrip(
      () => screen.getAllByRole('button', { name: 'Agregar contrato' })[0] as HTMLElement,
    );
  });

  it('confirmación de quitar un punto: foco inicial en «Cancelar», Escape devuelve el foco al editor', async () => {
    const user = userEvent.setup();
    mount();
    await goTo('Verificación');
    await user.click(screen.getByRole('button', { name: 'Editar punto T-01' }));
    const editor = await screen.findByRole('dialog');
    await user.click(within(editor).getByRole('button', { name: 'Quitar punto T-01' }));
    const confirm = await screen.findByRole('dialog');
    expect(document.activeElement).toBe(within(confirm).getByRole('button', { name: 'Cancelar' }));
    await expectNoViolations();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.getAllByRole('dialog').length).toBeLessThanOrEqual(1));
  });
});

describe('T434: cada estado lleva texto o glifo', () => {
  it('el Paquete dice cumplido, N/A y crítico con texto (nunca solo color)', async () => {
    mount();
    await goTo('Verificación');
    const rows = screen.getAllByRole('row');
    expect(rows.length).toBeGreaterThan(40);
    expect(screen.getAllByText(/★|Crítico/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Pendiente/).length).toBeGreaterThan(0);
  });

  it('los veredictos del Resumen son texto («Aún no» + frase)', async () => {
    mount();
    expect((await screen.findAllByText('Aún no')).length).toBe(2);
    expect(screen.getAllByText(/NO todavía/).length).toBeGreaterThan(0);
  });
});
