import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import type { ExecutiveData, ExecutiveProject } from '../modules/pmo/report/executive-data';
import { buildExecutivePrint, EXECUTIVE_PRINT_CSP } from './executive-print';
import { buildExecutiveReport } from './executive-report';

// PDF del Portafolio (CR-16): el mismo contenido que el HTML ejecutivo. Todo inventado.

const project = (key: string, over: Partial<ExecutiveProject> = {}): ExecutiveProject => ({
  key,
  name: `Proyecto ${key}`,
  health: 'Saludable',
  phase: 'Ejecución',
  progressPct: 40,
  executedPct: 30,
  approvedUsd: 1000,
  executedUsd: 300,
  highRisks: 0,
  nextPc: { n: 2, date: '2027-03-11', days: 10 },
  route: ['A', 'P', '', '', '', '', ''],
  matrix: [],
  plant: null,
  ...over,
});

const data = (projects: ExecutiveProject[]): ExecutiveData => ({
  cutoff: '2027-03-01',
  generatedLabel: '2027-03-01 09:30',
  projects,
});

const many = data([
  project('P-001', { highRisks: 2, health: 'Crítico', approvedUsd: 250000, executedUsd: 90000 }),
  project('P-002', { progressPct: null, phase: null, nextPc: { n: 3, date: null, days: null } }),
  project('P-003', { progressPct: 77, highRisks: 5, nextPc: { n: 1, date: '2027-02-20', days: -9 } }),
]);

/** El HTML ejecutivo ya dibujado por su propio guion. */
const drawn = (d: ExecutiveData): Document =>
  new JSDOM(buildExecutiveReport(d), {
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    beforeParse: (w) => {
      Object.assign(w, { matchMedia: () => ({ matches: false }) });
    },
  }).window.document;
const printed = (d: ExecutiveData): Document => new JSDOM(buildExecutivePrint(d)).window.document;

describe('buildExecutivePrint', () => {
  it('escribe la hora de generación como los demás reportes (reportes-pantallas, CR-03)', () => {
    expect(printed(many).querySelector('header')?.textContent).toContain('generado 01/03/2027 09:30');
  });

  it('da las mismas cifras de resumen y el mismo detalle que el HTML ejecutivo', () => {
    const html = drawn(many);
    const pdf = printed(many);
    const text = (id: string) => html.getElementById(id)?.textContent ?? '';
    expect([...pdf.querySelectorAll('.k b')].map((b) => b.textContent)).toEqual(
      ['k1', 'k2', 'k3', 'k4'].map(text),
    );
    const notes = [...pdf.querySelectorAll('.k')].map((k) => k.lastElementChild?.textContent);
    expect(notes[0]).toBe(text('k1b'));
    expect(notes[2]).toBe(text('k3b'));
    const cells = (row: Element) =>
      [...row.children].map((c) => c.textContent?.replace(/\d{2}\/\d{2}\/\d{4}|\d{4}-\d{2}-\d{2}/, 'F'));
    const detail = [...pdf.querySelectorAll('.card')].find(
      (c) => c.querySelector('h2')?.textContent === 'Detalle',
    );
    expect([...(detail?.querySelectorAll('tbody tr') ?? [])].map(cells)).toEqual(
      [...html.querySelectorAll('#tb tr')].map(cells),
    );
  });

  it('da la misma salud, fases, riesgos y Puntos de Control que el HTML ejecutivo', () => {
    const html = drawn(many);
    const pdf = printed(many);
    const section = (title: string): Element | undefined =>
      [...pdf.querySelectorAll('.card')].find((c) => c.querySelector('h2')?.textContent === title);
    const rows = (title: string) =>
      [...(section(title)?.querySelectorAll('.g') ?? [])].map((r) => [
        r.firstElementChild?.textContent,
        r.lastElementChild?.textContent,
      ]);
    const drawnRows = (id: string) =>
      [...html.querySelectorAll(`#${id} .row`)].map((r) => [
        r.firstElementChild?.textContent,
        r.lastElementChild?.textContent,
      ]);
    expect(rows('Proyectos por fase')).toEqual(drawnRows('phase'));
    expect(rows('Riesgos altos por proyecto')).toEqual(drawnRows('risk'));
    expect(
      [...(section('Salud')?.querySelectorAll('tbody td:last-child') ?? [])].map((td) => td.textContent),
    ).toEqual([...html.querySelectorAll('#dl button')].map((b) => b.textContent?.split(' · ')[1]));
    expect(
      [...(section('Próximos Puntos de Control')?.querySelectorAll('tbody tr') ?? [])].map(
        (tr) =>
          `${tr.children[0]?.textContent ?? ''} · ${(tr.children[1]?.textContent ?? '').split(' · ')[0] ?? ''}`,
      ),
    ).toEqual([...html.querySelectorAll('#line .pin b')].map((b) => b.textContent));
  });

  it('trae las mismas secciones, sin guion propio de datos ni estilos en línea', () => {
    const titles = [...printed(many).querySelectorAll('h2')].map((h) => h.textContent);
    expect(titles).toEqual([
      'Salud',
      'Avance frente a presupuesto',
      'Proyectos por fase',
      'Riesgos altos por proyecto',
      'Próximos Puntos de Control',
      'Detalle',
    ]);
    const out = buildExecutivePrint(many);
    expect(out).toContain(`content="${EXECUTIVE_PRINT_CSP}"`);
    expect(out).not.toMatch(/\sstyle=|pulse-data/);
    expect(out).toContain('vencido hace 9 d');
    expect(out).toContain('1 sin fecha planeada.');
  });

  it('con un solo proyecto añade su ruta y su matriz; con uno de planta, sus pasos', () => {
    const one = buildExecutivePrint(data([project('P-001', { matrix: [{ p: 4, i: 5, n: 3, z: 'Alto' }] })]));
    expect(one).toContain('PC2: en 10 d');
    expect(one).toContain('<td class="z-Alto">3</td>');
    const plant = buildExecutivePrint(
      data([
        project('PL-1', {
          route: null,
          nextPc: null,
          plant: { steps: [{ n: 1, name: 'Paso', done: 1, active: 4, gateReady: false }] },
        }),
      ]),
    );
    expect(plant).toContain('P1 Paso: 1/4');
  });

  it('escapa el texto capturado y dice cuándo no hay proyectos', () => {
    expect(buildExecutivePrint(data([project('P-1', { name: '<img src=x>' })]))).not.toContain('<img src=x');
    expect(buildExecutivePrint(data([]))).toContain('No hay proyectos con estos filtros.');
    expect(buildExecutivePrint({ ...data([]), filtersText: 'Gerente: <b>' })).toContain(
      'Filtros: Gerente: &lt;b&gt;',
    );
  });
});
