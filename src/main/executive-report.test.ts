import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { ExecutiveData, ExecutiveProject } from '../modules/pmo/report/executive-data';
import { buildExecutiveReport, dataFingerprint, EXECUTIVE_CSP } from './executive-report';

// Generador del reporte ejecutivo (spec reporte-ejecutivo, criterios 4 a 6). Todo inventado.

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

const data = (projects: ExecutiveProject[] = [project('P-001')]): ExecutiveData => ({
  cutoff: '2027-03-01',
  generatedLabel: '2027-03-01 09:30',
  projects,
});

const sha = (text: string) => `'sha256-${createHash('sha256').update(text).digest('base64')}'`;
const blocks = (html: string, tag: string) =>
  [...html.matchAll(new RegExp(`<${tag}(?: [^>]*)?>([\\s\\S]*?)</${tag}>`, 'g'))].map((m) => m[1] ?? '');
const payload = (html: string): ExecutiveData & { phases: string[] } => {
  const json = /<script type="application\/json" id="pulse-data">([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '';
  return JSON.parse(json) as ExecutiveData & { phases: string[] };
};

describe('buildExecutiveReport', () => {
  it('es un solo archivo sin red: la política cierra todo salvo su guion, su estilo y el logo', () => {
    const html = buildExecutiveReport(data());
    expect(EXECUTIVE_CSP).toContain("default-src 'none'");
    expect(EXECUTIVE_CSP).toContain('img-src data:');
    expect(EXECUTIVE_CSP).not.toMatch(/unsafe-inline|unsafe-eval|https?:/);
    expect(html).toContain(`content="${EXECUTIVE_CSP}"`);
    expect(html).not.toMatch(/(src|href)="https?:/);
    expect(html).not.toMatch(/\son[a-z]+=/);
    expect(html).not.toMatch(/\sstyle=/);
  });

  it('el guion y el estilo fijos llevan el hash que la política autoriza', () => {
    const html = buildExecutiveReport(data());
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1] ?? '');
    expect(scripts).toHaveLength(1);
    expect(EXECUTIVE_CSP).toContain(sha(scripts[0] ?? ''));
    expect(EXECUTIVE_CSP).toContain(sha(blocks(html, 'style')[0] ?? ''));
  });

  it('el guion no cambia con los datos', () => {
    const a = buildExecutiveReport(data());
    const b = buildExecutiveReport(data([project('P-9', { name: 'Otro' })]));
    expect(/<script>([\s\S]*?)<\/script>/.exec(a)?.[1]).toBe(/<script>([\s\S]*?)<\/script>/.exec(b)?.[1]);
  });

  it('un texto capturado con marcado no sale como marcado ni cierra el bloque de datos', () => {
    const evil = `</script><img src=x onerror=alert(1)>"'&\u2028`;
    const html = buildExecutiveReport(data([project('P-1', { name: evil })]));
    expect(html).not.toContain('<img src=x');
    expect(html.match(/<\/script>/g)).toHaveLength(2);
    expect(payload(html).projects[0]?.name).toBe(evil);
    expect(html).not.toContain('\u2028');
  });

  it('el título y la fecha de corte salen escapados', () => {
    const html = buildExecutiveReport(data());
    expect(html).toContain('<title>Reporte ejecutivo · Portafolio</title>');
    expect(payload(html).cutoff).toBe('2027-03-01');
    const hostile = buildExecutiveReport({ ...data(), cutoff: '</script><b>' });
    expect(hostile.match(/<\/script>/g)).toHaveLength(2);
  });

  it('lleva el logo de CMI embebido, el botón de tema y las siete fases', () => {
    const html = buildExecutiveReport(data());
    expect(html).toMatch(/<img class="logo" alt="CMI" src="data:image\/png;base64,[A-Za-z0-9+/=]+">/);
    expect(html).toContain('id="theme"');
    expect(payload(html).phases).toHaveLength(7);
  });

  it('el guion arma todo con texto, nunca con marcado', () => {
    const html = buildExecutiveReport(data());
    const script = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '';
    expect(script).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(|new Function/);
    expect(script).toContain('textContent');
  });

  it('lleva el selector con buscador, «Ver todo» y la tabla plegada', () => {
    const html = buildExecutiveReport(data());
    expect(html).toContain('id="q"');
    expect(html).toContain('id="all"');
    expect(html).toMatch(/<details[^>]*id="detail"/);
    expect(html).not.toMatch(/<details[^>]*id="detail"[^>]* open/);
  });
});

describe('dataFingerprint', () => {
  it('no cambia con la hora de generación', () => {
    expect(dataFingerprint(data())).toBe(dataFingerprint({ ...data(), generatedLabel: 'otra hora' }));
  });

  it('cambia con cualquier dato', () => {
    const base = dataFingerprint(data());
    expect(dataFingerprint(data([project('P-001', { progressPct: 41 })]))).not.toBe(base);
    expect(dataFingerprint({ ...data(), cutoff: '2027-03-02' })).not.toBe(base);
  });

  it('va dentro del archivo, para saber si ya está al día', () => {
    expect(buildExecutiveReport(data())).toContain(`data-fingerprint="${dataFingerprint(data())}"`);
  });
});
