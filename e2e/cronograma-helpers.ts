import type { Page } from 'playwright-core';
import { go, SCADA_ID } from './harness';

// Pasos comunes de los recorridos del cronograma (T360 y T362): abrir la pestaña, cambiar de vista, agregar una tarea
// por su diálogo y guardar.

export const CRONOGRAMA = `#/p/${SCADA_ID}/cronograma`;
export const SAVED = 'Guardado exitosamente';

export const openTab = async (page: Page): Promise<void> => {
  await go(page, CRONOGRAMA);
  await page.getByRole('heading', { name: 'Tareas' }).waitFor({ state: 'visible' });
};

export const showView = (page: Page, name: string) =>
  page
    .getByRole('group', { name: 'Vista del cronograma' })
    .getByRole('button', { name, exact: true })
    .click();

/** Agrega una tarea en la fila nueva de la tabla (lo escrito queda en el borrador hasta guardar). */
export async function addTask(
  page: Page,
  task: { activity: string; start: string; end: string; milestone: boolean },
): Promise<void> {
  await page.getByRole('button', { name: 'Agregar tarea', exact: true }).first().click();
  // Con valores de referencia, la primera tarea pide una confirmación antes de la fila.
  const first = page.getByRole('button', { name: 'Agregar la primera tarea' });
  if (await first.isVisible().catch(() => false)) await first.click();
  const row = page.getByRole('row', { name: 'Tarea nueva' });
  await row.waitFor({ state: 'visible' });
  await row.getByLabel('Actividad de la tarea nueva').fill(task.activity);
  await row.getByLabel('Responsable de la tarea nueva').fill('PMO');
  await row.getByLabel('Inicio planificado de la tarea nueva').fill(task.start);
  await row.getByLabel('Fin planificado de la tarea nueva').fill(task.end);
  await row.getByRole('button', { name: /^Agregar/ }).click();
  await row.waitFor({ state: 'detached' });
  if (!task.milestone) return;
  // «Hito» solo se marca en el editor de la tarea ya creada.
  await page
    .getByRole('button', { name: /^Editar tarea / })
    .last()
    .click();
  const dialog = page.getByRole('dialog', { name: /^Editar tarea/ });
  await dialog.getByRole('radio', { name: 'Sí', exact: true }).check();
  await dialog.getByRole('button', { name: /^Aplicar a la tarea/ }).click();
  await dialog.waitFor({ state: 'detached' });
}

export async function saveSchedule(page: Page): Promise<void> {
  const save = page.getByRole('button', { name: 'Guardar cronograma' });
  await save.scrollIntoViewIfNeeded();
  await save.click();
  await page.getByText(SAVED).first().waitFor({ state: 'visible' });
}
