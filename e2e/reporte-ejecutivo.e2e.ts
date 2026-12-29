import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, type Page } from 'playwright-core';
import { afterAll, describe, expect, it } from 'vitest';
import { buildWorkbook, sampleProject } from '../src/modules/pmo/portfolio/test-fixtures';
import { closeGracefully, go, launch, pulse, Sandbox, type Session } from './harness';

// Spec reporte-ejecutivo, criterios 1 a 9: el reporte que la app publica en la carpeta del equipo se abre en un
// navegador real (Edge), sin red y bajo su propia política de contenido; el interruptor viene apagado.

const sandbox = new Sandbox();
afterAll(() => sandbox.cleanup());

const EVIL = '<script>alert(1)</script>';
const FILE = 'Reporte ejecutivo.html';

async function teamFolder(): Promise<string> {
  const team = sandbox.make('equipo');
  const first = sampleProject('P-201');
  first.general = { ...first.general, name: EVIL };
  const second = sampleProject('P-202');
  second.general = { ...second.general, name: 'Zeta de ejemplo' };
  mkdirSync(path.join(team, 'ana'), { recursive: true });
  writeFileSync(
    path.join(team, 'ana', 'PULSE_Ana.xlsx'),
    await buildWorkbook({ layout: 'original', author: 'Ana Pérez', projects: [first, second] }),
  );
  return team;
}

async function inBrowser(file: string, check: (page: Page) => Promise<void>): Promise<void> {
  const browser = await chromium.launch({ channel: 'msedge' });
  try {
    const context = await browser.newContext({ offline: true });
    const page = await context.newPage();
    const requests: string[] = [];
    const problems: string[] = [];
    page.on('request', (r) => requests.push(r.url()));
    page.on('dialog', (d) => {
      problems.push(`diálogo: ${d.message()}`);
      void d.dismiss();
    });
    page.on('pageerror', (error) => problems.push(error.message));
    // Una infracción de la política de contenido sale como error de consola: aquí cuenta como fallo.
    page.on('console', (m) => {
      if (m.type() === 'error' || m.type() === 'warning') problems.push(m.text());
    });
    await page.goto(pathToFileURL(file).href);
    await check(page);
    expect(problems).toEqual([]);
    expect(requests).toEqual([pathToFileURL(file).href]);
  } finally {
    await browser.close();
  }
}

async function open(session: Session, team: string): Promise<void> {
  const { page } = session;
  await pulse(page, 'setup.chooseTeamFolder');
  await page.reload();
  await go(page, '#/portafolio');
  await page.getByRole('tablist', { name: 'Secciones del Tablero' }).waitFor({ state: 'visible' });
  expect(existsSync(team)).toBe(true);
}

describe('e2e: reporte ejecutivo (criterios 1 a 9)', () => {
  it('viene apagado: la app no escribe el archivo hasta que el equipo lo enciende', async () => {
    const team = await teamFolder();
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: team });
    try {
      await open(session, team);
      await new Promise((r) => setTimeout(r, 1500));
      expect(readdirSync(team)).not.toContain(FILE);
      await pulse(session.page, 'setup.setExecutiveReport', true);
    } finally {
      await closeGracefully(session);
    }
    expect(readdirSync(team)).toContain(FILE);
    expect(readdirSync(team).filter((n) => n.startsWith('~$'))).toEqual([]);
  });

  it('se abre sin red ni infracciones: selector con buscador, ficha, filtro, tema, tabla plegada y texto escapado', async () => {
    const team = await teamFolder();
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: team });
    try {
      await open(session, team);
      await pulse(session.page, 'setup.setExecutiveReport', true);
    } finally {
      await closeGracefully(session);
    }
    const file = path.join(team, FILE);
    expect(readFileSync(file, 'utf8')).not.toContain(EVIL);
    await inBrowser(file, async (page) => {
      expect(await page.locator('img.logo').getAttribute('alt')).toBe('CMI');
      expect(await page.locator('#cut').textContent()).toMatch(
        /Corte \d{2}\/\d{2}\/\d{4} · generado \d{2}\/\d{2}\/\d{4} \d{2}:\d{2}/,
      );
      // Criterio 1: cada opción dice solo ID y nombre, y el marcado capturado se ve como texto.
      const options = await page.locator('#opts label').allTextContents();
      expect(options).toEqual(['P-201 · ' + EVIL, 'P-202 · Zeta de ejemplo']);
      expect(await page.locator('img').count()).toBe(1);
      expect(await page.locator('script').count()).toBe(2);
      expect(await page.locator('#k1').textContent()).toBe('2');
      await page.locator('#picker summary').click();
      await page.locator('#q').fill('zeta');
      expect(await page.locator('#opts label:not([hidden])').count()).toBe(1);
      // Cifras: se comparan con lo que sale de los datos incrustados (cálculo independiente del guion).
      const data = await page.evaluate(
        () =>
          JSON.parse(document.getElementById('pulse-data')?.textContent ?? '{}') as {
            projects: {
              health: string;
              progressPct: number | null;
              approvedUsd: number | null;
              executedUsd: number | null;
              highRisks: number;
            }[];
          },
      );
      const withProgress = data.projects.filter((p) => p.progressPct !== null);
      const average = Math.round(
        withProgress.reduce((n, p) => n + (p.progressPct ?? 0), 0) / Math.max(1, withProgress.length),
      );
      const approved = data.projects.reduce((n, p) => n + (p.approvedUsd ?? 0), 0);
      const executed = data.projects.reduce((n, p) => n + (p.executedUsd ?? 0), 0);
      expect(await page.locator('#k2').textContent()).toBe(
        withProgress.length === 0 ? 'Sin dato' : `${String(average)} %`,
      );
      expect(await page.locator('#k3').textContent()).toBe(
        approved > 0 ? `${String(Math.round((executed / approved) * 100))} %` : 'Sin dato',
      );
      expect(await page.locator('#k4').textContent()).toBe(
        String(data.projects.reduce((n, p) => n + p.highRisks, 0)),
      );
      // Criterio 2 y 3: un proyecto = su ficha; «Ver todo» lo deshace.
      await page.locator('#opts label:not([hidden]) input').check();
      expect(await page.locator('#one').isVisible()).toBe(true);
      expect(await page.locator('#one-b').innerText()).toMatch(/PC1[\s\S]*PC7/);
      expect(await page.locator('#one-b .matrix div').count()).toBe(25);
      expect(await page.locator('#k1').textContent()).toBe('1');
      await page.locator('#all').click();
      expect(await page.locator('#one').isVisible()).toBe(false);
      expect(await page.locator('#k1').textContent()).toBe('2');
      // Criterio 3: clic en la dona filtra por salud.
      const before = await page.locator('#k1').textContent();
      const first = data.projects[0]?.health ?? '';
      await page.locator('#dl button', { hasText: first }).click();
      expect(await page.locator('#k1').textContent()).toBe(
        String(data.projects.filter((p) => p.health === first).length),
      );
      expect(await page.locator('#dl button[aria-pressed=true]').count()).toBe(1);
      await page.locator('#all').click();
      expect(await page.locator('#dl button[aria-pressed=true]').count()).toBe(0);
      expect(await page.locator('#k1').textContent()).toBe(before);
      // Criterio 4: tema claro/oscuro.
      const theme = await page.evaluate(() => document.documentElement.dataset.theme);
      await page.locator('#theme').click();
      expect(await page.evaluate(() => document.documentElement.dataset.theme)).not.toBe(theme);
      // Criterio 5: la tabla va plegada y se abre.
      expect(await page.locator('#detail').evaluate((d) => (d as HTMLDetailsElement).open)).toBe(false);
      await page.locator('#detail summary').click();
      expect(await page.locator('#tb tr').count()).toBe(2);
    });
  });

  it('criterio 9: el botón HTML de Portafolio guarda a mano el mismo reporte', async () => {
    const team = await teamFolder();
    const target = path.join(sandbox.make('salida'), 'a-mano.html');
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: team });
    try {
      await open(session, team);
      await session.app.evaluate(({ dialog }, chosen) => {
        dialog.showSaveDialog = (() =>
          Promise.resolve({ canceled: false, filePath: chosen })) as typeof dialog.showSaveDialog;
      }, target);
      await session.page.getByRole('tab', { name: /^Portafolio/ }).click();
      await session.page.getByRole('button', { name: 'Exportar reporte' }).click();
      await session.page.getByRole('button', { name: 'HTML', exact: true }).click();
      await session.page.getByText('Reporte HTML guardado.').waitFor({ state: 'visible', timeout: 30_000 });
    } finally {
      await closeGracefully(session);
    }
    expect(readdirSync(team)).not.toContain(FILE);
    await inBrowser(target, async (page) => {
      expect(await page.locator('#k1').textContent()).toBe('2');
    });
  });

  it('la casilla del equipo está en la pantalla de la carpeta y se recuerda', async () => {
    const team = await teamFolder();
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: team });
    try {
      await open(session, team);
      await go(session.page, '#/carpeta');
      const box = session.page.getByRole('checkbox', { name: 'Este equipo publica el reporte ejecutivo' });
      await box.waitFor({ state: 'visible' });
      expect(await box.isChecked()).toBe(false);
      await box.check();
      await session.page.waitForFunction(() => !document.querySelector('input[type=checkbox]:disabled'));
      await session.page.reload();
      expect(
        await session.page
          .getByRole('checkbox', { name: 'Este equipo publica el reporte ejecutivo' })
          .isChecked(),
      ).toBe(true);
      await session.page.reload();
    } finally {
      await closeGracefully(session);
    }
    expect(readdirSync(team)).toContain(FILE);
  });
});
