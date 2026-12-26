// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { expectNoViolations } from '../../../../renderer/test-utils';
import { schedule, task } from '../../schedule/test-fixtures';
import { scheduleClient, showSchedule, viewWith } from './schedule-test-utils';

const base = () =>
  viewWith(
    schedule(
      [
        task({
          id: '7',
          phase: 3,
          activity: 'Compras',
          plannedStart: '2027-03-01',
          plannedEnd: '2027-03-20',
          baselineStart: '2027-03-01',
          baselineEnd: '2027-03-15',
          progressPct: 40,
        }),
        task({
          id: '1',
          phase: 1,
          activity: 'Levantamiento',
          plannedStart: '2027-02-01',
          plannedEnd: '2027-02-12',
          progressPct: 100,
        }),
        task({
          id: '9',
          phase: 3,
          activity: 'Entrega FAT',
          isMilestone: true,
          plannedStart: '2027-03-22',
          plannedEnd: '2027-03-26',
        }),
        task({ id: '12', phase: 3, activity: 'Sin fechas' }),
      ],
      { baseline: { version: 'v1', date: '2027-02-01' } },
    ),
  );

const open = async () => userEvent.click(screen.getByRole('button', { name: 'Gantt' }));
const rows = () => screen.getAllByRole('button').filter((b) => b.classList.contains('cr-grow'));

describe('T335: Gantt de solo lectura', () => {
  it('CR-26: agrupa por fase en orden (1 y 3), con rombo, barra base y línea de corte', async () => {
    showSchedule(scheduleClient().client, base());
    await open();
    const headings = [...document.querySelectorAll('.cr-gph')].map((h) => h.textContent);
    expect(headings).toEqual(['1 · Descubrimiento', '3 · Planificación']);
    expect(rows().map((r) => r.querySelector('.mono')?.textContent)).toEqual(['1', '7', '9', '12']);
    expect(document.querySelectorAll('.cr-dia')).toHaveLength(1);
    expect(document.querySelectorAll('.cr-base')).toHaveLength(1);
    expect(document.querySelectorAll('.cr-grow .cutl').length).toBeGreaterThan(0);
    expect(document.querySelector('.cr-axis .cut')?.textContent).toContain('Corte 10 mar');
  });

  it('CR-23: una tarea sin fechas se lista sin barra y lo dice', async () => {
    showSchedule(scheduleClient().client, base());
    await open();
    const row = rows().find((r) => r.textContent?.includes('Sin fechas')) as HTMLElement;
    expect(within(row).getByText('Sin inicio o fin planificado: sin barra.')).toBeTruthy();
    expect(row.querySelector('.cr-bar')).toBeNull();
  });

  it('las barras son decorativas (aria-hidden) y el estado va en texto en cada fila', async () => {
    showSchedule(scheduleClient().client, base());
    await open();
    for (const tl of document.querySelectorAll('.cr-grow .tl'))
      expect(tl.getAttribute('aria-hidden')).toBe('true');
    const row = rows().find((r) => r.textContent?.includes('Compras')) as HTMLElement;
    expect(within(row).getByText('En curso')).toBeTruthy();
    expect(row.textContent).toContain('línea base 2027-03-01 a 2027-03-15');
    expect(row.textContent).toContain('avance 40 %');
  });

  it('solo una fila tiene tabIndex=0 y las flechas, Inicio y Fin la mueven', async () => {
    showSchedule(scheduleClient().client, base());
    await open();
    const all = rows();
    expect(all.filter((r) => r.tabIndex === 0)).toHaveLength(1);
    expect(all[0]?.tabIndex).toBe(0);
    all[0]?.focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(all[1]);
    expect(rows().filter((r) => r.tabIndex === 0)).toEqual([all[1]]);
    await userEvent.keyboard('{End}');
    expect(document.activeElement).toBe(all[3]);
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(all[3]);
    await userEvent.keyboard('{Home}');
    expect(document.activeElement).toBe(all[0]);
    await userEvent.keyboard('{ArrowUp}');
    expect(document.activeElement).toBe(all[0]);
  });

  it('CR-26: Intro (o clic) lleva a la tarea en la Tabla y le da el foco', async () => {
    showSchedule(scheduleClient().client, base());
    await open();
    const all = rows();
    all[1]?.focus();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Tabla' }).getAttribute('aria-pressed')).toBe('true');
    await waitFor(() => expect(document.activeElement?.textContent).toBe('Compras'));
    expect(document.querySelector('tr.cr-hl')?.id).toBe('fila-7');
  });

  it('CR-26: arrastrar no cambia ninguna fecha ni guarda nada', async () => {
    const { client, update, saveDraft } = scheduleClient();
    showSchedule(client, base());
    await open();
    const bar = document.querySelector('.cr-bar') as HTMLElement;
    fireEvent.mouseDown(bar, { clientX: 10 });
    fireEvent.mouseMove(bar, { clientX: 200 });
    fireEvent.mouseUp(bar, { clientX: 200 });
    await new Promise((r) => setTimeout(r, 500));
    expect(update).not.toHaveBeenCalled();
    expect(saveDraft).not.toHaveBeenCalled();
    expect(document.querySelector('.savebar .msg')?.textContent).toContain('Sin cambios');
  });

  it('sin tareas con fechas no hay eje, pero la lista sigue', async () => {
    showSchedule(scheduleClient().client, viewWith(schedule([task({ id: '1', activity: 'Solo' })])));
    await open();
    expect(rows()).toHaveLength(1);
    expect(document.querySelector('.cr-axis .tl .m')).toBeNull();
  });

  it('axe: 0 violaciones en el Gantt', async () => {
    showSchedule(scheduleClient().client, base());
    await open();
    await expectNoViolations();
  });
});
