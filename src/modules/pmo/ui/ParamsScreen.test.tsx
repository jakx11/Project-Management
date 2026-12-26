// @vitest-environment jsdom
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Client, SetupState, TeamParams, TeamParamsRead } from '../../../renderer/api';
import { err, expectNoViolations, fakeClient, ok, renderApp, setupState } from '../../../renderer/test-utils';
import { ANNEX_A_PARAMS } from '../domain/types';
import { ParamsScreen } from './ParamsScreen';

// T025: pantalla de parámetros del equipo (boceto parametros.html; CA-27, CA-28).

import { requiredFields } from '../../../renderer/test-utils';
const withFolder = setupState({ teamFolder: 'C:\\Equipo\\PMO', teamFolderAvailable: true });
const read = (patch: Partial<TeamParamsRead> = {}): TeamParamsRead => ({
  params: ANNEX_A_PARAMS,
  source: 'equipo',
  notice: null,
  ...patch,
});

function show(client: Client, state: SetupState = withFolder) {
  document.documentElement.lang = 'es';
  document.title = 'PULSE PMO';
  return render(
    <main>
      <ParamsScreen client={client} state={state} />
    </main>,
  );
}

const clientFor = (get: () => ReturnType<Client['params']['get']>, save?: Client['params']['save']) =>
  fakeClient({ params: save === undefined ? { get } : { get, save } });

const input = (id: string) => document.getElementById(id) as HTMLInputElement;
const setValue = async (user: ReturnType<typeof userEvent.setup>, id: string, value: string) => {
  await user.clear(input(id));
  await user.type(input(id), value);
};
const saveButton = () => screen.getByRole('button', { name: 'Guardar parámetros' });

/** Imp. 15 → 20 y Riesgo 5 → 0: sigue sumando 100 y sube el puntaje del caso SCADA de 3,37 a 3,42. */
async function editToValid(user: ReturnType<typeof userEvent.setup>) {
  await setValue(user, 'w-businessImpact', '20');
  await setValue(user, 'w-residualRisk', '0');
}

afterEach(() => {
  window.location.hash = '';
});

describe('T025: parámetros del equipo (CA-27, CA-28)', () => {
  it('muestra los parámetros del Anexo A, suma 100 y la vista previa SCADA con su nivel', async () => {
    show(clientFor(() => ok(read())));
    expect(await screen.findByRole('heading', { level: 1, name: 'Parámetros del equipo' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Pesos de los 10 factores' })).toBeTruthy();
    const expected: [string, string][] = [
      ['w-businessImpact', '15'],
      ['w-budget', '12'],
      ['w-techComplexity', '12'],
      ['w-duration', '10'],
      ['w-implementationComplexity', '10'],
      ['w-dependencies', '10'],
      ['w-operationalCriticality', '10'],
      ['w-areasInvolved', '8'],
      ['w-vendorCount', '8'],
      ['w-residualRisk', '5'],
      ['b-0', '50.000'],
      ['b-1', '150.000'],
      ['b-2', '500.000'],
      ['b-3', '2.000.000'],
      ['d-0', '2'],
      ['d-1', '4'],
      ['d-2', '8'],
      ['d-3', '14'],
    ];
    for (const [id, value] of expected) expect(input(id).value).toBe(value);
    expect(screen.getByLabelText('Impacto al negocio')).toBe(input('w-businessImpact'));
    expect(within(document.getElementById('suma') as HTMLElement).getByText('100')).toBeTruthy();
    const preview = document.getElementById('prev') as HTMLElement;
    expect(within(preview).getByText('Estratégico')).toBeTruthy();
    expect(preview.textContent).toContain('420.000 USD');
    expect(preview.textContent).toContain('7,8 meses');
    expect(preview.textContent).toContain('3,37');
    expect(screen.getByText('Sin cambios.')).toBeTruthy();
    expect(saveButton().hasAttribute('disabled')).toBe(true);
    expect(screen.queryByText(/Versión/)).toBeNull();
    await expectNoViolations();
  });

  it('pesos que no suman 100: se avisan antes de guardar, con cuánto falta, y bloquean el guardado', async () => {
    const save = vi.fn();
    const user = userEvent.setup();
    show(clientFor(() => ok(read()), save));
    await screen.findByRole('heading', { level: 1 });
    await setValue(user, 'w-businessImpact', '13');
    const message = screen.getByText(/Los pesos suman 98 %/);
    expect(message.textContent).toContain('Ajuste al alza 2 puntos para guardar.');
    expect(within(document.getElementById('suma') as HTMLElement).getByText('98')).toBeTruthy();
    expect(saveButton().hasAttribute('disabled')).toBe(true);
    const preview = document.getElementById('prev') as HTMLElement;
    expect(within(preview).getByText('Sin nivel')).toBeTruthy();
    expect(preview.textContent).toContain('Ajuste los pesos a 100 % para clasificar los proyectos.');
    await user.click(saveButton());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(save).not.toHaveBeenCalled();
    await setValue(user, 'w-businessImpact', '17');
    expect(screen.getByText(/Ajuste a la baja 2 puntos/)).toBeTruthy();
    await expectNoViolations();
  });

  it('la vista previa cambia al cambiar un peso: 3,37 → 3,42', async () => {
    const user = userEvent.setup();
    show(clientFor(() => ok(read())));
    await screen.findByRole('heading', { level: 1 });
    await editToValid(user);
    const preview = document.getElementById('prev') as HTMLElement;
    expect(preview.textContent).toContain('3,42');
    expect(preview.textContent).toContain('Con los parámetros vigentes: 3,37');
    expect(screen.getByText(/Hay cambios sin guardar/)).toBeTruthy();
  });

  it('la vista previa cambia al cambiar un umbral: presupuesto hasta 400.000 da puntaje 4 (3,49)', async () => {
    const user = userEvent.setup();
    show(clientFor(() => ok(read())));
    await screen.findByRole('heading', { level: 1 });
    await setValue(user, 'b-2', '400.000');
    const preview = document.getElementById('prev') as HTMLElement;
    expect(within(preview).getByText('Presupuesto 420.000 USD').nextElementSibling?.textContent).toContain(
      'puntaje 4',
    );
    expect(preview.textContent).toContain('3,49');
  });

  it('guardar abre la confirmación «afecta a todo el equipo» con la lista de cambios y no guarda aún', async () => {
    const save = vi.fn(() => ok(null));
    const user = userEvent.setup();
    show(clientFor(() => ok(read()), save));
    await screen.findByRole('heading', { level: 1 });
    await editToValid(user);
    await setValue(user, 'b-0', '60.000');
    await user.click(saveButton());
    const dialog = screen.getByRole('dialog', { name: '¿Guardar los parámetros para todo el equipo?' });
    expect(dialog.textContent).toContain('afecta a todos los proyectos');
    const list = (dialog.querySelector('dl') as HTMLElement).textContent.replace(/\s+/g, ' ');
    expect(list).toContain('Impacto al negocio15 % → 20 %');
    expect(list).toContain('Riesgo residual general5 % → 0 %');
    expect(list).toContain('Presupuesto, puntaje 1, hasta50.000 → 60.000 USD');
    expect(dialog.querySelectorAll('dt')).toHaveLength(3);
    expect(save).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Revisar otra vez' }));
    await expectNoViolations();
    await user.click(within(dialog).getByRole('button', { name: 'Revisar otra vez' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(save).not.toHaveBeenCalled();
    expect(input('w-businessImpact').value).toBe('20');
  });

  it('confirmar manda exactamente los parámetros editados y deja la pantalla guardada', async () => {
    const save = vi.fn<Client['params']['save']>(() => ok(null));
    const user = userEvent.setup();
    show(clientFor(() => ok(read()), save));
    await screen.findByRole('heading', { level: 1 });
    await editToValid(user);
    await setValue(user, 'd-1', '4,5');
    await user.click(saveButton());
    await user.click(screen.getByRole('button', { name: 'Guardar para todo el equipo' }));
    await waitFor(() => {
      expect(save).toHaveBeenCalledTimes(1);
    });
    const expected: TeamParams = {
      weights: { ...ANNEX_A_PARAMS.weights, businessImpact: 20, residualRisk: 0 },
      budgetRanges: [50_000, 150_000, 500_000, 2_000_000],
      durationRanges: [2, 4.5, 8, 14],
    };
    expect(save.mock.calls[0]?.[0]).toEqual(expected);
    expect(await screen.findByText('Guardado exitosamente')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('Guardado exitosamente').closest('.savebar')).not.toBeNull();
    expect(saveButton().hasAttribute('disabled')).toBe(true);
  });

  it('error de validación del servicio: sale bajo su campo, con foco, y se limpia al corregirlo', async () => {
    const save = vi.fn(() =>
      Promise.resolve({
        ok: false as const,
        code: 'Validation',
        message: 'Corrija los datos para guardar.',
        issues: [
          { field: 'weights.businessImpact', message: 'El peso no puede pasar de 18 en esta carpeta.' },
        ],
      }),
    );
    const user = userEvent.setup();
    show(clientFor(() => ok(read()), save));
    await screen.findByRole('heading', { level: 1 });
    await editToValid(user);
    await user.click(saveButton());
    await user.click(screen.getByRole('button', { name: 'Guardar para todo el equipo' }));
    const message = await screen.findByText('El peso no puede pasar de 18 en esta carpeta.');
    expect(message.closest('li')?.contains(input('w-businessImpact'))).toBe(true);
    expect(input('w-businessImpact').getAttribute('aria-invalid')).toBe('true');
    expect(input('w-businessImpact').getAttribute('aria-describedby')).toBe(message.id);
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => {
      expect(document.activeElement).toBe(input('w-businessImpact'));
    });
    await expectNoViolations();
    await setValue(user, 'w-businessImpact', '19');
    expect(screen.queryByText('El peso no puede pasar de 18 en esta carpeta.')).toBeNull();
    expect(input('w-businessImpact').getAttribute('aria-invalid')).toBeNull();
  });

  it('valores que no son números: error bajo el campo, foco al primero y nada se envía', async () => {
    const save = vi.fn();
    const user = userEvent.setup();
    show(clientFor(() => ok(read()), save));
    await screen.findByRole('heading', { level: 1 });
    await setValue(user, 'b-2', 'mucho');
    await setValue(user, 'd-0', '3');
    await setValue(user, 'd-1', '2');
    await user.click(saveButton());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(save).not.toHaveBeenCalled();
    expect(await screen.findByText(/Escriba un número con coma decimal/)).toBeTruthy();
    expect(screen.getByText('Debe ser mayor que el corte anterior.')).toBeTruthy();
    // El foco lo pone un efecto tras pintar el error: se espera, no se supone que ya ocurrió.
    await waitFor(() => {
      expect(document.activeElement).toBe(input('b-2'));
    });
    expect(document.getElementById('prev')?.textContent).toContain('Sin nivel');
    await expectNoViolations();
    await setValue(user, 'b-2', '500.000');
    expect(screen.queryByText(/Escriba un número con coma decimal/)).toBeNull();
    expect(screen.getByText('Debe ser mayor que el corte anterior.')).toBeTruthy();
  });

  it('fallo al guardar (carpeta cerrada, Excel abierto): el mensaje se muestra y lo escrito se conserva', async () => {
    const save = vi.fn(() =>
      err(
        'CannotWrite',
        'No se pudo guardar el archivo. Si está abierto en Excel, ciérrelo y vuelva a intentarlo.',
      ),
    );
    const user = userEvent.setup();
    show(clientFor(() => ok(read()), save));
    await screen.findByRole('heading', { level: 1 });
    await editToValid(user);
    await user.click(saveButton());
    await user.click(screen.getByRole('button', { name: 'Guardar para todo el equipo' }));
    expect(await screen.findByText(/ciérrelo y vuelva a intentarlo/)).toBeTruthy();
    expect(input('w-businessImpact').value).toBe('20');
    expect(saveButton().hasAttribute('disabled')).toBe(false);
  });

  it('un fallo de comunicación al guardar también se muestra', async () => {
    const save = vi.fn(() => Promise.reject(new Error('IPC roto')));
    const user = userEvent.setup();
    show(clientFor(() => ok(read()), save));
    await screen.findByRole('heading', { level: 1 });
    await editToValid(user);
    await user.click(saveButton());
    await user.click(screen.getByRole('button', { name: 'Guardar para todo el equipo' }));
    expect(await screen.findByText(/No se pudo guardar/)).toBeTruthy();
  });

  it('sin carpeta del equipo: solo lectura, con texto que lo explica, y no se puede guardar', async () => {
    const user = userEvent.setup();
    show(
      clientFor(() => ok(read())),
      setupState({ teamFolderAvailable: false }),
    );
    await screen.findByRole('heading', { level: 1 });
    expect(screen.getByText('Solo lectura')).toBeTruthy();
    expect(screen.getByText(/La carpeta del equipo no está disponible/)).toBeTruthy();
    expect(screen.getByText('Conecte la carpeta del equipo para guardar.')).toBeTruthy();
    expect(input('w-businessImpact').readOnly).toBe(true);
    expect(input('b-0').readOnly).toBe(true);
    expect(saveButton().hasAttribute('disabled')).toBe(true);
    await user.type(input('w-businessImpact'), '9');
    expect(input('w-businessImpact').value).toBe('15');
    expect(screen.getByRole('button', { name: 'Volver a los del Anexo A' }).hasAttribute('disabled')).toBe(
      true,
    );
    await expectNoViolations();
  });

  it('carpeta configurada pero no disponible: también solo lectura', async () => {
    show(
      clientFor(() => ok(read())),
      setupState({ teamFolder: 'C:\\Equipo', teamFolderAvailable: false }),
    );
    await screen.findByRole('heading', { level: 1 });
    expect(screen.getByText('Solo lectura')).toBeTruthy();
    expect(saveButton().hasAttribute('disabled')).toBe(true);
  });

  it('sin archivo de parámetros: avisa que se usan los del Anexo A con el texto del servicio (CA-28)', async () => {
    const notice =
      'Se usan los valores por defecto (Anexo A): la carpeta del equipo no tiene parámetros guardados.';
    show(clientFor(() => ok(read({ source: 'por defecto (Anexo A)', notice }))));
    await screen.findByRole('heading', { level: 1 });
    expect(screen.getByText('Por defecto')).toBeTruthy();
    expect(screen.getByText(notice)).toBeTruthy();
    expect(input('w-businessImpact').value).toBe('15');
    await expectNoViolations();
  });

  it('«Volver a los del Anexo A» repone los valores sin guardar', async () => {
    const user = userEvent.setup();
    show(
      clientFor(() =>
        ok(read({ params: { ...ANNEX_A_PARAMS, budgetRanges: [60_000, 150_000, 500_000, 2_000_000] } })),
      ),
    );
    await screen.findByRole('heading', { level: 1 });
    expect(input('b-0').value).toBe('60.000');
    await user.click(screen.getByRole('button', { name: 'Volver a los del Anexo A' }));
    expect(input('b-0').value).toBe('50.000');
    expect(screen.getByText(/Hay cambios sin guardar/)).toBeTruthy();
  });

  it('la ruta #/parametros de la app abre esta pantalla', async () => {
    const client = fakeClient({
      setup: { getState: () => ok(withFolder) },
      params: { get: () => ok(read()) },
    });
    renderApp(client, '#/parametros');
    expect(await screen.findByRole('heading', { level: 2, name: 'Pesos de los 10 factores' })).toBeTruthy();
  });

  it('lo escrito mientras se guarda no se pierde al volver la respuesta', async () => {
    let finish: (() => void) | undefined;
    const save = vi.fn<Client['params']['save']>(
      () =>
        new Promise((resolve) => {
          finish = () => {
            resolve({ ok: true, value: null });
          };
        }),
    );
    const user = userEvent.setup();
    show(clientFor(() => ok(read()), save));
    await screen.findByRole('heading', { level: 1 });
    await editToValid(user);
    await user.click(saveButton());
    await user.click(screen.getByRole('button', { name: 'Guardar para todo el equipo' }));
    await waitFor(() => {
      expect(save).toHaveBeenCalledTimes(1);
    });
    await setValue(user, 'd-1', '5');
    await act(async () => {
      finish?.();
      await Promise.resolve();
    });
    expect(input('d-1').value).toBe('5');
    expect(input('w-businessImpact').value).toBe('20');
    expect(screen.getByText(/Hay cambios sin guardar/)).toBeTruthy();
  });

  it('valores con 3 decimales del archivo se muestran enteros y no cuentan como cambio', async () => {
    const params: TeamParams = {
      weights: { ...ANNEX_A_PARAMS.weights, businessImpact: 15.125, residualRisk: 4.875 },
      budgetRanges: [50_000, 150_000.333, 500_000, 2_000_000],
      durationRanges: [2, 4, 7.555, 14],
    };
    show(clientFor(() => ok(read({ params }))));
    await screen.findByRole('heading', { level: 1 });
    // Los valores llegan tras la lectura: se esperan, no se suponen (prueba intermitente bajo carga).
    await waitFor(() => expect(input('w-businessImpact').value).toBe('15,125'));
    expect(input('b-1').value).toBe('150.000,333');
    expect(input('d-2').value).toBe('7,555');
    expect(screen.getByText('Sin cambios.')).toBeTruthy();
    expect(saveButton().hasAttribute('disabled')).toBe(true);
    expect(document.querySelectorAll('.err')).toHaveLength(0);
  });

  it('la suma se compara con la misma tolerancia que el servicio: 100,0000001 no es 100', async () => {
    const save = vi.fn();
    const user = userEvent.setup();
    show(clientFor(() => ok(read()), save));
    await screen.findByRole('heading', { level: 1 });
    await setValue(user, 'w-businessImpact', '15,0000001');
    expect(screen.getByText(/Los pesos suman 100,0000001 %/)).toBeTruthy();
    expect(saveButton().hasAttribute('disabled')).toBe(true);
    expect(within(document.getElementById('prev') as HTMLElement).getByText('Sin nivel')).toBeTruthy();
  });

  it('con valores por defecto se pueden fijar como parámetros del equipo aunque no haya cambios (CA-28)', async () => {
    const save = vi.fn<Client['params']['save']>(() => ok(null));
    const user = userEvent.setup();
    const notice =
      'Se usan los valores por defecto (Anexo A): la carpeta del equipo no tiene parámetros guardados.';
    show(clientFor(() => ok(read({ source: 'por defecto (Anexo A)', notice })), save));
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('button', { name: 'Guardar parámetros' })).toBeNull();
    const button = screen.getByRole('button', { name: 'Guardar estos valores como parámetros del equipo' });
    expect(button.hasAttribute('disabled')).toBe(false);
    await user.click(button);
    const dialog = screen.getByRole('dialog');
    expect(dialog.textContent).toContain('Se creará el archivo de parámetros en la carpeta del equipo');
    await expectNoViolations();
    await user.click(within(dialog).getByRole('button', { name: 'Guardar para todo el equipo' }));
    await waitFor(() => {
      expect(save).toHaveBeenCalledWith(ANNEX_A_PARAMS);
    });
    expect(await screen.findByText('Guardado exitosamente')).toBeTruthy();
    expect(screen.queryByText('Por defecto')).toBeNull();
  });

  it('cargando: avisa con texto; si la lectura falla, muestra el error y deja reintentar', async () => {
    const user = userEvent.setup();
    let attempt = 0;
    show(
      clientFor(() => {
        attempt += 1;
        return attempt === 1 ? err('Unexpected', 'Ocurrió un error inesperado.') : ok(read());
      }),
    );
    expect(screen.getByText('Leyendo los parámetros…')).toBeTruthy();
    expect((await screen.findByRole('alert')).textContent).toContain('Ocurrió un error inesperado.');
    await expectNoViolations();
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Pesos de los 10 factores' })).toBeTruthy();
  });
});

describe('CR-02 y CR-03: parámetros del equipo', () => {
  it('los pesos y los cortes son obligatorios', async () => {
    const view = show(clientFor(() => ok(read())));
    await screen.findByRole('button', { name: 'Guardar parámetros' });
    const names = requiredFields(view.container);
    expect(names).toContain('Presupuesto, puntaje 1, hasta');
    expect(names).toContain('Duración, puntaje 4, hasta');
    expect(names).toHaveLength(view.container.querySelectorAll('input').length);
    expect(screen.getByText('Campo obligatorio')).toBeTruthy();
  });
});
