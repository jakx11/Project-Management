import { render } from '@testing-library/react';
import axe from 'axe-core';
import { expect } from 'vitest';
import { App } from './App';
import type { Client, Result, SetupState } from './api';

// Ayudas de las pruebas de componente: un cliente falso de `window.pulse`, el arranque de la app y la auditoría axe.

export const ok = <T,>(value: T): Promise<Result<T>> => Promise.resolve({ ok: true, value });
export const err = (code: string, message: string): Promise<Result<never>> =>
  Promise.resolve({ ok: false, code, message });

type Overrides = { [G in keyof Client]?: Partial<Client[G]> };

/** Cliente falso: lo que una prueba no define responde «Unexpected», para que un olvido falle a la vista. */
export function fakeClient(overrides: Overrides = {}): Client {
  const unexpected = () => err('Unexpected', 'Operación no simulada en la prueba.');
  const group = <G extends keyof Client>(name: G, keys: (keyof Client[G])[]): Client[G] =>
    Object.fromEntries(
      keys.map((k) => [
        k,
        (overrides[name] as Record<string, unknown> | undefined)?.[k as string] ?? unexpected,
      ]),
    ) as Client[G];
  return {
    setup: group('setup', [
      'getState',
      'chooseTeamFolder',
      'setTheme',
      'setSidebar',
      'setSubfolder',
      'setExecutiveReport',
    ]),
    projects: group('projects', ['list', 'proposeId', 'create', 'get', 'update', 'reassignId', 'delete']),
    drafts: group('drafts', ['save', 'get', 'discard']),
    params: group('params', ['get', 'save']),
    export: group('export', ['toExcel']),
    plant: group('plant', ['exportExcel']),
    recovery: group('recovery', ['scan', 'apply', 'rebuild']),
    teamFolder: group('teamFolder', ['problems']),
    portfolio: group('portfolio', ['load', 'exportPdf']),
    import: group('import', ['inspect', 'apply', 'undo', 'status']),
    schedule: group('schedule', ['exportExcel', 'report']),
    scheduleImport: group('scheduleImport', ['inspect', 'apply']),
    transfer: group('transfer', ['exportExcel', 'exportPdf']),
    report: {
      saveHtml: () => ok({ saved: true }),
      portfolio: ((r: { format: string }) =>
        r.format === 'pdf' ? ok(PDF_DOC) : ok({ saved: true })) as Client['report']['portfolio'],
      project: () => ok({ saved: true }),
      risks: () => ok({ saved: true }),
      milestones: () => ok({ saved: true }),
      plants: () => ok({ saved: true }),
      ...overrides.report,
    } as Client['report'],
    pdf: {
      save: () => ok({ saved: true }),
      discard: () => ok(null),
      ...overrides.pdf,
    } as Client['pdf'],
  };
}

export const setupState = (patch: Partial<SetupState> = {}): SetupState => ({
  teamFolderAvailable: false,
  theme: 'dark',
  sidebarCollapsed: false,
  author: 'landino',
  appVersion: '1.0.0',
  dbState: 'ok',
  ...patch,
});

export function renderApp(client: Client, hash = '') {
  // El documento de jsdom nace sin lo que ya trae index.html: idioma y título.
  document.documentElement.lang = 'es';
  document.title = 'PULSE PMO';
  window.location.hash = hash;
  return render(<App client={client} />);
}

/** WCAG 2.2 AA con axe-core. El contraste no se mide aquí (jsdom no calcula estilos): lo cubren los tokens de DESIGN.md. */
export async function expectNoViolations(root: Element = document.documentElement) {
  const results = await axe.run(root, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    rules: { 'color-contrast': { enabled: false } },
  });
  expect(
    results.violations.map(
      (v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(' | ')})`,
    ),
  ).toEqual([]);
}

/**
 * Nombres de los campos marcados como obligatorios dentro de `root` (CR-02 y CR-03): los que llevan `aria-required`.
 * De paso comprueba que la marca visible (`.req`) y la anunciada no se separen.
 */
export function requiredFields(root: Element): string[] {
  const names = [...root.querySelectorAll<HTMLInputElement>('[aria-required="true"]')].map((el) => {
    const label = el.labels?.[0];
    // Con rótulo visible, el asterisco es obligatorio; en las celdas de tabla y los rótulos solo para lectores (`sr`) lo lleva el encabezado.
    if (label !== undefined && el.getAttribute('aria-label') === null && !label.classList.contains('sr'))
      expect(label.classList.contains('req'), label.textContent ?? '').toBe(true);
    const name = el.getAttribute('aria-label') ?? label?.textContent ?? '';
    return name.replace(/\s+/g, ' ').trim();
  });
  const marked = root.querySelectorAll('label.req').length;
  expect(marked).toBeLessThanOrEqual(names.length);
  return names;
}

/** El PDF que devuelven los clientes falsos al exportar (la vista previa lo recibe en memoria). */
export const PDF_DOC = { id: 'pdf-1', name: 'reporte.pdf', pdf: new Uint8Array([37, 80, 68, 70]) };
