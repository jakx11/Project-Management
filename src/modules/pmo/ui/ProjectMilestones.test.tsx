// @vitest-environment jsdom
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { expectNoViolations } from '../../../renderer/test-utils';
import { keyDate, schedule, task } from '../schedule/test-fixtures';
import { sectionClient, showSection } from './section-test-utils';
import { scadaView } from './test-fixtures';

// T338 (CR-13, CR-17, CR-19, D-6): los hitos y el % de la pantalla del proyecto son los vigentes y no se editan aquí.

const withSchedule = () =>
  scadaView({
    schedule: schedule(
      [
        task({
          id: '1',
          activity: 'Kick-off',
          isMilestone: true,
          plannedStart: '2026-09-01',
          plannedEnd: '2026-09-01',
          progressPct: 100,
        }),
        task({
          id: '2',
          activity: 'Ingeniería de detalle aprobada',
          isMilestone: true,
          plannedStart: '2026-12-01',
          plannedEnd: '2026-12-04',
          progressPct: 0,
        }),
        task({ id: '3', activity: 'Montaje', plannedStart: '2026-12-01', plannedEnd: '2027-01-30' }),
      ],
      { keyDates: [keyDate({ name: 'Go-live' })] },
    ),
  });

const noReference = () => scadaView({ milestones: [] });

describe('T338 Hitos: vigentes en solo lectura', () => {
  it('CR-13: con cronograma, los hitos son las tareas hito, «Del cronograma», sin controles de edición', async () => {
    showSection(sectionClient().client, 'hitos', withSchedule());
    const table = screen.getByRole('table', { name: /Hitos vigentes/ });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows.map((r) => r.textContent?.slice(0, 1))).toEqual(['1', '2']);
    expect(within(table).getByText('Ingeniería de detalle aprobada')).toBeTruthy();
    expect(screen.getAllByText('Del cronograma').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /Agregar hito/ })).toBeNull();
    expect(within(table).queryByRole('button')).toBeNull();
    expect(
      screen.getByText(
        /Los hitos se calculan con base en el cronograma. Los capturados a mano se conservan como referencia\./,
      ),
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Ir al cronograma' }).getAttribute('href')).toBe(
      '#/p/P-014/cronograma',
    );
    await expectNoViolations();
  });

  it('CR-19: con cronograma, lo capturado a mano se ve como «Referencia (capturado a mano)» y no cuenta', async () => {
    showSection(sectionClient().client, 'hitos', withSchedule());
    const ref = screen.getByRole('heading', { name: 'Referencia (capturado a mano)' }).closest('section');
    expect(ref).not.toBeNull();
    const panel = within(ref as HTMLElement);
    expect(
      panel.getByText(/4 hitos · 31 % de avance · no cuentan: el proyecto tiene cronograma/),
    ).toBeTruthy();
    expect(panel.getByText('Montaje de RTU en Planta Umaña')).toBeTruthy();
  });

  it('CR-17: sin cronograma valen los capturados a mano, rotulados «Referencia», y se dice que son los vigentes', async () => {
    showSection(sectionClient().client, 'hitos', scadaView());
    expect(screen.getByText(/Este proyecto aún no tiene cronograma/)).toBeTruthy();
    const ref = screen.getByRole('heading', { name: 'Referencia (capturado a mano)' }).closest('section');
    expect(
      within(ref as HTMLElement).getByText(/son los vigentes: el proyecto no tiene cronograma/),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Agregar hito/ })).toBeNull();
    await expectNoViolations();
  });

  it('sin cronograma ni hitos de referencia: estado vacío que lleva al cronograma', () => {
    showSection(sectionClient().client, 'hitos', noReference());
    expect(screen.getByText(/Sin hitos todavía/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Ir al cronograma' })).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('D-6: un borrador antiguo de Hitos se ofrece guardar como referencia o descartar', async () => {
    const user = userEvent.setup();
    const { client, update } = sectionClient({
      draft: {
        milestoneId: 'H-04',
        name: 'Montaje renombrado',
        owner: 'Kevin Matute',
        date: '2027-01-22',
        status: 'Saludable',
        acceptanceCriteria: '',
        editing: '3',
      },
    });
    showSection(client, 'hitos', scadaView());
    const notice = (await screen.findByText(/Quedó un borrador de Hitos de antes del cronograma/)).closest(
      '.notice',
    ) as HTMLElement;
    expect(notice.textContent).toContain('H-04');
    await user.click(within(notice).getByRole('button', { name: 'Guardar como referencia' }));
    expect(update).toHaveBeenCalledTimes(1);
    const [id, section, rows] = update.mock.calls[0] as [string, string, { name: string }[]];
    expect([id, section, rows.length, rows[3]?.name]).toEqual([
      'P-014',
      'milestones',
      4,
      'Montaje renombrado',
    ]);
    expect(screen.queryByText(/Quedó un borrador de Hitos/)).toBeNull();
    // Descartar.
    const second = sectionClient({ draft: { milestoneId: 'H-05', name: 'x', editing: 'new' } });
    showSection(second.client, 'hitos', scadaView());
    const n2 = (await screen.findAllByText(/Quedó un borrador de Hitos/))[0]?.closest(
      '.notice',
    ) as HTMLElement;
    await user.click(within(n2).getByRole('button', { name: 'Descartar' }));
    expect(second.discardDraft).toHaveBeenCalledWith('P-014:milestones');
  });

  it('sin borrador no hay aviso', async () => {
    showSection(sectionClient().client, 'hitos');
    await screen.findByRole('table');
    expect(screen.queryByText(/Quedó un borrador/)).toBeNull();
  });
});
