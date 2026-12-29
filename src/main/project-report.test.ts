import { describe, expect, it } from 'vitest';
import { highRisk, portfolioProject } from '../modules/pmo/ui/portfolio/test-fixtures';
import { buildProjectReportData } from '../modules/pmo/report/project-data';
import { buildProjectReport, PROJECT_REPORT_CSP } from './project-report';

// HTML del reporte de Proyecto (spec reportes-gerencia, CR-12, CR-18). Todo inventado.

const html = (over = {}) =>
  buildProjectReport(
    buildProjectReportData(portfolioProject('P-001', over), {
      cutoff: '2027-03-01',
      generatedLabel: '2027-03-01 09:30',
    }),
  );

describe('reporte HTML de Proyecto', () => {
  it('trae salud, avance, presupuesto, riesgos altos, ruta, matriz, detalle plegado y tema', () => {
    const out = html({ raid: [highRisk('R-1')] });
    for (const text of [
      'Salud',
      'Avance',
      'Presupuesto',
      'Riesgos altos',
      'Puntos de Control',
      'probabilidad',
    ])
      expect(out).toContain(text);
    expect(out).toContain('<details');
    expect(out).toContain('id="theme"');
    expect(out).toContain('01/03/2027');
    expect(out).toContain(PROJECT_REPORT_CSP);
    expect(out).not.toMatch(/ style=|https?:\/\//);
  });

  it('el texto capturado se ve como texto', () => {
    const out = html({ general: { name: '<img src=x onerror=1>' } });
    expect(out).toContain('&lt;img src=x onerror=1&gt;');
    expect(out).not.toContain('<img src=x');
  });
});

it('las cifras y la matriz salen de los datos (CR-12)', () => {
  const data = buildProjectReportData(portfolioProject('P-001', { raid: [highRisk('R-1')] }), {
    cutoff: '2027-03-01',
    generatedLabel: '2027-03-01 09:30',
  });
  const out = buildProjectReport({
    ...data,
    progressPct: 41,
    executedPct: 63,
    approvedUsd: 1000,
    executedUsd: 630,
  });
  expect(out).toContain('41 %');
  expect(out).toContain('63 %');
  expect(out).toContain('USD 630 de USD 1000');
  expect(out).toMatch(/<div class="alto" title="Probabilidad \d, impacto \d">1<\/div>/);
});

describe('la ficha del reporte de proyecto es la del portafolio (reportes-pantallas, CR-01 a CR-03)', () => {
  const data = buildProjectReportData(portfolioProject('P-001', { raid: [highRisk('R-1')] }), {
    cutoff: '2027-03-01',
    generatedLabel: '2027-03-01 09:30',
  });
  const out = buildProjectReport({
    ...data,
    progressPct: 52,
    executedPct: 63,
    approvedUsd: 480000,
    executedUsd: 302000,
    matrix: [{ p: 1, i: 5, n: 3, z: 'Medio' }],
  });

  it('abre con las dos donas, la ruta y la matriz, y el detalle debajo', () => {
    expect(out).toContain('aria-label="Avance: 52 %"');
    expect(out).toContain('aria-label="Presupuesto ejecutado: 63 %"');
    const order = [
      'class="card c12 one"',
      'Ruta de Puntos de Control',
      'class="matrix"',
      'Riesgos altos (',
    ].map((t) => out.indexOf(t));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order[0]).toBeGreaterThan(-1);
    expect(out).not.toContain('class="card k');
  });

  it('pone la probabilidad a lo ancho y el impacto hacia arriba', () => {
    const cells = /<div class="matrix">(.*?)<\/div><\/div>/.exec(out)?.[1] ?? '';
    // Impacto 5 es la fila de arriba; probabilidad 1, la primera columna.
    expect(cells.startsWith('<div class="medio" title="Probabilidad 1, impacto 5">3</div>')).toBe(true);
  });

  it('escribe miles y fechas como el portafolio', () => {
    expect(out).toContain('USD 302.000 de USD 480.000');
    expect(out).toContain('generado 01/03/2027 09:30');
  });

  it('las señales y los hitos también salen en el PDF, que oculta lo plegado', () => {
    expect(out).toMatch(/<section class="card c12 more"><h2>Señales de salud e hitos<\/h2>.*<table>/s);
    expect(out).toMatch(/\.more\{display:none\}[\s\S]*@media print\{\.more\{display:block\}\}/);
  });
});

describe('lo que dibuja la ficha del reporte de proyecto (CR-01)', () => {
  const data = buildProjectReportData(portfolioProject('P-001'), {
    cutoff: '2027-03-01',
    generatedLabel: '2027-03-01 09:30',
  });
  const card = (over: object) => buildProjectReport({ ...data, ...over });
  const route = ['A', 'N', 'P', '', '', '', ''] as const;
  const next = (days: number) => ({ route: [...route], nextPc: { n: 3, date: '2027-03-01', days } });

  it('rellena la dona según el avance', () => {
    expect(card({ progressPct: 50 })).toContain('stroke-dasharray="150.8 301.6"');
  });

  it('marca la ruta: aprobado, no aplica y el próximo vencido o por vencer', () => {
    expect(card(next(-3))).toContain('PC1<br><span class="muted">✓</span>');
    expect(card(next(-3))).toContain('PC2<br><span class="muted">n/a</span>');
    expect(card(next(-3))).toContain('PC3<br><span class="muted">vencido</span>');
    expect(card(next(5))).toContain('PC3<br><span class="muted">en 5 d</span>');
  });

  it('en una planta muestra los puntos de cada paso', () => {
    const steps = [{ n: 1, name: 'Sitio', done: 2, active: 5, gateReady: false }];
    expect(card({ plant: { steps } })).toContain('P1<br><span class="muted">2/5</span>');
  });

  it('un proyecto cerrado dice Cerrado, y la causa de la salud se escribe', () => {
    expect(card({ closed: true })).toMatch(/<h2>P-001 · [^<]* Cerrado<\/h2>/);
    expect(card({ cause: 'Riesgos' })).toContain('La salud la define la señal de Riesgos.');
  });
});
