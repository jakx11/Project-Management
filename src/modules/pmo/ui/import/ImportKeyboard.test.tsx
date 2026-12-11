// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { expectNoViolations, fakeClient, ok } from '../../../../renderer/test-utils';
import { ACTION_LABELS, GROUP_LABELS, UI_TEXTS } from '../../import/reasons';
import { ImportScreen } from './ImportScreen';
import { importPreview, importResult } from './test-fixtures';

// T235: recorrido solo con teclado de la importación (lista, detalle, aplicar, deshacer), foco visible y ningún
// estado solo por color (AC14).

type User = ReturnType<typeof userEvent.setup>;

/** Pulsa Tab (o Mayús+Tab) hasta que el foco llega al elemento; falla si no se alcanza: no es operable por teclado. */
async function tabTo(user: User, target: HTMLElement, back = false) {
  for (let i = 0; i < 60; i += 1) {
    if (document.activeElement === target) return;
    await user.tab({ shift: back });
  }
  throw new Error(`No se llega con Tab a: ${target.outerHTML.slice(0, 120)}`);
}

/** Toda píldora lleva texto y glifo: el estado nunca va solo por color. */
function expectPillsWithGlyph() {
  const pills = [...document.querySelectorAll('.pill')];
  expect(pills.length).toBeGreaterThan(0);
  for (const pill of pills) {
    expect(pill.querySelector('svg.ico')).not.toBeNull();
    expect(pill.textContent?.trim()).not.toBe('');
  }
}

describe('T235: teclado y estados de la importación', () => {
  it('lista, detalle, aplicar y deshacer solo con Tab, Espacio, flechas y Enter', async () => {
    const user = userEvent.setup();
    const apply = vi.fn(() =>
      ok(
        importResult({
          applied: [
            {
              sourceId: 'P-019',
              id: 'P-019',
              kind: 'created',
              filled: 1,
              added: 0,
              publication: 'Publicado',
            },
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
    const undo = vi.fn(() => ok({ restored: ['P-014'], removed: ['P-019'], pending: [] }));
    document.documentElement.lang = 'es';
    document.title = 'PULSE PMO';
    render(
      <main>
        <ImportScreen
          client={fakeClient({
            import: { status: () => ok({ undo: null }), inspect: () => ok(importPreview()), apply, undo },
          })}
          target={null}
          onDone={vi.fn()}
        />
      </main>,
    );

    // Inicio → Enter en «Elegir archivo .xlsx».
    await tabTo(user, await screen.findByRole('button', { name: UI_TEXTS.chooseFile }));
    await user.keyboard('{Enter}');
    const bar = await screen.findByRole('region', { name: UI_TEXTS.summaryRegion });
    expectPillsWithGlyph();

    // Lista: Enter sobre un nombre abre su detalle.
    await tabTo(user, screen.getByRole('button', { name: 'Modernización SCADA Planta Umaña' }));
    await user.keyboard('{Enter}');
    expect(screen.getByRole('heading', { level: 2, name: /P-014/ })).toBeTruthy();

    // Opciones de la fila con flechas: de «No importar» a «Completar el existente».
    const group = screen.getByRole('group', { name: UI_TEXTS.whatToDo('P-014') });
    await tabTo(user, within(group).getByRole('radio', { name: UI_TEXTS.doNotImport }));
    await user.keyboard('{ArrowDown}');
    expect(
      (within(group).getByRole('radio', { name: ACTION_LABELS.complete }) as HTMLInputElement).checked,
    ).toBe(true);
    expect(bar.textContent).toContain(UI_TEXTS.willComplete(1));

    // Casilla «Crear» con Espacio.
    const p018 = screen.getByRole('group', { name: UI_TEXTS.whatToDo('P-018') });
    await tabTo(user, within(p018).getByRole('checkbox', { name: ACTION_LABELS.create }), true);
    await user.keyboard(' ');
    expect(bar.textContent).toContain(UI_TEXTS.importN(2));

    // Detalle: cada grupo se alcanza con Tab en su `summary` nativo (Enter y Espacio lo pliegan en el navegador;
    // jsdom no implementa esa activación, así que aquí se prueba que llega el foco y que es el control nativo).
    const differs = screen
      .getByText(GROUP_LABELS.differs, { selector: 'summary *' })
      .closest('summary') as HTMLElement;
    await tabTo(user, differs);
    expect(differs.parentElement?.tagName).toBe('DETAILS');
    await expectNoViolations();

    // Aplicar: Enter en el botón de la barra; el foco llega al encabezado del resultado.
    await tabTo(user, within(bar).getByRole('button', { name: UI_TEXTS.importN(2) }));
    await user.keyboard('{Enter}');
    const heading = await screen.findByRole('heading', { level: 2, name: UI_TEXTS.applied });
    await waitFor(() => expect(document.activeElement).toBe(heading));
    expect(apply).toHaveBeenCalledWith(
      expect.objectContaining({
        selections: [
          { sourceId: 'P-014', action: 'complete' },
          { sourceId: 'P-019', action: 'create' },
        ],
      }),
    );
    expectPillsWithGlyph();

    // Deshacer: Enter, foco en «Cancelar», Tab queda atrapado en el diálogo, Enter confirma.
    await tabTo(user, screen.getByRole('button', { name: UI_TEXTS.undoImport }));
    await user.keyboard('{Enter}');
    const dialog = await screen.findByRole('dialog', { name: UI_TEXTS.undoConfirmTitle });
    const cancel = within(dialog).getByRole('button', { name: UI_TEXTS.cancel });
    const confirm = within(dialog).getByRole('button', { name: UI_TEXTS.undoImport });
    expect(document.activeElement).toBe(cancel);
    await user.tab();
    expect(document.activeElement).toBe(confirm);
    await user.tab();
    expect(document.activeElement).toBe(cancel);
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(confirm);
    await user.keyboard('{Enter}');
    expect(undo).toHaveBeenCalledTimes(1);
    const undone = await screen.findByRole('heading', { level: 2, name: UI_TEXTS.undone });
    await waitFor(() => expect(document.activeElement).toBe(undone));
    await expectNoViolations();
  });

  // Límite: jsdom no carga la hoja ni calcula `:focus-visible`, así que aquí solo se revisa el texto del CSS. El anillo
  // real (contorno sólido de 2 px con Tab) y la barra fija sin tapar el foco se comprobaron en Chromium a 900 px
  // (registro en 02-DOCS/wiki/sdd/progress/pmo-importacion.md, ronda 1 del bloque E).
  it('el foco es visible en cada control propio de la importación', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/modules/pmo/ui/import/import.css'), 'utf8');
    for (const selector of [
      '.imp-open:focus-visible',
      '.imp-ctl input:focus-visible',
      'details.imp-g > summary:focus-visible',
      '.detail:focus-visible',
      '.res-h:focus-visible',
      '.imp-focus:focus-visible',
    ]) {
      expect(css).toContain(selector);
    }
    // Ninguna regla quita el contorno sin reemplazo en el foco de teclado.
    expect(css).not.toMatch(/:focus-visible\s*\{[^}]*outline:\s*(none|0)/);
    // La barra fija reserva su alto al desplazarse con Tab desde 761 px (WCAG 2.4.11).
    expect(css).toMatch(/:root:has\(\.imp-bar\)\s*\{\s*scroll-padding-bottom:/);
  });
});
