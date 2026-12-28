import { describe, expect, it } from 'vitest';
import { NO_PLANT_FILTERS, plantsView } from '../modules/pmo/portfolio/plants';
import { CUT, sampleSet } from '../modules/pmo/ui/portfolio/plant-fixtures';
import { buildPlantsReport, PLANTS_REPORT_CSP } from './plants-report';

// HTML del reporte de Plantas (spec reportes-gerencia, CR-15, CR-17, CR-18). Todo inventado.

const view = (status: 'Verde' | null = null, projects = sampleSet()) =>
  plantsView(projects, { cutoff: CUT, includeClosed: false, filters: { ...NO_PLANT_FILTERS, status } });
const html = (v: ReturnType<typeof view>) =>
  buildPlantsReport(v, { cutoff: CUT, generatedLabel: 'hoy', filtersText: '' });

describe('reporte HTML de Plantas', () => {
  it('trae estado, avance, los 12 pasos por planta, fechas clave y atrasos; la ficha plegada, sin red', () => {
    const v = view();
    const out = html(v);
    for (const row of v.rows) expect(out).toContain(row.name);
    for (const text of ['Estatus por planta', 'Los 12 pasos por planta', 'Fechas clave', 'Puntos atrasados'])
      expect(out).toContain(text);
    expect(out.match(/<li class="st-/g)).toHaveLength(12 * v.rows.length);
    expect(out.match(/<details/g)).toHaveLength(v.rows.length);
    expect(out).toContain(PLANTS_REPORT_CSP);
    expect(out).toContain('id="theme"');
    expect(out).not.toMatch(/ style=|https?:\/\//);
  });

  it('conserva lo que traía la hoja anterior: próximas fechas, alertas, criterio y la ficha completa', () => {
    const v = view();
    const out = html(v);
    for (const text of [
      'Próximas fechas clave (30 días)',
      'Otras alertas',
      'Cómo se decide el estatus',
      'tickets abiertos',
      'pendientes sin fecha',
      'puntos del Checklist',
    ])
      expect(out).toContain(text);
    expect(v.milestones.length).toBeGreaterThan(0);
    const row = v.rows.find((r) => r.late.length > 0) ?? v.rows[0];
    const start = out.indexOf(`<summary>Ficha de ${row?.name ?? ''}</summary>`);
    expect(start).toBeGreaterThan(-1);
    const sheet = out.slice(start, out.indexOf('</details>', start));
    for (const text of [
      'Fechas clave',
      `Puntos atrasados (${String(row?.late.length)})`,
      'puntos del Checklist',
      'COD',
    ])
      expect(sheet).toContain(text);
  });

  it('distingue sin plantas publicadas, solo ilegibles y filtros sin resultado', () => {
    const none = html(view(null, []));
    expect(none).toContain('No hay plantas publicadas en la carpeta del equipo.');
    const [bad] = sampleSet() as [ReturnType<typeof sampleSet>[number]];
    delete bad.plantReport;
    bad.plantIssue = 'Levantamiento ilegible';
    const only = html(view(null, [bad]));
    expect(only).toContain('Levantamiento ilegible');
    expect(only).not.toContain('Ninguna planta cumple los filtros.');
  });

  it('para PDF las fichas van abiertas al final; en HTML, plegadas', () => {
    const v = view();
    expect(html(v)).not.toContain('<details class="card c12" open>');
    const pdf = buildPlantsReport(v, {
      cutoff: CUT,
      generatedLabel: 'hoy',
      filtersText: '',
      openSheets: true,
    });
    expect(pdf.match(/<details class="card c12" open>/g)).toHaveLength(v.rows.length);
  });

  it('sin plantas que cumplan lo dice; el texto capturado se ve como texto', () => {
    const amber = plantsView(sampleSet(), {
      cutoff: CUT,
      includeClosed: false,
      filters: { ...NO_PLANT_FILTERS, type: 'No existe' },
    });
    expect(html(amber)).toContain('Ninguna planta cumple los filtros.');
    const projects = sampleSet();
    for (const p of projects) p.general.name = '<img src=x>';
    const out = html(view(null, projects));
    expect(out).toContain('&lt;img src=x&gt;');
    expect(out).not.toContain('<img src=x>');
  });
});
