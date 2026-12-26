// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { expectNoViolations } from '../../../../renderer/test-utils';
import { keyDate, schedule, task } from '../../schedule/test-fixtures';
import { scheduleClient, showSchedule, viewWith } from './schedule-test-utils';

// T339 (CR-49): todo el cronograma se usa con teclado, el foco se ve y vuelve a donde estaba, y cada vista pasa axe.
// jsdom no pinta el foco: «se ve» se prueba con que el elemento enfocado sea un control real (no un div) y con que la
// hoja de estilos lo dibuje (`:focus-visible`).

const view = () =>
  viewWith(
    schedule(
      [
        task({
          id: '1',
          phase: 1,
          activity: 'Levantamiento',
          plannedStart: '2027-02-01',
          plannedEnd: '2027-02-12',
          progressPct: 100,
        }),
        task({
          id: '2',
          phase: 3,
          activity: 'Entrega FAT',
          isMilestone: true,
          plannedStart: '2027-03-22',
          plannedEnd: '2027-03-26',
        }),
        task({
          id: '3',
          phase: 3,
          activity: 'Compras',
          plannedStart: '2027-03-01',
          plannedEnd: '2027-03-20',
          progressPct: 40,
        }),
      ],
      {
        baseline: { version: 'v1', date: '2027-02-01' },
        keyDates: [keyDate({ name: 'Go-live', plannedDate: '2027-06-30' })],
      },
    ),
  );

const nameOf = (el: Element | null): string =>
  el === null
    ? ''
    : (el.getAttribute('aria-label') ?? el.textContent ?? '').replace(/^\+/, '').replace(/\s+/g, ' ').trim();

/** Tab hasta que el foco cumpla; falla si da la vuelta sin llegar. */
async function tabTo(
  user: ReturnType<typeof userEvent.setup>,
  match: (el: HTMLElement) => boolean,
  max = 120,
) {
  for (let i = 0; i < max; i++) {
    await user.tab();
    const el = document.activeElement as HTMLElement;
    if (match(el)) return el;
  }
  throw new Error(`El foco no llegó al control tras ${String(max)} Tab`);
}
const button = (name: string | RegExp) => (el: HTMLElement) =>
  el.tagName === 'BUTTON' && (typeof name === 'string' ? nameOf(el) === name : name.test(nameOf(el)));

describe('T339: el cronograma con teclado', () => {
  it('Tabla: Tab llega a las vistas, a Agregar tarea y a cada fila; todo es un control real', async () => {
    const user = userEvent.setup();
    showSchedule(scheduleClient().client, view());
    const reached = new Set<string>();
    for (let i = 0; i < 60; i++) {
      await user.tab();
      const el = document.activeElement as HTMLElement;
      if (el === document.body) break;
      expect(['BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA']).toContain(el.tagName);
      reached.add(nameOf(el));
    }
    for (const name of ['Tabla', 'Resumen', 'Fechas clave', 'Gantt', 'Agregar tarea'])
      expect(reached.has(name), name).toBe(true);
    expect([...reached].some((n) => n.includes('Entrega FAT'))).toBe(true);
    expect([...reached].some((n) => /Fijar|Reemplazar/.test(n))).toBe(true);
  });

  it('las vistas se cambian con Enter y la activa queda marcada', async () => {
    const user = userEvent.setup();
    showSchedule(scheduleClient().client, view());
    for (const name of ['Resumen', 'Fechas clave', 'Gantt', 'Tabla']) {
      const chip = await tabTo(user, button(name));
      await user.keyboard('{Enter}');
      expect(chip.getAttribute('aria-pressed')).toBe('true');
    }
  });

  it('editar una tarea: Enter en el lápiz abre el editor con el foco dentro, Escape lo cierra y el foco vuelve al botón', async () => {
    const user = userEvent.setup();
    showSchedule(scheduleClient().client, view());
    const add = await tabTo(user, button('Editar tarea 2'));
    await user.keyboard('{Enter}');
    const dialog = screen.getByRole('dialog');
    expect(dialog.contains(document.activeElement)).toBe(true);
    // El foco no se escapa del diálogo con Tab.
    for (let i = 0; i < 40; i++) {
      await user.tab();
      expect(dialog.contains(document.activeElement)).toBe(true);
    }
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(add);
  });

  it('abrir una fila con Enter: Aplicar y Eliminar tarea se alcanza con teclado', async () => {
    const user = userEvent.setup();
    showSchedule(scheduleClient().client, view());
    const row = await tabTo(user, (el) => el.tagName === 'BUTTON' && nameOf(el).includes('Compras'));
    await user.keyboard('{Enter}');
    const dialog = screen.getByRole('dialog');
    expect(dialog.contains(document.activeElement)).toBe(true);
    const labels = [...dialog.querySelectorAll('button')].map(nameOf);
    expect(labels.some((l) => /^Aplicar a la tarea 3/.test(l))).toBe(true);
    expect(labels.some((l) => /^Eliminar tarea 3/.test(l))).toBe(true);
    await user.keyboard('{Escape}');
    expect(document.activeElement).toBe(row);
  });

  it('Agregar tarea: Enter crea la fila en la tabla con el foco en Actividad y Escape la quita', async () => {
    const user = userEvent.setup();
    showSchedule(scheduleClient().client, view());
    await tabTo(user, button('Agregar tarea'));
    await user.keyboard('{Enter}');
    expect(screen.queryByRole('dialog')).toBeNull();
    const activity = document.activeElement as HTMLElement;
    expect(activity.tagName).toBe('TEXTAREA');
    expect(activity.getAttribute('aria-label')).toMatch(/^Actividad de la tarea nueva/);
    await user.keyboard('{Escape}');
    expect(document.getElementById('fila-nueva')).toBeNull();
  });

  it('Fechas clave: el editor se abre y se cierra con teclado y devuelve el foco', async () => {
    const user = userEvent.setup();
    showSchedule(scheduleClient().client, view());
    await tabTo(user, button('Fechas clave'));
    await user.keyboard('{Enter}');
    const add = await tabTo(user, button(/^Agregar fecha/));
    await user.keyboard('{Enter}');
    expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true);
    await user.keyboard('{Escape}');
    expect(document.activeElement).toBe(add);
  });

  it('Gantt: con flechas se recorren las tareas y Enter lleva a su fila de la tabla', async () => {
    const user = userEvent.setup();
    showSchedule(scheduleClient().client, view());
    await tabTo(user, button('Gantt'));
    await user.keyboard('{Enter}');
    const first = await tabTo(user, (el) => el.classList.contains('cr-grow'));
    expect(first.tabIndex).toBe(0);
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).not.toBe(first);
    expect((document.activeElement as HTMLElement).classList.contains('cr-grow')).toBe(true);
    await user.keyboard('{End}');
    await user.keyboard('{Home}');
    expect(document.activeElement).toBe(first);
    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Tabla' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('el foco se dibuja: la hoja de estilos global tiene :focus-visible y el cronograma no lo apaga', async () => {
    const { readFileSync } = await import('node:fs');
    const root = process.cwd();
    const css = readFileSync(`${root}/src/modules/pmo/ui/schedule/schedule.css`, 'utf8');
    const global = readFileSync(`${root}/src/renderer/pulse.css`, 'utf8');
    expect(global).toMatch(/:focus-visible/);
    expect(css).not.toMatch(/outline:\s*(none|0)\s*[;}]/);
  });
});

describe('T339: axe en 0 violaciones por vista (CR-49)', () => {
  const user = userEvent.setup;
  for (const name of ['Tabla', 'Resumen', 'Fechas clave', 'Gantt']) {
    it(`vista ${name}`, async () => {
      const u = user();
      showSchedule(scheduleClient().client, view());
      await u.click(screen.getByRole('button', { name }));
      await expectNoViolations();
    });
  }

  it('editor de tarea abierto', async () => {
    const u = user();
    showSchedule(scheduleClient().client, view());
    await u.click(screen.getByRole('button', { name: 'Editar tarea 2' }));
    await expectNoViolations();
  });

  it('fila nueva en blanco abierta (con errores a la vista)', async () => {
    const u = user();
    showSchedule(scheduleClient().client, view());
    await u.click(screen.getAllByRole('button', { name: 'Agregar tarea' })[0] as HTMLElement);
    await u.keyboard('{Control>}{Enter}{/Control}');
    await expectNoViolations();
  });

  it('cronograma vacío', async () => {
    showSchedule(scheduleClient().client, viewWith());
    await expectNoViolations();
  });
});
