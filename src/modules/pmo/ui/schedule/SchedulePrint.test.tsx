// @vitest-environment jsdom
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { err, ok, PDF_DOC } from '../../../../renderer/test-utils';
import { schedule, task } from '../../schedule/test-fixtures';
import { scheduleClient, showSchedule, viewWith } from './schedule-test-utils';

const view = () =>
  viewWith(
    schedule([task({ id: '1', plannedStart: '2027-03-01', plannedEnd: '2027-03-05', owner: 'PMO' })], {
      baseline: { version: 'v1', date: '2027-02-01' },
    }),
  );

const print = () => screen.getByRole('button', { name: /Exportar reporte|Preparando/ });

describe('T337: impresión del cronograma', () => {
  it('el encabezado impreso lleva el nombre del proyecto, la fecha de corte usada y la versión de la línea base', () => {
    showSchedule(scheduleClient().client, view());
    const head = document.querySelector('.cr-print-head') as HTMLElement;
    expect(head.textContent).toContain('Modernización SCADA Planta Umaña');
    expect(head.textContent).toContain('P-014');
    expect(head.textContent).toContain('Fecha de corte: 2027-03-10 (hoy)');
    expect(head.textContent).toContain('Línea base: v1');
    expect(head.textContent).toContain('Tabla');
    expect(head.getAttribute('aria-hidden')).toBe('true');
  });

  it('sin línea base el encabezado lo dice, y con corte capturado no dice «hoy»', () => {
    const v = viewWith(schedule([task({ id: '1' })], { cutoffDate: '2027-03-01' }));
    showSchedule(scheduleClient().client, v);
    const head = document.querySelector('.cr-print-head') as HTMLElement;
    expect(head.textContent).toContain('Fecha de corte: 2027-03-01');
    expect(head.textContent).not.toContain('(hoy)');
    expect(head.textContent).toContain('Línea base: sin línea base');
  });

  it('el botón llama schedule.exportPdf con la vista que está en pantalla', async () => {
    const { client, exportPdf } = scheduleClient();
    showSchedule(client, view());
    await userEvent.click(print());
    await userEvent.click(screen.getByRole('button', { name: 'PDF' }));
    expect(exportPdf).toHaveBeenLastCalledWith({ projectId: 'P-014', view: 'tabla' });
    await userEvent.click(screen.getByRole('button', { name: 'Gantt' }));
    await userEvent.click(print());
    await userEvent.click(screen.getByRole('button', { name: 'PDF' }));
    expect(exportPdf).toHaveBeenLastCalledWith({ projectId: 'P-014', view: 'gantt' });
    await userEvent.click(screen.getByRole('button', { name: 'Fechas clave' }));
    await userEvent.click(print());
    await userEvent.click(screen.getByRole('button', { name: 'PDF' }));
    expect(exportPdf).toHaveBeenLastCalledWith({ projectId: 'P-014', view: 'fechas' });
    await userEvent.click(screen.getByRole('button', { name: 'Resumen' }));
    await userEvent.click(print());
    await userEvent.click(screen.getByRole('button', { name: 'PDF' }));
    expect(exportPdf).toHaveBeenLastCalledWith({ projectId: 'P-014', view: 'resumen' });
  });

  it('muestra «PDF guardado.» al terminar y nada si se cancela el cuadro', async () => {
    const saved = scheduleClient();
    showSchedule(saved.client, view());
    await userEvent.click(print());
    await userEvent.click(screen.getByRole('button', { name: 'PDF' }));
    expect(screen.queryByText('PDF guardado.')).toBeNull();
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar PDF' }));
    expect(await screen.findByText('PDF guardado.')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('cancelar el cuadro de guardar no muestra ni aviso ni error', async () => {
    const { client, exportPdf } = scheduleClient({ savePdf: () => ok({ saved: false }) });
    showSchedule(client, view());
    await userEvent.click(print());
    await userEvent.click(screen.getByRole('button', { name: 'PDF' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar PDF' }));
    expect(exportPdf).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('dialog', { name: 'Vista previa del PDF' })).toBeTruthy();
    expect(screen.queryByText('PDF guardado.')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CR-27: CannotWrite se muestra con el texto aprobado, sin ruta técnica, y nada se pierde', async () => {
    const text = 'No se pudo guardar el archivo. Si está abierto en Excel, ciérrelo y vuelva a intentarlo.';
    const { client } = scheduleClient({ exportPdf: () => err('CannotWrite', text) });
    showSchedule(client, view());
    await userEvent.click(print());
    await userEvent.click(screen.getByRole('button', { name: 'PDF' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain(text);
    expect(screen.getByText('Sin cambios.')).toBeTruthy();
  });

  it('un mensaje con ruta técnica se sustituye por el texto genérico', async () => {
    const { client } = scheduleClient({
      exportPdf: () => err('PdfFailed', 'EBUSY: resource busy, open C:\\Users\\ana\\x.pdf'),
    });
    showSchedule(client, view());
    await userEvent.click(print());
    await userEvent.click(screen.getByRole('button', { name: 'PDF' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('No se pudo guardar el PDF. Vuelva a intentarlo.');
  });

  it('aria-disabled mientras trabaja: sigue enfocable y no hace una segunda petición', async () => {
    let release: (
      value: ReturnType<typeof ok<typeof PDF_DOC>> extends Promise<infer R> ? R : never,
    ) => void = () => undefined;
    const pending = new Promise<Awaited<ReturnType<typeof ok<typeof PDF_DOC>>>>((resolve) => {
      release = resolve;
    });
    const { client, exportPdf } = scheduleClient({ exportPdf: () => pending });
    showSchedule(client, view());
    await userEvent.click(print());
    await userEvent.click(screen.getByRole('button', { name: 'PDF' }));
    const busy = screen.getByRole('button', { name: 'Preparando…' });
    expect(busy.getAttribute('aria-disabled')).toBe('true');
    expect((busy as HTMLButtonElement).disabled).toBe(false);
    await userEvent.click(busy);
    expect(exportPdf).toHaveBeenCalledTimes(1);
    release({ ok: true, value: PDF_DOC });
    expect(await screen.findByRole('button', { name: 'Exportar reporte' })).toBeTruthy();
  });

  it('la tabla impresa trae todas las columnas capturadas, solo en papel', async () => {
    showSchedule(scheduleClient().client, view());
    const sheet = document.querySelector('.cr-print-table') as HTMLElement;
    const heads = within(sheet)
      .getAllByRole('columnheader', { hidden: true })
      .map((h) => h.textContent);
    expect(heads).toEqual([
      'ID',
      'Fase',
      'Actividad',
      'Responsable',
      'Hito',
      'Dep.',
      'Días',
      'Inicio planificado',
      'Fin planificado',
      'Inicio real',
      'Fin real',
      '%',
      'Estado',
    ]);
    expect(sheet.getAttribute('aria-hidden')).toBe('true');
  });
});
