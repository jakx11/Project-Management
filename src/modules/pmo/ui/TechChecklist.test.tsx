// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { expectNoViolations } from '../../../renderer/test-utils';
import { sectionClient, showSection } from './section-test-utils';
import { scadaView } from './test-fixtures';

// Clasificación · Complejidad tecnológica por lista de verificación (fase A). El proyecto de prueba (SCADA) trae
// tres casillas marcadas (Integraciones, Entorno OT, Exigencia técnica) → puntaje 4.

const panel = (name: string) =>
  screen.getByRole('heading', { name }).closest('section, aside') as HTMLElement;
const rate = (group: string, value: number) =>
  within(screen.getByRole('radiogroup', { name: group })).getByRole('radio', { name: String(value) });
const lead = () => document.querySelector('.lead')?.textContent;
const box = () => screen.getByRole('group', { name: 'Lista de verificación · Complejidad tecnológica' });
const boxes = () => within(box()).getAllByRole('checkbox');
const counter = () => box().querySelector('.tech-count')?.textContent;
const techRow = () =>
  within(panel('Factores'))
    .getAllByRole('listitem')
    .find(
      (li) => li.querySelector('.name')?.firstChild?.textContent === 'Complejidad tecnológica',
    ) as HTMLElement;

const view = (patch: { techChecklist?: boolean[] | null; techForced?: boolean; tech?: number | null }) => {
  const base = scadaView();
  return scadaView({
    classification: {
      ...base.classification,
      factors: { ...base.classification.factors, techComplexity: ('tech' in patch ? patch.tech : 4) as 4 },
      techChecklist: ('techChecklist' in patch
        ? patch.techChecklist
        : [true, false, true, false, false, true]) as never,
      techForced: patch.techForced ?? false,
    },
  });
};

describe('Complejidad tecnológica: lista de verificación (fase A)', () => {
  it('en automático la fila es calculada («n de 6 → p», sin calificación 1-5) y el recuadro lista las seis casillas', async () => {
    showSection(sectionClient().client, 'clasificacion');
    expect(techRow().textContent).toContain('3 de 6 → 4');
    expect(within(techRow()).queryByRole('radiogroup')).toBeNull();
    expect(counter()).toBe('3 de 6 · puntaje 4');
    expect(boxes().map((b) => b.getAttribute('aria-checked'))).toEqual([
      'true',
      'false',
      'true',
      'false',
      'false',
      'true',
    ]);
    expect(boxes().map((b) => b.querySelector('strong')?.textContent)).toEqual([
      'Integraciones',
      'Tecnología nueva',
      'Entorno OT',
      'Migración o corte',
      'Arquitectura o proveedor',
      'Exigencia técnica',
    ]);
    expect(boxes()[0]?.textContent).toContain(
      'Se integra con tres o más sistemas existentes (por ejemplo SAP, SCADA, Active Directory o sistemas comerciales).',
    );
    expect(box().textContent).toContain('Automático');
    expect(screen.getByRole('button', { name: 'Forzar valor' })).toBeTruthy();
    expect(screen.queryByText('Forzado a mano')).toBeNull();
    await expectNoViolations();
  });

  it('CR-18: la lista entra abierta, se pliega y se despliega con la flecha, y plegada sigue el puntaje', async () => {
    const user = userEvent.setup();
    showSection(sectionClient().client, 'clasificacion');
    const arrow = screen.getByRole('button', { name: 'Lista de verificación · Complejidad tecnológica' });
    expect(arrow.getAttribute('aria-expanded')).toBe('true');
    await user.click(arrow);
    expect(arrow.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('checkbox', { name: /Integraciones/ })).toBeNull();
    expect(counter()).toBe('3 de 6 · puntaje 4');
    await expectNoViolations();
    await user.click(arrow);
    expect(boxes()).toHaveLength(6);
  });

  it('marcar una casilla recalcula el puntaje, la fila y el nivel; el borrador lleva la lista', async () => {
    const user = userEvent.setup();
    const { client, saveDraft } = sectionClient();
    showSection(client, 'clasificacion');
    await user.click(boxes()[1] as HTMLElement);
    expect(boxes()[1]?.getAttribute('aria-checked')).toBe('true');
    expect(counter()).toBe('4 de 6 · puntaje 5');
    expect(techRow().textContent).toContain('4 de 6 → 5');
    expect(panel('Nivel de gobierno').textContent).toContain('3,49');
    await user.tab();
    await waitFor(() => expect(saveDraft).toHaveBeenCalled());
    const [, values] = saveDraft.mock.calls.at(-1) as [string, Record<string, unknown>];
    expect(values.techChecklist).toEqual([true, true, true, false, false, true]);
    expect(screen.getByText(/1 cambio sin guardar/)).toBeTruthy();
  });

  it('las casillas se operan con teclado (Espacio, Intro, Tab) y llevan glifo además del color', async () => {
    const user = userEvent.setup();
    showSection(sectionClient().client, 'clasificacion');
    (boxes()[3] as HTMLElement).focus();
    await user.keyboard(' ');
    expect(boxes()[3]?.getAttribute('aria-checked')).toBe('true');
    await user.keyboard('{Enter}');
    expect(boxes()[3]?.getAttribute('aria-checked')).toBe('false');
    await user.tab();
    expect(document.activeElement).toBe(boxes()[4]);
    expect(boxes()[0]?.querySelector('svg')).not.toBeNull();
    expect(boxes()[1]?.querySelector('svg')).toBeNull();
  });

  it('«Ninguno aplica (puntaje 1)» deja la lista evaluada y vacía; «Reiniciar lista» la vuelve a sin evaluar', async () => {
    const user = userEvent.setup();
    showSection(sectionClient().client, 'clasificacion');
    await user.click(screen.getByRole('button', { name: 'Ninguno aplica (puntaje 1)' }));
    expect(counter()).toBe('0 de 6 · puntaje 1');
    expect(techRow().textContent).toContain('0 de 6 → 1');
    expect(boxes().every((b) => b.getAttribute('aria-checked') === 'false')).toBe(true);
    expect(lead()).not.toBe('Sin clasificar');

    await user.click(screen.getByRole('button', { name: 'Reiniciar lista' }));
    expect(counter()).toBe('sin evaluar');
    expect(techRow().textContent).toContain('Falta evaluar');
    expect(lead()).toBe('Sin clasificar');
    expect(panel('Nivel de gobierno').textContent).toContain('falta Complejidad tecnológica');
    expect(techRow().className).toContain('missing');
    expect(panel('Factores').textContent).toContain('9 de 10');
  });

  it('una lista sin evaluar al abrir dice «Falta evaluar» y deja el proyecto sin clasificar', async () => {
    showSection(sectionClient().client, 'clasificacion', view({ techChecklist: null }));
    expect(counter()).toBe('sin evaluar');
    expect(techRow().textContent).toContain('Falta evaluar');
    expect(lead()).toBe('Sin clasificar');
    await expectNoViolations();
  });

  it('«Forzar valor» precarga el puntaje actual como valor manual y muestra la calificación 1-5', async () => {
    const user = userEvent.setup();
    showSection(sectionClient().client, 'clasificacion', view({ tech: 2 }));
    await user.click(screen.getByRole('button', { name: 'Forzar valor' }));
    expect(box().textContent).toContain('Forzado a mano');
    expect(box().textContent).not.toContain('Automático');
    expect(box().textContent).toContain(
      'Puntaje forzado a mano. Pulse “Volver a automático” para usar la lista de verificación.',
    );
    // El puntaje efectivo era 4 (3 casillas): ese es el valor manual de partida, no el 2 guardado.
    expect(rate('Complejidad tecnológica', 4).getAttribute('aria-checked')).toBe('true');
    expect(techRow().textContent).not.toContain('de 6 →');
    expect(boxes().every((b) => (b as HTMLButtonElement).disabled)).toBe(true);
    expect(counter()).toBeUndefined();
    await expectNoViolations();

    await user.click(rate('Complejidad tecnológica', 1));
    expect(panel('Nivel de gobierno').textContent).toContain('3,01');
  });

  it('«Volver a automático» conserva la lista y vuelve al puntaje de la lista', async () => {
    const user = userEvent.setup();
    showSection(sectionClient().client, 'clasificacion');
    await user.click(screen.getByRole('button', { name: 'Forzar valor' }));
    await user.click(rate('Complejidad tecnológica', 1));
    await user.click(screen.getByRole('button', { name: 'Volver a automático' }));
    expect(counter()).toBe('3 de 6 · puntaje 4');
    expect(techRow().textContent).toContain('3 de 6 → 4');
    expect(boxes()[2]?.getAttribute('aria-checked')).toBe('true');
    expect(screen.queryByRole('radiogroup', { name: 'Complejidad tecnológica' })).toBeNull();
    // El foco no se pierde al cambiar de modo: es el mismo botón.
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Forzar valor' }));
  });

  it('forzado sin valor manual dice «Falta calificar» y deja el proyecto sin clasificar', () => {
    showSection(sectionClient().client, 'clasificacion', view({ techForced: true, tech: null }));
    expect(techRow().textContent).toContain('Falta calificar');
    expect(lead()).toBe('Sin clasificar');
  });

  it('Guardar manda la lista y el modo; en forzado manda el valor manual', async () => {
    const user = userEvent.setup();
    const { client, update } = sectionClient();
    showSection(client, 'clasificacion');
    await user.click(boxes()[4] as HTMLElement);
    await user.click(screen.getByRole('button', { name: 'Guardar clasificación' }));
    expect(update.mock.calls.at(-1)?.[2]).toMatchObject({
      techChecklist: [true, false, true, false, true, true],
      techForced: false,
    });
    await user.click(screen.getByRole('button', { name: 'Forzar valor' }));
    await user.click(rate('Complejidad tecnológica', 2));
    await user.click(screen.getByRole('button', { name: 'Guardar clasificación' }));
    const sent = update.mock.calls.at(-1)?.[2] as {
      factors: { techComplexity: number };
      techForced: boolean;
    };
    expect(sent.techForced).toBe(true);
    expect(sent.factors.techComplexity).toBe(2);
  });

  it('un error del servicio sobre la lista sale dentro del recuadro, en español', async () => {
    const user = userEvent.setup();
    const message =
      'Clasificación: la lista de verificación de complejidad tecnológica debe tener las seis casillas, cada una en sí o no.';
    const { client } = sectionClient({
      update: () =>
        Promise.resolve({
          ok: false,
          code: 'Validation',
          message: 'No se guardó.',
          issues: [{ field: 'classification.techChecklist', message }],
        }),
    });
    showSection(client, 'clasificacion');
    await user.click(boxes()[1] as HTMLElement);
    await user.click(screen.getByRole('button', { name: 'Guardar clasificación' }));
    expect(await within(box()).findByText(message)).toBeTruthy();
  });
});

describe('CR-18: la lista plegada con un error', () => {
  it('se abre sola', async () => {
    const user = userEvent.setup();
    const { client } = sectionClient({
      update: () =>
        Promise.resolve({
          ok: false,
          code: 'Validation',
          message: 'Corrija los datos.',
          issues: [{ field: 'techChecklist', message: 'Lista no válida.' }],
        }),
    });
    showSection(client, 'clasificacion');
    const arrow = () =>
      screen.getByRole('button', { name: 'Lista de verificación · Complejidad tecnológica' });
    await user.click(boxes()[1] as HTMLElement);
    await user.click(arrow());
    expect(arrow().getAttribute('aria-expanded')).toBe('false');
    await user.click(screen.getByRole('button', { name: 'Guardar clasificación' }));
    await waitFor(() => expect(arrow().getAttribute('aria-expanded')).toBe('true'));
  });
});
