// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { expectNoViolations } from '../../../renderer/test-utils';
import { FACTOR_GUIDE } from '../domain/factor-guide';
import { ANCHOR_LABELS, ANCHORS, FACTOR_LABELS, WEIGHTED_FACTORS, type AnchorName } from '../domain/types';
import { sectionClient, showSection } from './section-test-utils';
import { scadaView } from './test-fixtures';

const panel = (name: string) =>
  screen.getByRole('heading', { name }).closest('section, aside') as HTMLElement;
const rate = (group: string, value: number) =>
  within(screen.getByRole('radiogroup', { name: group })).getByRole('radio', { name: String(value) });
const lead = () => document.querySelector('.lead')?.textContent;
const unratedView = () => {
  const base = scadaView();
  return scadaView({
    classification: {
      ...base.classification,
      factors: { ...base.classification.factors, dependencies: null, residualRisk: null },
    },
  });
};

describe('T024 clasificación: captura y resultado en vivo (CA-02, CA-03, CA-05)', () => {
  it('lista los 10 factores en el orden del Anexo B, con peso y puntaje, y las 4 anclas', async () => {
    showSection(sectionClient().client, 'clasificacion');
    const factors = within(panel('Factores')).getAllByRole('listitem');
    expect(factors.map((li) => li.querySelector('.name')?.firstChild?.textContent)).toEqual([
      'Impacto al negocio',
      'Presupuesto',
      'Complejidad tecnológica',
      'Duración',
      'Complejidad de implementación',
      'Dependencias',
      'Criticidad operacional',
      'Número de áreas involucradas',
      'Número de proveedores',
      'Riesgo residual general',
    ]);
    expect(factors[0]?.textContent).toContain('15 %');
    expect(factors[0]?.textContent).toContain('0,60');
    // Presupuesto y Duración salen de los datos generales: se muestran, no se califican.
    expect(factors[1]?.textContent).toContain('420.000 USD → 3');
    expect(factors[3]?.textContent).toContain('7,8 meses → 3');
    expect(within(factors[1] as HTMLElement).queryByRole('radiogroup')).toBeNull();
    expect(rate('Impacto al negocio', 4).getAttribute('aria-checked')).toBe('true');
    expect(within(panel('Anclas')).getAllByRole('listitem')).toHaveLength(4);
    expect(panel('Factores').textContent).toContain('10 de 10');
    await expectNoViolations();
  });

  it('el resultado dice el nivel, el motivo y el puntaje: Estratégico por el ancla Impacto OT', () => {
    showSection(sectionClient().client, 'clasificacion');
    const result = panel('Nivel de gobierno');
    expect(lead()).toBe('Estratégico');
    expect(result.textContent).toContain('Lo eleva el ancla Impacto OT');
    expect(result.textContent).toContain('Por puntaje sería Estándar');
    expect(result.textContent).toContain('3,37');
    expect(result.textContent).toContain('2,50');
    expect(result.textContent).toContain('3,80');
    expect(result.textContent).toContain('Los 7 Puntos de Control son formales.');
  });

  it('cambiar un ancla cambia el nivel mientras se escribe, sin guardar', async () => {
    const user = userEvent.setup();
    const { client, update } = sectionClient();
    showSection(client, 'clasificacion');
    await user.click(rate('Impacto OT', 2));
    const result = panel('Nivel de gobierno');
    expect(lead()).toBe('Estándar');
    expect(result.textContent).toContain('Lo define el puntaje ponderado');
    expect(within(panel('Anclas')).getAllByRole('listitem')[1]?.textContent).toContain('no eleva');
    expect(update).not.toHaveBeenCalled();
  });

  it('cambiar un factor cambia el puntaje y su aporte', async () => {
    const user = userEvent.setup();
    showSection(sectionClient().client, 'clasificacion');
    await user.click(rate('Impacto al negocio', 1));
    expect(panel('Nivel de gobierno').textContent).toContain('2,92');
    expect(within(panel('Factores')).getAllByRole('listitem')[0]?.textContent).toContain('0,15');
  });

  it('con factores sin calificar dice cuáles faltan, no inventa un nivel y marca cada fila', async () => {
    showSection(sectionClient().client, 'clasificacion', unratedView());
    const result = panel('Nivel de gobierno');
    expect(lead()).toBe('Sin clasificar');
    expect(result.textContent).toContain('falta Dependencias y Riesgo residual general');
    expect(result.textContent).toContain('Sin nivel no hay matriz de Puntos de Control');
    expect(within(panel('Factores')).getAllByText('Falta calificar')).toHaveLength(2);
    expect(panel('Factores').textContent).toContain('8 de 10');
    expect(lead()).not.toBe('Estratégico');
    await expectNoViolations();
  });

  it('calificar el factor que faltaba clasifica el proyecto en vivo; volver a pulsar la nota lo deja vacío', async () => {
    const user = userEvent.setup();
    showSection(sectionClient().client, 'clasificacion', unratedView());
    await user.click(rate('Dependencias', 3));
    await user.click(rate('Riesgo residual general', 3));
    expect(lead()).toBe('Estratégico');
    await user.click(rate('Riesgo residual general', 3));
    expect(lead()).toBe('Sin clasificar');
  });
});

describe('T024 clasificación: borrador y guardado (CA-16)', () => {
  it('cada cambio se guarda como borrador de la sección «classification» al salir del campo', async () => {
    const user = userEvent.setup();
    const { client, saveDraft } = sectionClient();
    showSection(client, 'clasificacion');
    await user.click(rate('Dependencias', 5));
    await user.tab();
    await waitFor(() => expect(saveDraft).toHaveBeenCalled());
    const [key, values] = saveDraft.mock.calls.at(-1) as [string, Record<string, unknown>];
    expect(key).toBe('P-014:classification');
    expect(values.dependencies).toBe(5);
    expect(screen.getByText(/1 cambio sin guardar/)).toBeTruthy();
  });

  it('recupera el borrador de una sesión anterior y lo dice', async () => {
    const { client } = sectionClient({ draft: { dependencies: 5 } });
    showSection(client, 'clasificacion');
    expect(await screen.findByText(/se recuperó/)).toBeTruthy();
    expect(rate('Dependencias', 5).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByText(/1 cambio sin guardar/)).toBeTruthy();
  });

  it('sin cambios, Guardar y Descartar están apagados; con cambios, Guardar manda las calificaciones', async () => {
    const user = userEvent.setup();
    const { client, update } = sectionClient();
    const onSaved = vi.fn();
    showSection(client, 'clasificacion', scadaView(), onSaved);
    const save = screen.getByRole('button', { name: 'Guardar clasificación' });
    expect((save as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Sin cambios.')).toBeTruthy();
    await user.click(rate('Dependencias', 5));
    await user.click(save);
    expect(update).toHaveBeenCalledWith('P-014', 'classification', {
      factors: {
        businessImpact: 4,
        techComplexity: 4,
        implementationComplexity: 3,
        dependencies: 5,
        operationalCriticality: 4,
        areasInvolved: 3,
        vendorCount: 3,
        residualRisk: 3,
      },
      // Complejidad tecnológica sale de la lista (3 casillas → 4): el valor manual 4 queda guardado, sin forzar.
      techChecklist: [true, false, true, false, false, true],
      techForced: false,
      anchors: { cyber: 4, ot: 4, regulatory: 2, continuity: 3 },
    });
    expect(await screen.findByText('Guardado exitosamente')).toBeTruthy();
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it('descartar vuelve a lo guardado y borra el borrador', async () => {
    const user = userEvent.setup();
    const { client, discardDraft } = sectionClient();
    showSection(client, 'clasificacion');
    await user.click(rate('Dependencias', 5));
    await user.click(screen.getByRole('button', { name: 'Descartar cambios' }));
    expect(discardDraft).toHaveBeenCalledWith('P-014:classification');
    expect(rate('Dependencias', 3).getAttribute('aria-checked')).toBe('true');
  });

  it('un error del servicio sale bajo su factor, lleva el foco ahí y se limpia al corregir', async () => {
    const user = userEvent.setup();
    const { client } = sectionClient({
      update: () =>
        Promise.resolve({
          ok: false,
          code: 'Validation',
          message: 'No se guardó.',
          issues: [
            {
              field: 'classification.factors.dependencies',
              message: 'Dependencias: la calificación va de 1 a 5.',
            },
          ],
        }),
    });
    showSection(client, 'clasificacion');
    await user.click(rate('Dependencias', 5));
    await user.click(screen.getByRole('button', { name: 'Guardar clasificación' }));
    expect(await screen.findByText('Dependencias: la calificación va de 1 a 5.')).toBeTruthy();
    const group = screen.getByRole('radiogroup', { name: 'Dependencias' });
    expect(group.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(within(group).getAllByRole('radio')[0]);
    expect(screen.getByRole('alert').textContent).toContain('No se guardó nada');
    await user.click(rate('Dependencias', 4));
    expect(screen.queryByText('Dependencias: la calificación va de 1 a 5.')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('un fallo de red se muestra y lo escrito sigue como borrador', async () => {
    const user = userEvent.setup();
    const { client } = sectionClient({ update: () => Promise.reject(new Error('sin red')) });
    showSection(client, 'clasificacion');
    await user.click(rate('Dependencias', 5));
    await user.click(screen.getByRole('button', { name: 'Guardar clasificación' }));
    expect(await screen.findByText(/No se pudo guardar/)).toBeTruthy();
    expect(rate('Dependencias', 5).getAttribute('aria-checked')).toBe('true');
  });

  it('lo que se teclea mientras se guarda no se pierde', async () => {
    const user = userEvent.setup();
    let release: () => void = () => undefined;
    const { client } = sectionClient({
      update: (_id, _section, rows) =>
        new Promise((resolve) => {
          release = () => resolve({ ok: true, value: scadaView({ classification: rows as never }) });
        }),
    });
    showSection(client, 'clasificacion');
    await user.click(rate('Dependencias', 5));
    await user.click(screen.getByRole('button', { name: 'Guardar clasificación' }));
    await user.click(rate('Número de áreas involucradas', 5));
    release();
    await waitFor(() => expect(screen.getByText(/1 cambio sin guardar/)).toBeTruthy());
    expect(rate('Número de áreas involucradas', 5).getAttribute('aria-checked')).toBe('true');
    expect(rate('Dependencias', 5).getAttribute('aria-checked')).toBe('true');
  });
});

describe('T024 clasificación: sin datos de presupuesto o fechas', () => {
  it('Presupuesto sin dato lo dice con texto y manda a Datos generales', () => {
    const base = scadaView();
    showSection(
      sectionClient().client,
      'clasificacion',
      scadaView({ general: { ...base.general, approvedBudgetUsd: null } }),
    );
    const factors = within(panel('Factores')).getAllByRole('listitem');
    expect(factors[1]?.textContent).toContain('Falta el presupuesto aprobado');
    expect(lead()).toBe('Sin clasificar');
  });
});

describe('T513 ayudas de los factores y anclas (CA-05, S8)', () => {
  const NAMES = [...WEIGHTED_FACTORS, ...ANCHORS] as const;
  const label = (k: (typeof NAMES)[number]) =>
    (FACTOR_LABELS as Record<string, string>)[k] ?? ANCHOR_LABELS[k as AnchorName];

  it('cada uno de los 14 muestra al pasar el mouse el texto exacto de FACTOR_GUIDE', async () => {
    const user = userEvent.setup();
    showSection(sectionClient().client, 'clasificacion');
    expect(NAMES).toHaveLength(14);
    for (const key of NAMES) {
      const trigger = screen.getByRole('button', { name: `Qué evalúa: ${label(key)}` });
      await user.hover(trigger);
      expect(screen.getByRole('tooltip').textContent).toBe(FACTOR_GUIDE[key]);
      await user.unhover(trigger);
      expect(screen.queryByRole('tooltip')).toBeNull();
    }
  });

  it('con teclado: el foco la muestra y Esc la cierra', async () => {
    const user = userEvent.setup();
    showSection(sectionClient().client, 'clasificacion');
    const trigger = screen.getByRole('button', { name: 'Qué evalúa: Presupuesto' });
    trigger.focus();
    expect(await screen.findByRole('tooltip')).toBeTruthy();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('tooltip')).toBeNull();
    await expectNoViolations();
  });
});
