// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { ProjectView } from '../../../../renderer/api';
import { err, expectNoViolations, ok } from '../../../../renderer/test-utils';
import { confirmFirstTaskWithReference, confirmProjectIdMismatch } from '../../schedule-import/reasons';
import type { ScheduleImportPreview, ScheduleImportResult } from '../../schedule-import/types';
import { schedule, task } from '../../schedule/test-fixtures';
import { scheduleClient, showSchedule, viewWith } from './schedule-test-utils';

// T354 (boceto pmo-cronograma 30–39): exportar a Excel e «Importar cronograma desde Excel» en la pestaña.

const view = () =>
  viewWith(schedule([task({ id: '1', plannedStart: '2027-03-01', plannedEnd: '2027-03-05', owner: 'PMO' })]));

const preview = (over: Partial<ScheduleImportPreview> = {}): ScheduleImportPreview => ({
  token: 'tok-1',
  file: 'P-014-cronograma.xlsx',
  projectId: 'P-014',
  nothingToImport: false,
  confirmations: [],
  bookProjectId: 'P-014',
  adds: [{ label: 'Tarea 2 · Pruebas de aceptación' }, { label: 'Fecha clave «Visita del regulador»' }],
  fills: [{ label: 'Tarea 1 · Responsable' }],
  differs: [{ label: 'Tarea 1 · Fin planificado', app: '2027-03-05', book: '2027-03-09' }],
  skipped: [{ label: 'Fila 9 del Excel · Tarea 7', reason: 'sin actividad.' }],
  notices: ['Tarea 2: depende de 9, que no existe; se importa sin dependencia.'],
  truncated: { adds: 0, fills: 0, differs: 0, skipped: 0, notices: 0 },
  ...over,
});

const result = (over: Partial<ScheduleImportResult> = {}): ScheduleImportResult => ({
  applied: true,
  projectId: 'P-014',
  tasksAdded: 1,
  keyDatesAdded: 1,
  filled: 1,
  publication: 'Publicado',
  undoAvailable: true,
  ...over,
});

const undoOffer = (source: 'cronograma' | 'portafolio' = 'cronograma', completed = ['P-014']) =>
  ok({ undo: { created: [], completed, source } });

const importButton = () =>
  screen.getByRole('button', { name: /Importar cronograma desde Excel|Leyendo el libro/ });

async function openPreview(client: ReturnType<typeof scheduleClient>['client'], v = view()) {
  const utils = showSchedule(client, v);
  await userEvent.click(importButton());
  await screen.findByRole('heading', { name: 'Vista previa del cronograma' });
  return utils;
}

describe('T354: exportar el cronograma a Excel', () => {
  it('«Exportar cronograma a Excel» llama schedule.exportExcel con el proyecto y avisa al terminar', async () => {
    const { client, exportExcel } = scheduleClient();
    showSchedule(client, view());
    await userEvent.click(screen.getByRole('button', { name: 'Exportar cronograma a Excel' }));
    expect(exportExcel).toHaveBeenCalledWith('P-014');
    expect(await screen.findByText('Cronograma exportado exitosamente')).toBeTruthy();
  });

  it('mientras trabaja dice «Preparando…» y una segunda pulsación no repite la llamada', async () => {
    let finish: (value: unknown) => void = () => undefined;
    const { client, exportExcel } = scheduleClient({
      exportExcel: () => new Promise((resolve) => (finish = resolve)) as never,
    });
    showSchedule(client, view());
    await userEvent.click(screen.getByRole('button', { name: 'Exportar cronograma a Excel' }));
    const busy = screen.getByRole('button', { name: 'Preparando…' });
    expect(busy.getAttribute('aria-disabled')).toBe('true');
    await userEvent.click(busy);
    expect(exportExcel).toHaveBeenCalledTimes(1);
    finish({ ok: true, value: { saved: false } });
    expect(await screen.findByRole('button', { name: 'Exportar cronograma a Excel' })).toBeTruthy();
  });

  it('cancelar el cuadro de guardar no muestra ni aviso ni error', async () => {
    const { client, exportExcel } = scheduleClient({ exportExcel: () => ok({ saved: false }) });
    showSchedule(client, view());
    await userEvent.click(screen.getByRole('button', { name: 'Exportar cronograma a Excel' }));
    await waitFor(() => expect(exportExcel).toHaveBeenCalled());
    expect(screen.queryByText('Cronograma exportado exitosamente')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('un error se dice con su texto y uno técnico sale con el texto general, sin ruta', async () => {
    const text = 'No se pudo guardar el archivo. Si está abierto en Excel, ciérrelo y vuelva a intentarlo.';
    const a = scheduleClient({ exportExcel: () => err('CannotWrite', text) });
    const first = showSchedule(a.client, view());
    await userEvent.click(screen.getByRole('button', { name: 'Exportar cronograma a Excel' }));
    expect((await screen.findByRole('alert')).textContent).toContain(text);
    first.unmount();
    const b = scheduleClient({ exportExcel: () => err('Unexpected', 'EBUSY: C:\\equipo\\x.xlsx') });
    showSchedule(b.client, view());
    await userEvent.click(screen.getByRole('button', { name: 'Exportar cronograma a Excel' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).not.toContain('EBUSY');
    expect(alert.textContent).toContain('No se pudo exportar el cronograma');
  });

  it('sin tareas no hay nada que exportar: el botón está inhabilitado', () => {
    showSchedule(scheduleClient().client, viewWith());
    expect(
      (screen.getByRole('button', { name: 'Exportar cronograma a Excel' }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });
});

describe('T354: vista previa de la importación', () => {
  it('CR-32: elegir el libro y ver la vista previa no llama a apply', async () => {
    const { client, inspect, apply } = scheduleClient({ inspect: () => ok(preview()) });
    await openPreview(client);
    expect(inspect).toHaveBeenCalledWith({ projectId: 'P-014' });
    expect(apply).not.toHaveBeenCalled();
    // Cancelar tampoco aplica y vuelve a la pestaña.
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(apply).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Tabla' })).toBeTruthy();
  });

  it('mientras lee dice «Leyendo el libro…» con el botón aún enfocable', async () => {
    let finish: (value: unknown) => void = () => undefined;
    const { client, inspect } = scheduleClient({
      inspect: () => new Promise((resolve) => (finish = resolve)) as never,
    });
    showSchedule(client, view());
    await userEvent.click(importButton());
    const busy = screen.getByRole('button', { name: 'Leyendo el libro…' });
    expect(busy.getAttribute('aria-disabled')).toBe('true');
    await userEvent.click(busy);
    expect(inspect).toHaveBeenCalledTimes(1);
    finish({ ok: true, value: { canceled: true } });
    expect(await screen.findByRole('button', { name: 'Importar cronograma desde Excel' })).toBeTruthy();
  });

  it('cancelar el cuadro de archivos no cambia nada ni muestra error', async () => {
    const { client, inspect } = scheduleClient({ inspect: () => ok({ canceled: true as const }) });
    showSchedule(client, view());
    await userEvent.click(importButton());
    await waitFor(() => expect(inspect).toHaveBeenCalled());
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Vista previa del cronograma' })).toBeNull();
  });

  it('muestra los cinco grupos con su cuenta, el archivo y los avisos', async () => {
    const { client } = scheduleClient({ inspect: () => ok(preview()) });
    await openPreview(client);
    expect(screen.getByText('P-014-cronograma.xlsx')).toBeTruthy();
    const groups = [
      ['Se agregará', 2, 'Tarea 2 · Pruebas de aceptación'],
      ['Se llenará', 1, 'Tarea 1 · Responsable'],
      ['Distinto en el Excel', 1, 'Tarea 1 · Fin planificado'],
      ['No se importa', 1, 'Fila 9 del Excel · Tarea 7'],
      ['Avisos', 1, 'depende de 9, que no existe'],
    ] as const;
    for (const [label, n, text] of groups) {
      const summary = screen.getByText(label).closest('summary') as HTMLElement;
      expect(within(summary).getByText(String(n))).toBeTruthy();
      expect((summary.parentElement as HTMLElement).textContent).toContain(text);
    }
    expect(screen.getByText(/En la app: 2027-03-05 · En el Excel: 2027-03-09/)).toBeTruthy();
    expect(screen.getByText('sin actividad.', { exact: false })).toBeTruthy();
  });

  it('un grupo truncado suma lo que falta a su cuenta y lo dice con «y N más»', async () => {
    const adds = Array.from({ length: 200 }, (_, i) => ({ label: `Tarea ${String(i + 1)} · A` }));
    const { client } = scheduleClient({
      inspect: () =>
        ok(preview({ adds, truncated: { adds: 50, fills: 0, differs: 0, skipped: 3, notices: 0 } })),
    });
    await openPreview(client);
    const summary = screen.getByText('Se agregará').closest('summary') as HTMLElement;
    expect(within(summary).getByText('250')).toBeTruthy();
    expect(screen.getByText('y 50 más')).toBeTruthy();
    const skipped = screen.getByText('No se importa').closest('summary') as HTMLElement;
    expect(within(skipped).getByText('4')).toBeTruthy();
    expect(screen.getByText('y 3 más')).toBeTruthy();
  });

  it('un grupo vacío no se dibuja', async () => {
    const { client } = scheduleClient({
      inspect: () => ok(preview({ fills: [], differs: [], skipped: [], notices: [] })),
    });
    await openPreview(client);
    expect(screen.queryByText('Se llenará')).toBeNull();
    expect(screen.queryByText('Distinto en el Excel')).toBeNull();
    expect(screen.queryByText('No se importa')).toBeNull();
    expect(screen.queryByText('Avisos')).toBeNull();
  });

  it('el texto del libro entra como texto: una etiqueta con marcado no crea elementos', async () => {
    const { client } = scheduleClient({
      inspect: () => ok(preview({ adds: [{ label: 'Tarea 1 · <img src=x onerror=alert(1)>' }] })),
    });
    await openPreview(client);
    expect(document.querySelector('img[src="x"]')).toBeNull();
    expect(screen.getByText(/<img src=x onerror=alert\(1\)>/)).toBeTruthy();
  });

  it('nothingToImport: dice «Nada que importar», sin botón de aplicar, y deja elegir otro archivo', async () => {
    const { client, inspect } = scheduleClient({
      inspect: () =>
        ok(preview({ nothingToImport: true, adds: [], fills: [], differs: [], skipped: [], notices: [] })),
    });
    await openPreview(client);
    expect(screen.getByText(/Nada que importar/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Importar cronograma' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Elegir otro archivo' }));
    expect(inspect).toHaveBeenCalledTimes(2);
  });

  it('un rechazo de la lectura se dice con su texto y deja elegir otro archivo', async () => {
    const text = 'Este es un libro de proyectos, no de cronograma.';
    const { client } = scheduleClient({ inspect: () => err('ProjectsBook', text) });
    showSchedule(client, view());
    await userEvent.click(importButton());
    expect((await screen.findByRole('alert')).textContent).toContain(text);
    expect(importButton()).toBeTruthy();
  });

  it('DraftPending al leer: el texto de la spec y nada más cambia', async () => {
    const text = 'Guarde o descarte los cambios del cronograma y vuelva a importar.';
    const { client, apply } = scheduleClient({ inspect: () => err('DraftPending', text) });
    showSchedule(client, view());
    await userEvent.click(importButton());
    expect((await screen.findByRole('alert')).textContent).toContain(text);
    expect(screen.queryByRole('heading', { name: 'Vista previa del cronograma' })).toBeNull();
    expect(apply).not.toHaveBeenCalled();
  });
});

describe('T354: aplicar con sus confirmaciones', () => {
  it('sin confirmaciones: «Importar cronograma» aplica con la ficha de la vista previa', async () => {
    const { client, apply } = scheduleClient({
      inspect: () => ok(preview()),
      apply: () => ok(result()),
    });
    await openPreview(client);
    await userEvent.click(screen.getByRole('button', { name: 'Importar cronograma' }));
    expect(apply).toHaveBeenCalledWith({ token: 'tok-1', confirmed: true });
  });

  it('CR-40: con otro ID, aplicar pide confirmar con el texto aprobado; confirmar lo habilita', async () => {
    const { client, apply } = scheduleClient({
      inspect: () => ok(preview({ confirmations: ['projectIdMismatch'], bookProjectId: 'P-021' })),
      apply: () => ok(result()),
    });
    await openPreview(client);
    await userEvent.click(screen.getByRole('button', { name: 'Importar cronograma' }));
    expect(apply).not.toHaveBeenCalled();
    const dialog = screen.getByRole('dialog');
    const texts = confirmProjectIdMismatch('P-021', 'P-014', 'Modernización SCADA Planta Umaña');
    expect(dialog.textContent).toContain(texts.text);
    expect(within(dialog).getByRole('button', { name: texts.cancel })).toBeTruthy();
    await userEvent.click(within(dialog).getByRole('button', { name: texts.confirm }));
    expect(apply).toHaveBeenCalledWith({ token: 'tok-1', confirmed: true });
  });

  it('CR-40: cancelar la confirmación no aplica y deja la vista previa', async () => {
    const { client, apply } = scheduleClient({
      inspect: () => ok(preview({ confirmations: ['projectIdMismatch'], bookProjectId: 'P-021' })),
    });
    await openPreview(client);
    await userEvent.click(screen.getByRole('button', { name: 'Importar cronograma' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(apply).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Vista previa del cronograma' })).toBeTruthy();
  });

  it('CR-40: el ID del libro recortado llega como texto, nunca como marcado', async () => {
    const { client } = scheduleClient({
      inspect: () => ok(preview({ confirmations: ['projectIdMismatch'], bookProjectId: '<b>P-021</b>' })),
    });
    await openPreview(client);
    await userEvent.click(screen.getByRole('button', { name: 'Importar cronograma' }));
    expect(screen.getByRole('dialog').querySelector('b')).toBeNull();
  });

  it('CR-19: la primera tarea con referencia pide confirmar con el texto aprobado', async () => {
    const { client, apply } = scheduleClient({
      inspect: () => ok(preview({ confirmations: ['firstTaskWithReference'] })),
      apply: () => ok(result()),
    });
    await openPreview(client);
    await userEvent.click(screen.getByRole('button', { name: 'Importar cronograma' }));
    const dialog = screen.getByRole('dialog');
    const texts = confirmFirstTaskWithReference();
    expect(dialog.textContent).toContain(texts.text);
    expect(apply).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: texts.confirm }));
    expect(apply).toHaveBeenCalledWith({ token: 'tok-1', confirmed: true });
  });

  it('las dos confirmaciones juntas muestran los dos textos y se confirman de una vez', async () => {
    const { client, apply } = scheduleClient({
      inspect: () =>
        ok(
          preview({ confirmations: ['projectIdMismatch', 'firstTaskWithReference'], bookProjectId: 'P-021' }),
        ),
      apply: () => ok(result()),
    });
    await openPreview(client);
    await userEvent.click(screen.getByRole('button', { name: 'Importar cronograma' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog.textContent).toContain(confirmFirstTaskWithReference().text);
    expect(dialog.textContent).toContain('Este libro es del proyecto P-021');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Importar en P-014' }));
    expect(apply).toHaveBeenCalledTimes(1);
  });

  it('mientras importa dice «Importando…», inhabilita los botones y no repite la llamada', async () => {
    let finish: (value: unknown) => void = () => undefined;
    const { client, apply } = scheduleClient({
      inspect: () => ok(preview()),
      apply: () => new Promise((resolve) => (finish = resolve)) as never,
    });
    await openPreview(client);
    await userEvent.click(screen.getByRole('button', { name: 'Importar cronograma' }));
    const busy = screen.getAllByText('Importando…');
    expect(busy.length).toBeGreaterThan(0);
    expect((screen.getByRole('button', { name: 'Cancelar' }) as HTMLButtonElement).disabled).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: 'Importando…' }));
    expect(apply).toHaveBeenCalledTimes(1);
    finish({ ok: true, value: result() });
    expect(await screen.findByRole('heading', { name: 'Importación aplicada' })).toBeTruthy();
  });

  it('DraftPending al aplicar: muestra su texto y la vista previa sigue ahí', async () => {
    const text = 'Guarde o descarte los cambios del cronograma y vuelva a importar.';
    const { client } = scheduleClient({
      inspect: () => ok(preview()),
      apply: () => err('DraftPending', text),
    });
    await openPreview(client);
    await userEvent.click(screen.getByRole('button', { name: 'Importar cronograma' }));
    expect((await screen.findByRole('alert')).textContent).toContain(text);
    expect(screen.getByRole('heading', { name: 'Vista previa del cronograma' })).toBeTruthy();
  });

  it('PreviewExpired y PreviewStale piden elegir otro archivo; un texto técnico sale genérico', async () => {
    const a = scheduleClient({
      inspect: () => ok(preview()),
      apply: () =>
        err('PreviewStale', 'El cronograma cambió desde que leíste el libro. Elija el archivo otra vez.'),
    });
    const first = await openPreview(a.client);
    await userEvent.click(screen.getByRole('button', { name: 'Importar cronograma' }));
    expect((await screen.findByRole('alert')).textContent).toContain('El cronograma cambió');
    expect(screen.getByRole('button', { name: 'Elegir otro archivo' })).toBeTruthy();
    first.unmount();
    const b = scheduleClient({
      inspect: () => ok(preview()),
      apply: () => err('Unexpected', 'SqliteError: SQLITE_BUSY at C:\\x\\pulse.db'),
    });
    await openPreview(b.client);
    await userEvent.click(screen.getByRole('button', { name: 'Importar cronograma' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).not.toContain('SQLITE');
    expect(alert.textContent?.length).toBeGreaterThan(10);
  });
});

describe('T354: resultado y «Deshacer importación»', () => {
  const applied = (over: Parameters<typeof scheduleClient>[0] = {}) =>
    scheduleClient({
      inspect: () => ok(preview()),
      apply: () => ok(result()),
      status: () => undoOffer(),
      get: () => ok(viewWith(schedule([task({ id: '1' }), task({ id: '2' })]))),
      ...over,
    });

  async function importIt(
    client: ReturnType<typeof scheduleClient>['client'],
    onSaved: (v: ProjectView) => void = () => undefined,
  ) {
    showSchedule(client, view(), { onSaved });
    await userEvent.click(importButton());
    await screen.findByRole('heading', { name: 'Vista previa del cronograma' });
    await userEvent.click(screen.getByRole('button', { name: 'Importar cronograma' }));
    return screen.findByRole('heading', { name: 'Importación aplicada' });
  }

  it('el resultado cuenta lo agregado y lo llenado, dice la publicación y recibe el foco', async () => {
    const { client } = applied();
    const heading = await importIt(client);
    expect(document.activeElement).toBe(heading);
    const panel = heading.closest('section') as HTMLElement;
    expect(panel.textContent).toContain('1 tarea agregada');
    expect(panel.textContent).toContain('1 fecha clave agregada');
    expect(panel.textContent).toContain('1 campo llenado');
    expect(within(panel).getByText('Publicado')).toBeTruthy();
  });

  it('con la copia pendiente lo dice «Pendiente de publicar»', async () => {
    const { client } = applied({ apply: () => ok(result({ publication: 'Pendiente de publicar' })) });
    const heading = await importIt(client);
    expect(within(heading.closest('section') as HTMLElement).getByText('Pendiente de publicar')).toBeTruthy();
  });

  it('al aplicar, la pestaña relee el proyecto, avisa con onSaved y muestra el cronograma nuevo', async () => {
    const saved: ProjectView[] = [];
    const { client, get } = applied();
    await importIt(client, (v) => saved.push(v));
    await waitFor(() => expect(get).toHaveBeenCalledWith('P-014'));
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0]?.schedule.tasks).toHaveLength(2);
    await userEvent.click(screen.getByRole('button', { name: 'Ir al cronograma' }));
    expect(screen.getByRole('button', { name: 'Tabla' })).toBeTruthy();
    expect(screen.getByText('2 tareas · tope 250')).toBeTruthy();
  });

  it('CR-34: ofrece «Deshacer importación» cuando status trae source cronograma para este proyecto', async () => {
    const { client, undo } = applied({
      undo: () => ok({ restored: ['P-014'], removed: [], pending: [] }),
    });
    await importIt(client);
    await userEvent.click(await screen.findByRole('button', { name: 'Deshacer importación' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toBe(document.activeElement);
    expect(undo).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Deshacer importación' }));
    expect(undo).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('heading', { name: 'Importación deshecha' })).toBeTruthy();
  });

  it.each([
    ['source portafolio', () => undoOffer('portafolio')],
    ['otro proyecto', () => undoOffer('cronograma', ['P-099'])],
    ['sin nada que deshacer', () => ok({ undo: null })],
  ])('CR-34: sin oferta de deshacer si es %s', async (_name, status) => {
    const { client } = applied({ status });
    await importIt(client);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Deshacer importación' })).toBeNull());
  });

  it('CR-34: tras otra edición (guardar el cronograma) la oferta de deshacer desaparece', async () => {
    let offered = true;
    const { client, status } = applied({ status: () => (offered ? undoOffer() : ok({ undo: null })) });
    await importIt(client);
    await userEvent.click(screen.getByRole('button', { name: 'Ir al cronograma' }));
    expect(await screen.findByRole('button', { name: 'Deshacer importación' })).toBeTruthy();
    // Otra edición: se agrega una fecha de corte y se guarda; el registro de deshacer se invalida.
    offered = false;
    await userEvent.type(screen.getByLabelText('Fecha de corte del cronograma'), '2027-03-02');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar cronograma' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Deshacer importación' })).toBeNull());
    expect(status.mock.calls.length).toBeGreaterThan(1);
  });

  it('tras deshacer, un cronograma anterior con datos en la tarea madre no se muestra vacío', async () => {
    let restored = false;
    const legacy = schedule([task({ id: '1', progressPct: 40 }), task({ id: '1.1' })]);
    const { client } = applied({
      undo: () => {
        restored = true;
        return ok({ restored: ['P-014'], removed: [], pending: [] });
      },
      get: () => ok(viewWith(restored ? legacy : schedule([task({ id: '2' })]))),
    });
    await importIt(client);
    await userEvent.click(await screen.findByRole('button', { name: 'Deshacer importación' }));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Deshacer importación' }),
    );
    await screen.findByRole('heading', { name: 'Importación deshecha' });
    await userEvent.click(screen.getByRole('button', { name: 'Ir al cronograma' }));
    const row = screen.getByRole('button', { name: 'Editar tarea 1.1' }).closest('tr') as HTMLElement;
    expect(row.textContent).toContain('40');
  });

  it('un deshacer que falla con UndoStale lo dice y retira la oferta', async () => {
    const text = 'Ya no se puede deshacer: hubo otro cambio de datos después de importar.';
    const { client } = applied({ undo: () => err('UndoStale', text) });
    await importIt(client);
    await userEvent.click(await screen.findByRole('button', { name: 'Deshacer importación' }));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Deshacer importación' }),
    );
    expect((await screen.findByRole('alert')).textContent).toContain(text);
    expect(screen.queryByRole('button', { name: 'Deshacer importación' })).toBeNull();
  });
});

describe('T354: teclado y accesibilidad', () => {
  it('con el teclado: el botón abre la lectura, Escape cierra la confirmación y el foco vuelve a su botón', async () => {
    const { client } = scheduleClient({
      inspect: () => ok(preview({ confirmations: ['firstTaskWithReference'] })),
    });
    showSchedule(client, view());
    importButton().focus();
    await userEvent.keyboard('{Enter}');
    await screen.findByRole('heading', { name: 'Vista previa del cronograma' });
    const confirm = screen.getByRole('button', { name: 'Importar cronograma' });
    confirm.focus();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('dialog')).toBeTruthy();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Importar cronograma' }));
  });

  it('la vista previa recibe el foco en su encabezado', async () => {
    const { client } = scheduleClient({ inspect: () => ok(preview()) });
    await openPreview(client);
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('heading', { name: 'Vista previa del cronograma' }),
      ),
    );
  });

  it('axe: 0 violaciones en la pestaña, la vista previa, la confirmación y el resultado', async () => {
    const { client } = scheduleClient({
      inspect: () => ok(preview({ confirmations: ['projectIdMismatch'], bookProjectId: 'P-021' })),
      apply: () => ok(result()),
      status: () => undoOffer(),
    });
    showSchedule(client, view());
    await expectNoViolations();
    await userEvent.click(importButton());
    await screen.findByRole('heading', { name: 'Vista previa del cronograma' });
    await expectNoViolations();
    await userEvent.click(screen.getByRole('button', { name: 'Importar cronograma' }));
    await expectNoViolations();
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Importar en P-014' }),
    );
    await screen.findByRole('heading', { name: 'Importación aplicada' });
    await expectNoViolations();
  });
});

describe('T354: revisión (guardar tras recarga fallida, borrador y foco)', () => {
  it('si no se pudo releer el proyecto tras importar, guardar no pisa lo importado', async () => {
    const { client, update } = scheduleClient({
      inspect: () => ok(preview()),
      apply: () => ok(result()),
      get: () => err('Unexpected', 'fallo'),
    });
    showSchedule(client, view());
    await userEvent.click(importButton());
    await screen.findByRole('heading', { name: 'Vista previa del cronograma' });
    await userEvent.click(screen.getByRole('button', { name: 'Importar cronograma' }));
    await screen.findByRole('heading', { name: 'Importación aplicada' });
    await userEvent.click(screen.getByRole('button', { name: 'Ir al cronograma' }));
    await userEvent.type(screen.getByLabelText('Fecha de corte del cronograma'), '2027-03-02');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar cronograma' }));
    expect(update).not.toHaveBeenCalled();
    expect(screen.getByText(/no se actualizó/)).toBeTruthy();
  });

  it('al cancelar la vista previa el foco vuelve al botón de importar', async () => {
    const { client } = scheduleClient({ inspect: () => ok(preview()) });
    await openPreview(client);
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(document.activeElement).toBe(importButton()));
  });

  it('lo tecleado sin persistir se vacía como borrador antes de leer el libro', async () => {
    const { client, saveDraft, inspect } = scheduleClient({ inspect: () => ok({ canceled: true as const }) });
    showSchedule(client, view());
    await userEvent.type(screen.getByLabelText('Fecha de corte del cronograma'), '2027-03-02');
    await userEvent.click(importButton());
    await waitFor(() => expect(inspect).toHaveBeenCalled());
    expect(saveDraft).toHaveBeenCalled();
    expect(saveDraft.mock.invocationCallOrder.at(-1)).toBeLessThan(inspect.mock.invocationCallOrder[0] ?? 0);
  });
});
