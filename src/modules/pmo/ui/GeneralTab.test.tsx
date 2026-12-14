// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { expectNoViolations } from '../../../renderer/test-utils';
import { schedule, task } from '../schedule/test-fixtures';
import { GeneralTab } from './GeneralTab';
import { sectionClient } from './section-test-utils';
import { Summary } from './Summary';
import { scadaView } from './test-fixtures';

// T338 (CR-16, CR-17, D-6): el % de avance ya no se captura; se ve con su origen. Un borrador antiguo con el % se resuelve
// antes de mostrar el formulario nuevo, y el formulario nuevo nunca guarda `scheduleProgressPct` en su borrador.

const withSchedule = () =>
  scadaView({
    schedule: schedule([
      task({
        id: '1',
        activity: 'Kick-off',
        isMilestone: true,
        plannedStart: '2026-09-01',
        plannedEnd: '2026-09-01',
        progressPct: 100,
      }),
      task({ id: '2', activity: 'Montaje', plannedStart: '2026-12-01', plannedEnd: '2027-01-30' }),
    ]),
  });

function mount(view = scadaView(), draft: Record<string, unknown> | null = null) {
  document.documentElement.lang = 'es';
  document.title = 'PULSE PMO';
  const { client, update, saveDraft, discardDraft } = sectionClient({ draft });
  render(
    <main>
      <GeneralTab client={client} view={view} onSaved={() => undefined} />
    </main>,
  );
  return { save: saveDraft, discard: discardDraft, update };
}

describe('T338 Datos generales sin % capturable', () => {
  it('el avance se muestra con su origen y no hay campo para escribirlo', async () => {
    mount();
    await screen.findByLabelText('Nombre del proyecto');
    expect(screen.queryByLabelText('Avance del cronograma')).toBeNull();
    expect(screen.getByText(/Se calcula del cronograma; no se captura/)).toBeTruthy();
    expect(screen.getByText(/Referencia \(capturado a mano\)/)).toBeTruthy();
    await expectNoViolations();
  });

  it('con cronograma el origen es «Del cronograma» y lo capturado antes queda como referencia', async () => {
    mount(withSchedule());
    await screen.findByLabelText('Nombre del proyecto');
    expect(screen.getByText(/Del cronograma/)).toBeTruthy();
    expect(screen.getByText(/El 31 % capturado antes queda como referencia/)).toBeTruthy();
  });

  it('el borrador del formulario nuevo no lleva scheduleProgressPct y guardar manda el valor guardado', async () => {
    const user = userEvent.setup();
    const { save, update } = mount();
    const name = await screen.findByLabelText('Nombre del proyecto');
    await user.type(name, ' II');
    await user.tab();
    await waitFor(() => expect(save).toHaveBeenCalled());
    const [, values] = save.mock.calls.at(-1) as unknown as [string, Record<string, string>];
    expect('scheduleProgressPct' in values).toBe(false);
    await user.click(screen.getByRole('button', { name: 'Guardar datos generales' }));
    await waitFor(() => expect(update).toHaveBeenCalled());
    const sent = update.mock.calls[0]?.[2] as { scheduleProgressPct: number | null };
    expect(sent.scheduleProgressPct).toBe(31);
  });

  it('D-6: un borrador antiguo con el % se resuelve antes del formulario: guardar como referencia', async () => {
    const user = userEvent.setup();
    const { update } = mount(scadaView(), { name: 'SCADA Umaña II', scheduleProgressPct: '45' });
    const notice = (
      await screen.findByText(/Quedó un borrador de Datos generales de antes del cronograma/)
    ).closest('.notice') as HTMLElement;
    expect(screen.queryByLabelText('Nombre del proyecto')).toBeNull();
    await user.click(within(notice).getByRole('button', { name: 'Guardar como referencia' }));
    await waitFor(() => expect(update).toHaveBeenCalledTimes(1));
    const sent = update.mock.calls[0]?.[2] as { name: string; scheduleProgressPct: number };
    expect([sent.name, sent.scheduleProgressPct]).toEqual(['SCADA Umaña II', 45]);
    await screen.findByLabelText('Nombre del proyecto');
  });

  it('D-6: descartar el borrador antiguo lo borra y muestra el formulario', async () => {
    const user = userEvent.setup();
    const { discard } = mount(scadaView(), { scheduleProgressPct: '45' });
    await user.click(await screen.findByRole('button', { name: 'Descartar' }));
    expect(discard).toHaveBeenCalledWith('P-014:general');
    await screen.findByLabelText('Nombre del proyecto');
  });

  it('un borrador sin el % (formulario nuevo) se restaura como siempre', async () => {
    mount(scadaView(), { name: 'A medias' });
    const name = (await screen.findByLabelText('Nombre del proyecto')) as HTMLInputElement;
    await waitFor(() => expect(name.value).toBe('A medias'));
    expect(screen.queryByText(/Quedó un borrador/)).toBeNull();
  });
});

describe('T338 Resumen: avance vigente con su origen', () => {
  const panel = () =>
    screen.getByRole('heading', { name: 'Datos generales' }).closest('section') as HTMLElement;

  it('con cronograma: avance «Del cronograma» y el de referencia aparte, que no cuenta', () => {
    render(
      <main>
        <Summary view={withSchedule()} />
      </main>,
    );
    expect(within(panel()).getByText('Del cronograma')).toBeTruthy();
    expect(within(panel()).getByText('Avance de referencia')).toBeTruthy();
    expect(within(panel()).getByText(/Referencia \(capturado a mano\) · no cuenta/)).toBeTruthy();
  });

  it('sin cronograma: el de referencia es el vigente; sin nada, «sin cronograma ni valor de referencia»', () => {
    const { unmount } = render(
      <main>
        <Summary view={scadaView()} />
      </main>,
    );
    expect(within(panel()).getByText('Referencia (capturado a mano)')).toBeTruthy();
    expect(within(panel()).queryByText('Avance de referencia')).toBeNull();
    unmount();
    render(
      <main>
        <Summary view={scadaView({ general: { ...scadaView().general, scheduleProgressPct: null } })} />
      </main>,
    );
    expect(within(panel()).getByText('sin cronograma ni valor de referencia')).toBeTruthy();
  });
});

describe('CA-19 modo sin cronograma: el avance sale de las fechas', () => {
  const sinView = (general: Record<string, unknown>) => {
    const base = scadaView();
    return scadaView({
      general: {
        ...base.general,
        scheduleMode: 'sin',
        scheduleProgressPct: null,
        startDate: '2026-11-01',
        plannedEndDate: '2027-12-31',
        ...general,
      },
      milestones: [],
    });
  };

  it('muestra el % estimado con su origen y la frase que lo explica', async () => {
    mount(sinView({}));
    await screen.findByLabelText('Nombre del proyecto');
    expect(screen.getByText(/Estimado por las fechas del proyecto/)).toBeTruthy();
    expect(screen.getByText(/Se estima con el plazo planificado transcurrido/)).toBeTruthy();
  });

  it('sin fechas completas dice que falta de dónde sacarlo', async () => {
    mount(sinView({ startDate: null }));
    await screen.findByLabelText('Nombre del proyecto');
    expect(screen.getByText(/Sin dato/)).toBeTruthy();
    expect(screen.getByText(/Captura el inicio y el fin planificado/)).toBeTruthy();
  });
});
