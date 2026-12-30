// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Client, ProjectView } from '../../../renderer/api';
import { err, expectNoViolations, fakeClient, ok, renderApp, setupState } from '../../../renderer/test-utils';
import { ProjectScreen } from './ProjectScreen';
import { scadaView, TODAY } from './test-fixtures';
import { newTransfer } from '../transfer/template';
import { allCriticalDone } from '../transfer/test-fixtures';
import type { TransferData } from '../transfer/types';

afterEach(() => {
  window.location.hash = '';
});

function show(client: Client, tab = 'resumen') {
  document.documentElement.lang = 'es';
  document.title = 'PULSE PMO';
  return render(
    <main>
      <ProjectScreen client={client} id="P-014" tab={tab} today={TODAY} />
    </main>,
  );
}

const clientFor = (view: ProjectView | Promise<never>, extra: Parameters<typeof fakeClient>[0] = {}) =>
  fakeClient({
    projects: { get: () => (view instanceof Promise ? view : ok(view)) },
    drafts: { get: () => ok(null), save: () => ok(null), discard: () => ok(null) },
    ...extra,
  });

describe('T023: pantalla del proyecto con los datos SCADA del boceto (CA-20)', () => {
  it('responde la pregunta de la pantalla: el próximo Punto de Control, su fecha y quién aprueba', async () => {
    show(clientFor(scadaView()));
    expect(
      await screen.findByRole('heading', { level: 1, name: /Modernización SCADA Planta Umaña/ }),
    ).toBeTruthy();
    const finding = document.querySelector('.finding') as HTMLElement;
    expect(finding.textContent).toContain(
      'Próximo paso: PC3 Listo para Ejecutar, el 15 dic 2026 (en 13 días), ante Comité Directivo.',
    );
    // Sin pendientes, la frase se ve como siempre.
    expect(finding.classList.contains('pending')).toBe(false);
    expect(screen.getByRole('link', { name: 'Registrar decisión de PC3' }).getAttribute('href')).toBe(
      '#/p/P-014/pc',
    );
    expect(screen.getByText('Publicado')).toBeTruthy();
    await expectNoViolations();
  });

  it('matriz: 7 fases en orden, PC1 y PC2 hechos, PC3 el próximo y la fase actual marcada con texto', async () => {
    show(clientFor(scadaView()));
    await screen.findByRole('group', { name: /PC1/ });
    const groups = screen.getAllByRole('group');
    expect(groups).toHaveLength(7);
    expect(groups.map((g) => g.getAttribute('aria-label')?.slice(0, 3))).toEqual([
      'PC1',
      'PC2',
      'PC3',
      'PC4',
      'PC5',
      'PC6',
      'PC7',
    ]);
    expect(groups[0]?.className).toContain('done');
    expect(groups[1]?.className).toContain('done');
    expect(groups[2]?.className).toContain('next');
    expect(groups[2]?.className).toContain('current');
    expect(within(groups[2] as HTMLElement).getByText('Fase actual')).toBeTruthy();
    expect(within(groups[1] as HTMLElement).getByText('Con condiciones')).toBeTruthy();
    expect(within(groups[1] as HTMLElement).getByText('Conforme')).toBeTruthy();
    expect(within(groups[2] as HTMLElement).getByText('Comité Directivo')).toBeTruthy();
    expect(within(groups[2] as HTMLElement).getAllByText('Pendiente').length).toBeGreaterThan(0);
    // PC1 no lleva conformidad Ciber/OT: lo dice con texto accesible, no solo con una raya.
    expect(within(groups[0] as HTMLElement).getByRole('img', { name: 'No aplica' })).toBeTruthy();
  });

  it('Nivel de gobierno: Estratégico por el ancla Impacto OT, con el puntaje 3,37 de Estándar', async () => {
    show(clientFor(scadaView()));
    const panel = (await screen.findByRole('heading', { name: 'Nivel de gobierno' })).closest(
      'section',
    ) as HTMLElement;
    expect(within(panel).getByText('Estratégico')).toBeTruthy();
    expect(panel.textContent).toContain('Lo eleva el ancla Impacto OT. Por puntaje sería Estándar.');
    expect(panel.textContent).toContain('3,37');
    expect(panel.textContent).toContain('420.000');
    expect(panel.textContent).toContain('7,8');
    expect(within(panel).getByText('Los 7 Puntos de Control son formales.')).toBeTruthy();
    expect(within(panel).getByRole('link', { name: 'Ver clasificación' }).getAttribute('href')).toBe(
      '#/p/P-014/clasificacion',
    );
  });

  it('Salud: Atención por la señal de riesgos, con las 4 señales y su motivo', async () => {
    show(clientFor(scadaView()));
    const panel = (await screen.findByRole('heading', { name: 'Salud' })).closest('section') as HTMLElement;
    expect(panel.textContent).toContain('La señal que hoy más atención pide es riesgos.');
    expect(panel.textContent).toContain('Resume 4 señales: riesgos, hitos, calidad y presupuesto');
    expect(panel.textContent).not.toContain('La peor de 4 señales');
    const signals = within(panel).getAllByRole('listitem');
    expect(signals).toHaveLength(4);
    expect(signals.map((s) => s.querySelector('.name')?.textContent)).toEqual([
      'Riesgos',
      'Hitos',
      'Calidad',
      'Presupuesto',
    ]);
    expect(within(panel).getByText('1 riesgo Medio sin cerrar')).toBeTruthy();
  });

  it('Datos generales: fechas, presupuesto y avance con su unidad', async () => {
    show(clientFor(scadaView()));
    const panel = (await screen.findByRole('heading', { name: 'Datos generales' })).closest(
      'section',
    ) as HTMLElement;
    expect(panel.textContent).toContain('Kevin Matute');
    expect(panel.textContent).toContain('2026-07-06');
    expect(panel.textContent).toContain('168.000');
    expect(panel.textContent).toContain('31,0');
    expect(within(panel).getByRole('link', { name: 'Editar datos' }).getAttribute('href')).toBe(
      '#/p/P-014/datos',
    );
  });

  it('sin clasificar: la frase dice qué falta, no hay matriz y el botón principal lleva a clasificar', async () => {
    const base = scadaView();
    show(
      clientFor(
        scadaView({
          classification: {
            ...base.classification,
            factors: { ...base.classification.factors, dependencies: null, residualRisk: null },
          },
        }),
      ),
    );
    await screen.findByRole('heading', { level: 1 });
    expect((document.querySelector('.finding') as HTMLElement).textContent).toContain(
      'Sin clasificar: falta',
    );
    // CR-17: lo pendiente va en la franja roja suave, con icono.
    expect(document.querySelector('p.finding.pending svg')).toBeTruthy();
    expect(screen.queryAllByRole('group')).toHaveLength(0);
    expect(screen.getByText(/La matriz aparece cuando el proyecto tenga nivel de gobierno/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Completar clasificación' }).getAttribute('href')).toBe(
      '#/p/P-014/clasificacion',
    );
    await expectNoViolations();
  });

  it('Pendiente de publicar: lo dice con texto y avisa que se publica al volver', async () => {
    show(clientFor(scadaView({ publicationStatus: 'Pendiente de publicar' })));
    expect(await screen.findByText('Pendiente de publicar')).toBeTruthy();
    expect(screen.getByText(/se publica al volver/)).toBeTruthy();
  });

  it('muestra los avisos del proyecto (CA-27, CA-28)', async () => {
    show(clientFor(scadaView({}, ['El nivel pasó de Estándar a Estratégico por cambio de parámetros'])));
    expect(
      await screen.findByText('El nivel pasó de Estándar a Estratégico por cambio de parámetros'),
    ).toBeTruthy();
  });

  it('todos los PC aprobados: lo dice y no ofrece registrar otra decisión', async () => {
    const base = scadaView();
    show(
      clientFor(
        scadaView({
          controlPoints: base.controlPoints.map((c) => ({ ...c, decision: 'Aprobar' as const })),
        }),
      ),
    );
    await screen.findByRole('heading', { level: 1 });
    expect((document.querySelector('.finding') as HTMLElement).textContent).toContain('aprobados');
    expect(screen.queryByRole('link', { name: /Registrar decisión/ })).toBeNull();
  });

  it('todos los PC aprobados y proyecto abierto: el botón principal lleva a Transferencia y cierre (S9)', async () => {
    const base = scadaView();
    show(
      clientFor(
        scadaView({
          controlPoints: base.controlPoints.map((c) => ({ ...c, decision: 'Aprobar' as const })),
        }),
      ),
    );
    const link = await screen.findByRole('link', { name: 'Ir a Transferencia y cierre' });
    expect(link.getAttribute('href')).toBe('#/p/P-014/transferencia');
    expect(link.className).toContain('primary');
  });

  it('proyecto cerrado: sin botón principal de siguiente paso', async () => {
    const base = scadaView();
    show(
      clientFor(
        scadaView({
          general: { ...base.general, status: 'Cerrado' },
          controlPoints: base.controlPoints.map((c) => ({ ...c, decision: 'Aprobar' as const })),
        }),
      ),
    );
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('link', { name: 'Ir a Transferencia y cierre' })).toBeNull();
    expect(screen.queryByRole('link', { name: /Registrar decisión/ })).toBeNull();
  });

  it('las pestañas son enlaces con teclado y marcan la actual', async () => {
    show(clientFor(scadaView()));
    const nav = await screen.findByRole('navigation', { name: 'Secciones del proyecto' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((l) => l.textContent)).toEqual([
      'Resumen',
      'Clasificación',
      'Puntos de Control',
      'Cronograma',
      'Hitos',
      'RAID',
      'Pruebas',
      'Beneficios',
      'Transferencia y cierre',
    ]);
    expect(links[0]?.getAttribute('aria-current')).toBe('page');
    expect(links[5]?.getAttribute('href')).toBe('#/p/P-014/raid');
  });

  it('cargando: esqueleto marcado como ocupado', () => {
    show(clientFor(new Promise<never>(() => undefined)));
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it('error al abrir: dice qué pasó y «Reintentar» vuelve a pedirlo', async () => {
    const get = vi
      .fn()
      .mockImplementationOnce(() => err('NotFound', 'El proyecto no existe.'))
      .mockImplementation(() => ok(scadaView()));
    show(fakeClient({ projects: { get }, drafts: { get: () => ok(null) } }));
    expect((await screen.findByRole('alert')).textContent).toContain('El proyecto no existe.');
    await expectNoViolations();
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('heading', { level: 1, name: /Modernización/ })).toBeTruthy();
  });
});

describe('T023: datos generales con borrador por campo (CA-16)', () => {
  it('CA-16: cada campo editado se guarda solo como borrador, con la clave del formulario, y se avisa con texto', async () => {
    const save = vi.fn(() => ok(null));
    show(clientFor(scadaView(), { drafts: { get: () => ok(null), save, discard: () => ok(null) } }), 'datos');
    const name = await screen.findByLabelText('Nombre del proyecto');
    await userEvent.clear(name);
    await userEvent.type(name, 'SCADA Umaña II');
    await userEvent.tab();
    await waitFor(() => expect(save).toHaveBeenCalled());
    const [key, values] = save.mock.calls.at(-1) as unknown as [string, Record<string, string>];
    expect(key).toBe('P-014:general');
    expect(values.name).toBe('SCADA Umaña II');
    expect(values.approvedBudgetUsd).toBe('420.000');
    expect(await screen.findByText(/Borrador guardado \d\d:\d\d · 1 cambio sin guardar/)).toBeTruthy();
    expect(
      (screen.getByRole('button', { name: 'Guardar datos generales' }) as HTMLButtonElement).disabled,
    ).toBe(false);
    await expectNoViolations();
  });

  it('CA-16: sin tocar nada, no hay cambios y los botones de guardar están desactivados', async () => {
    show(clientFor(scadaView()), 'datos');
    await screen.findByLabelText('Nombre del proyecto');
    expect(screen.getByText('Sin cambios.')).toBeTruthy();
    expect(
      (screen.getByRole('button', { name: 'Guardar datos generales' }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect((screen.getByRole('button', { name: 'Descartar cambios' }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it('CA-16: tras un cierre forzado, el borrador se recupera encima de lo guardado y se avisa', async () => {
    const draft = { name: 'SCADA a medio escribir', statusComment: 'Pendiente de la ventana de parada' };
    show(
      clientFor(scadaView(), {
        drafts: { get: () => ok(draft), save: () => ok(null), discard: () => ok(null) },
      }),
      'datos',
    );
    const name = (await screen.findByLabelText('Nombre del proyecto')) as HTMLInputElement;
    await waitFor(() => expect(name.value).toBe('SCADA a medio escribir'));
    await waitFor(() =>
      expect((screen.getByLabelText('Comentario de estado') as HTMLTextAreaElement).value).toBe(
        'Pendiente de la ventana de parada',
      ),
    );
    expect(screen.getByText(/quedó guardado como borrador y se recuperó/)).toBeTruthy();
    expect(screen.getByText(/2 cambios sin guardar/)).toBeTruthy();
    // El resto de los campos sigue con lo guardado.
    expect((screen.getByLabelText('Presupuesto aprobado') as HTMLInputElement).value).toBe('420.000');
  });

  it('guardar: manda los datos convertidos al servicio, limpia el borrador y confirma', async () => {
    const update = vi.fn((_id: string, _section: string, rows: unknown) =>
      ok(scadaView({ general: rows as never })),
    );
    show(clientFor(scadaView(), { projects: { get: () => ok(scadaView()), update } }), 'datos');
    const budget = await screen.findByLabelText('Presupuesto ejecutado');
    await userEvent.clear(budget);
    await userEvent.type(budget, '170.500,5');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar datos generales' }));
    await waitFor(() => expect(update).toHaveBeenCalled());
    const [id, section, rows] = update.mock.calls[0] as unknown as [string, string, Record<string, unknown>];
    expect(id).toBe('P-014');
    expect(section).toBe('general');
    expect(rows).toMatchObject({
      name: 'Modernización SCADA Planta Umaña',
      executedBudgetUsd: 170500.5,
      approvedBudgetUsd: 420000,
      scheduleProgressPct: 31,
      phase: 'Planificación',
      pendingDecision: null,
    });
    const saved = await screen.findByText('Guardado exitosamente');
    // Junto al botón Guardar (no arriba del panel, donde quedaba fuera de pantalla) y como aviso de estado.
    expect(
      saved.closest('.savebar')?.contains(screen.getByRole('button', { name: 'Guardar datos generales' })),
    ).toBe(true);
    expect(saved.closest('[role="status"]')).not.toBeNull();
    expect(screen.queryByText('Sin cambios.')).toBeNull();
  });

  it('un número mal escrito se avisa bajo el campo y no se llama al servicio', async () => {
    const update = vi.fn();
    show(clientFor(scadaView(), { projects: { get: () => ok(scadaView()), update } }), 'datos');
    const budget = await screen.findByLabelText('Presupuesto aprobado');
    await userEvent.clear(budget);
    await userEvent.type(budget, '1.2');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar datos generales' }));
    expect(update).not.toHaveBeenCalled();
    expect(budget.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText(/Escriba un número con coma decimal/)).toBeTruthy();
    expect(screen.getByText('1 dato no válido')).toBeTruthy();
    await expectNoViolations();
  });

  it('el nombre vacío no se guarda', async () => {
    const update = vi.fn();
    show(clientFor(scadaView(), { projects: { get: () => ok(scadaView()), update } }), 'datos');
    await userEvent.clear(await screen.findByLabelText('Nombre del proyecto'));
    await userEvent.click(screen.getByRole('button', { name: 'Guardar datos generales' }));
    expect(update).not.toHaveBeenCalled();
    expect(screen.getByText('El nombre del proyecto es obligatorio.')).toBeTruthy();
  });

  it('los errores del servicio salen bajo su campo y no se pierde lo escrito', async () => {
    const update = vi.fn(() =>
      Promise.resolve({
        ok: false as const,
        code: 'Validation',
        message: 'Corrija los datos para guardar.',
        issues: [
          {
            field: 'general.plannedEndDate',
            message: 'El fin planificado del proyecto debe ser igual o posterior al inicio planificado.',
          },
        ],
      }),
    );
    show(clientFor(scadaView(), { projects: { get: () => ok(scadaView()), update } }), 'datos');
    const end = await screen.findByLabelText('Fin planificado del proyecto');
    await userEvent.clear(end);
    await userEvent.type(end, '2026-06-30');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar datos generales' }));
    expect(await screen.findByText(/debe ser igual o posterior al inicio planificado/)).toBeTruthy();
    expect(end.getAttribute('aria-invalid')).toBe('true');
    expect((end as HTMLInputElement).value).toBe('2026-06-30');
    await expectNoViolations();
  });

  it('descartar: borra el borrador y vuelve a lo guardado', async () => {
    const discard = vi.fn(() => ok(null));
    show(clientFor(scadaView(), { drafts: { get: () => ok(null), save: () => ok(null), discard } }), 'datos');
    const name = (await screen.findByLabelText('Nombre del proyecto')) as HTMLInputElement;
    await userEvent.type(name, ' X');
    await userEvent.click(screen.getByRole('button', { name: 'Descartar cambios' }));
    expect(discard).toHaveBeenCalledWith('P-014:general');
    await waitFor(() => expect(name.value).toBe('Modernización SCADA Planta Umaña'));
    expect(screen.getByText('Sin cambios.')).toBeTruthy();
  });

  it('si el borrador no se puede guardar, se dice en vez de esconderlo', async () => {
    const save = vi.fn(() => err('DraftTooLarge', 'El borrador es demasiado grande para guardarse.'));
    show(clientFor(scadaView(), { drafts: { get: () => ok(null), save, discard: () => ok(null) } }), 'datos');
    await userEvent.type(await screen.findByLabelText('Ubicación'), '2');
    await userEvent.tab();
    expect(await screen.findByText('El borrador es demasiado grande para guardarse.')).toBeTruthy();
    expect(save).toHaveBeenCalled();
  });

  it('un borrador que falló se reintenta al salir del campo, sin perder lo escrito', async () => {
    let calls = 0;
    const save = vi.fn(() => (++calls === 1 ? err('DraftTooLarge', 'No se pudo.') : ok(null)));
    show(clientFor(scadaView(), { drafts: { get: () => ok(null), save, discard: () => ok(null) } }), 'datos');
    const field = await screen.findByLabelText('Ubicación');
    await userEvent.type(field, '2');
    await userEvent.tab();
    await screen.findByText('No se pudo.');
    await userEvent.click(field);
    await userEvent.tab();
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByText('No se pudo.')).toBeNull());
  });

  it('si el envío del borrador se rechaza, se avisa en vez de quedar sin tratar', async () => {
    const save = vi.fn(() => Promise.reject(new Error('IPC')));
    show(clientFor(scadaView(), { drafts: { get: () => ok(null), save, discard: () => ok(null) } }), 'datos');
    await userEvent.type(await screen.findByLabelText('Ubicación'), '2');
    await userEvent.tab();
    expect(await screen.findByText(/No se pudo guardar el borrador/)).toBeTruthy();
  });

  it('lo que se escribe mientras se guarda la sección sigue siendo borrador', async () => {
    let release: (view: ProjectView) => void = () => undefined;
    const update = vi.fn(
      () => new Promise<ReturnType<typeof ok>>((resolve) => (release = (view) => resolve(ok(view)))),
    );
    show(clientFor(scadaView(), { projects: { get: () => ok(scadaView()), update } as never }), 'datos');
    const location = (await screen.findByLabelText('Ubicación')) as HTMLInputElement;
    await userEvent.type(location, '2');
    await userEvent.click(
      screen.getAllByRole('button', { name: 'Guardar datos generales' }).at(0) as HTMLElement,
    );
    const comment = screen.getByLabelText('Comentario de estado') as HTMLTextAreaElement;
    await userEvent.type(comment, 'nota nueva');
    release(scadaView({ general: { ...scadaView().general, location: 'Planta Umaña2' } }));
    // Terminó el guardado (el botón vuelve a estar disponible porque queda un cambio nuevo).
    await waitFor(() =>
      expect(
        (screen.getAllByRole('button', { name: 'Guardar datos generales' })[0] as HTMLButtonElement).disabled,
      ).toBe(false),
    );
    expect(comment.value).toBe('nota nueva');
    // Lo escrito después de pulsar Guardar es una edición nueva: no se anuncia «Guardado exitosamente».
    expect(screen.queryByText('Guardado exitosamente')).toBeNull();
  });

  it('un Punto de Control vencido dice «vencido hace N días», no «en -N días»', async () => {
    const view = scadaView();
    document.documentElement.lang = 'es';
    render(
      <main>
        <ProjectScreen client={clientFor(view)} id="P-014" tab="resumen" today="2026-12-18" />
      </main>,
    );
    await screen.findByRole('heading', { level: 1 });
    expect((document.querySelector('.finding') as HTMLElement).textContent).toContain('vencido hace 3 días');
  });
});

describe('T233: «Importar desde Excel» en la pantalla del proyecto (D2, EDGE-3)', () => {
  const appClient = (view: ProjectView, inspect: Client['import']['inspect']) =>
    fakeClient({
      setup: { getState: () => ok(setupState({ teamFolder: 'C:\\Equipo', teamFolderAvailable: true })) },
      projects: { get: () => ok(view) },
      drafts: { get: () => ok(null), save: () => ok(null), discard: () => ok(null) },
      import: { status: () => ok({ undo: null }), inspect },
    });

  it('junto a «Exportar a Excel»: abre la importación del proyecto y llama a import.inspect con su ID', async () => {
    const user = userEvent.setup();
    const inspect = vi.fn(() => ok({ canceled: true as const }));
    renderApp(appClient(scadaView(), inspect), '#/p/P-014/resumen');
    const entry = await screen.findByRole('link', { name: 'Importar desde Excel' });
    expect(entry.getAttribute('href')).toBe('#/p/P-014/importar');
    await user.click(entry);
    await user.click(await screen.findByRole('button', { name: 'Elegir archivo .xlsx' }));
    expect(inspect).toHaveBeenCalledWith({ target: 'P-014' });
  });

  it('en un proyecto cerrado la entrada está habilitada y no lo reabre', async () => {
    const user = userEvent.setup();
    const closed = scadaView();
    closed.general = { ...closed.general, status: 'Cerrado' };
    const inspect = vi.fn(() => ok({ canceled: true as const }));
    const client = appClient(closed, inspect);
    const update = vi.fn();
    client.projects.update = update;
    renderApp(client, '#/p/P-014/resumen');
    const entry = await screen.findByRole('link', { name: 'Importar desde Excel' });
    expect(entry.getAttribute('aria-disabled')).toBeNull();
    await user.click(entry);
    await user.click(await screen.findByRole('button', { name: 'Elegir archivo .xlsx' }));
    expect(inspect).toHaveBeenCalledWith({ target: 'P-014' });
    expect(update).not.toHaveBeenCalled();
  });
});

describe('T427: pestaña «Transferencia y cierre» (D1)', () => {
  it('es la última pestaña, tras Beneficios', async () => {
    show(clientFor(scadaView()));
    await screen.findByRole('navigation', { name: 'Secciones del proyecto' });
    const links = within(screen.getByRole('navigation', { name: 'Secciones del proyecto' })).getAllByRole(
      'link',
    );
    expect(links.at(-1)?.textContent).toBe('Transferencia y cierre');
    expect(links.at(-1)?.getAttribute('href')).toBe('#/p/P-014/transferencia');
    expect(links.at(-2)?.textContent).toBe('Beneficios');
  });

  it('con la pestaña abierta, muestra la transferencia del proyecto (plantilla sin guardar, CT-01)', async () => {
    show(clientFor(scadaView()), 'transferencia');
    expect(await screen.findByText('Transferencia creada')).toBeTruthy();
    expect(screen.getByText('0 de 44 puntos activos')).toBeTruthy();
  });
});

const readyToSign = (): TransferData => {
  const t = allCriticalDone(newTransfer());
  return { ...t, phases: t.phases.map((f) => ({ ...f, transferActSigned: true })) };
};

describe('T433: encabezado y aviso de la transferencia (CT-21)', () => {
  it('sin transferencia no hay veredicto en el encabezado ni aviso', async () => {
    show(clientFor(scadaView()));
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByText('Acta de Transferencia:')).toBeNull();
    expect(screen.queryByText('Críticos pendientes:')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Ir a Transferencia y cierre' })).toBeNull();
  });

  it('con la transferencia empezada, cualquier pestaña muestra el veredicto del Acta de Transferencia y los críticos pendientes', async () => {
    show(clientFor(scadaView({ transfer: newTransfer() })), 'raid');
    await screen.findByRole('heading', { level: 1 });
    expect(screen.getByText('Acta de Transferencia:')).toBeTruthy();
    expect(screen.getByText('Aún no')).toBeTruthy();
    expect(screen.getByText('Críticos pendientes:').textContent).toContain('28');
  });

  it('con el Acta de Transferencia lista, el encabezado lo dice con texto', async () => {
    show(clientFor(scadaView({ transfer: readyToSign() })), 'raid');
    await screen.findByRole('heading', { level: 1 });
    expect(screen.getByText('Acta de Transferencia:').textContent).toContain('Lista para firmar');
    expect(screen.getByText('Críticos pendientes:').textContent).toContain('0');
  });

  it('si el acta final se puede firmar y el proyecto no está «Cerrado», avisa con texto y un botón; no cambia el estado, el PC6 ni la salud', async () => {
    const withTransfer = scadaView({ transfer: readyToSign() });
    const update = vi.fn(() => ok(null));
    show(
      clientFor(withTransfer, {
        projects: { get: () => ok(withTransfer), update } as never,
      }),
    );
    const link = await screen.findByRole('link', { name: 'Ir a Transferencia y cierre' });
    expect(link.getAttribute('href')).toBe('#/p/P-014/transferencia');
    const notice = link.closest('.notice') as HTMLElement;
    expect(notice.textContent).toContain(
      'El Acta de Aceptación Final se puede firmar y el proyecto no está «Cerrado».',
    );
    expect(notice.textContent).toContain('La app no cambia su estado ni el PC6');
    // el aviso no toca nada: la pantalla sigue mostrando el mismo próximo PC y no se escribe nada
    expect((document.querySelector('.finding') as HTMLElement).textContent).toContain(
      'Próximo paso: PC3 Listo para Ejecutar, el 15 dic 2026 (en 13 días), ante Comité Directivo.',
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('con el proyecto «Cerrado» no hay aviso', async () => {
    const base = scadaView();
    show(clientFor(scadaView({ transfer: readyToSign(), general: { ...base.general, status: 'Cerrado' } })));
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('link', { name: 'Ir a Transferencia y cierre' })).toBeNull();
  });

  it('el veredicto final «NO todavía» no avisa', async () => {
    show(clientFor(scadaView({ transfer: allCriticalDone(newTransfer()) })));
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('link', { name: 'Ir a Transferencia y cierre' })).toBeNull();
  });
});

describe('CR-17: la franja roja en veto y en planta', () => {
  const pending = async (computed: Partial<ProjectView['computed']>) => {
    const base = scadaView();
    show(clientFor({ ...base, computed: { ...base.computed, ...computed } }));
    await screen.findByRole('heading', { level: 1 });
    return document.querySelector('p.finding.pending') !== null;
  };
  const next = (blockedByVeto: boolean) => ({
    kind: 'next' as const,
    n: 3 as const,
    name: 'Diseño aprobado',
    plannedDate: null,
    blockedByVeto,
  });

  it('un Punto de Control bloqueado por veto está pendiente', async () => {
    expect(await pending({ nextControlPoint: next(true) })).toBe(true);
  });

  it.each([
    [2, true],
    [0, false],
  ])('planta con %i puntos de compuerta pendientes: franja %s', async (gatePending, expected) => {
    const plant = {
      gatesReady: 1,
      keyDates: [],
      nextStep: { n: 2, name: 'Paso', approver: 'PMO', gatePending, gateTotal: 3 },
    } as unknown as ProjectView['computed']['plant'];
    expect(await pending({ plant })).toBe(expected);
  });
});
