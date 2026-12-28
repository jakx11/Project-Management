// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { ok, PDF_DOC } from '../../../../renderer/test-utils';
import { task } from '../../schedule/test-fixtures';
import { scheduleClient, showSchedule, viewWith } from './schedule-test-utils';

// «Generar…» (spec reportes-gerencia, CR-01 y CR-10).

afterEach(cleanup);

const data = () => viewWith({ cutoffDate: null, baseline: null, tasks: [task({ id: '1' })], keyDates: [] });
const open = () => userEvent.click(screen.getByRole('button', { name: 'Generar…' }));

describe('CR-01: Generar…', () => {
  it('ofrece las tres opciones y reemplaza los dos botones anteriores', async () => {
    showSchedule(scheduleClient().client, data());
    expect(screen.queryByRole('button', { name: 'Exportar reporte' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Exportar cronograma a Excel' })).toBeNull();
    await open();
    for (const name of ['Reporte HTML', 'Reporte PDF', 'Archivo Excel'])
      expect(screen.getByRole('button', { name })).toBeTruthy();
  });

  it('el Excel se pide como antes, sin comentario', async () => {
    const api = scheduleClient();
    showSchedule(api.client, data());
    await open();
    await userEvent.click(screen.getByRole('button', { name: 'Archivo Excel' }));
    expect(api.exportExcel).toHaveBeenCalledWith('P-014');
    expect(api.report).not.toHaveBeenCalled();
  });

  it('el comentario viaja con el reporte y no queda para la próxima vez', async () => {
    const api = scheduleClient({ report: () => ok(PDF_DOC) });
    showSchedule(api.client, data());
    await open();
    await userEvent.type(
      screen.getByRole('textbox', { name: /Comentario para el comité/ }),
      'Decidir proveedor',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Reporte PDF' }));
    expect(api.report).toHaveBeenCalledWith({
      projectId: 'P-014',
      format: 'pdf',
      comment: 'Decidir proveedor',
    });
    expect(await screen.findByRole('dialog', { name: 'Vista previa del PDF' })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    await open();
    expect((screen.getByRole('textbox', { name: /Comentario/ }) as HTMLTextAreaElement).value).toBe('');
  });
});
