import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { buildScheduleReportData } from '../modules/pmo/report/schedule-data';
import { keyDate, schedule, task } from '../modules/pmo/schedule/test-fixtures';
import type { ScheduleData } from '../modules/pmo/schedule/types';
import { buildScheduleReport, SCHEDULE_REPORT_CSP } from './schedule-report';

// HTML del cronograma (spec reportes-gerencia, CR-02, CR-04, CR-06 a CR-11 y CR-18). Todo inventado.

const sample = schedule(
  [
    task({
      id: '1',
      phase: 4,
      owner: 'Proveedor',
      plannedStart: '2027-03-01',
      plannedEnd: '2027-03-20',
      baselineStart: '2027-03-01',
      baselineEnd: '2027-03-12',
      actualStart: '2027-03-01',
      progressPct: 30,
    }),
    task({ id: '2', phase: 4, isMilestone: true, plannedEnd: '2027-03-25', baselineEnd: '2027-03-25' }),
  ],
  { keyDates: [keyDate({ name: 'Energización', plannedDate: '2027-04-01' })] },
);

const report = (s: ScheduleData = sample, comment = '', name = 'Proyecto inventado'): string =>
  buildScheduleReport({
    projectId: 'P-001',
    name,
    comment,
    generatedLabel: '10/03/2027 09:00',
    data: buildScheduleReportData({
      schedule: s,
      history: [{ day: '2027-03-08', plannedPct: 60, actualPct: 20 }],
      cutoff: '2027-03-10',
      steps: null,
    }),
  });

const sha = (text: string) => `'sha256-${createHash('sha256').update(text).digest('base64')}'`;
const inside = (html: string, tag: string) =>
  new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(html)?.[1] ?? '';

describe('buildScheduleReport', () => {
  it('es un solo archivo sin red, con estilo y guion autorizados por huella (CR-18)', () => {
    const html = report();
    expect(SCHEDULE_REPORT_CSP).not.toMatch(/unsafe|https?:/);
    expect(SCHEDULE_REPORT_CSP).toContain(sha(inside(html, 'style')));
    expect(SCHEDULE_REPORT_CSP).toContain(sha(inside(html, 'script')));
    expect(html).not.toMatch(/(src|href)="https?:/);
    expect(html).not.toMatch(/\son[a-z]+=|\sstyle=/);
    expect(html).toContain('class="logo"');
    expect(html).toContain('Corte 10/03/2027');
    expect(html).toContain('id="theme"');
  });

  it('abre con semáforo, frase y cifras, y trae los bloques (CR-02, CR-04, CR-06 a CR-09)', () => {
    const html = report();
    for (const text of [
      'Avance real',
      'Fin previsto',
      'Tareas atrasadas',
      'Hitos cumplidos',
      'Curva S de avance',
      'Real estimado',
      'Real registrado',
      'class="est"',
      'class="real"',
      'Gantt frente a la línea base',
      'Hitos y fechas clave',
      'Requiere atención y próximos 30 días',
      'Avance por fase',
      'Avance por responsable',
      'id="f-owner"',
    ])
      expect(html).toContain(text);
    expect(html).toContain('<details class="card c12 screen" id="tasks">');
  });

  it('un texto capturado con marcado se ve como texto', () => {
    const evil = `</script><img src=x onerror=alert(1)>"'&`;
    const html = report(
      schedule(sample.tasks.map((t) => ({ ...t, activity: evil, owner: evil }))),
      evil,
      evil,
    );
    expect(html).not.toContain('<img src=x');
    expect(html.match(/<\/script>/g)).toHaveLength(1);
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
  });

  it('el comentario sale cuando hay y no deja hueco cuando no (CR-10)', () => {
    expect(report(sample, 'Se pide decidir el proveedor.')).toContain('Comentario para el comité');
    expect(report(sample, '   ')).not.toContain('Comentario para el comité');
  });

  it('sin línea base o sin tareas lo dice y no dibuja gráficos vacíos (CR-11)', () => {
    const noBase = report(
      schedule([task({ id: '1', plannedStart: '2027-03-01', plannedEnd: '2027-03-30' })]),
    );
    expect(noBase).toContain('Sin línea base');
    expect(noBase).not.toContain('class="base"');
    const empty = report(schedule([]));
    expect(empty).toContain('El cronograma no tiene tareas');
    expect(empty).not.toContain('<svg');
    expect(empty).not.toContain('<select');
  });
});

describe('lo que el HTML dibuja, no solo lo calculado', () => {
  const slipped = schedule(
    [
      task({
        id: '1',
        phase: 4,
        owner: 'Proveedor',
        plannedStart: '2027-03-01',
        plannedEnd: '2027-04-09',
        baselineStart: '2027-03-01',
        baselineEnd: '2027-03-25',
        actualStart: '2027-03-01',
        progressPct: 30,
      }),
    ],
    {
      keyDates: [keyDate({ name: 'Energización', plannedDate: '2027-04-01', linkedTaskId: '1' })],
    },
  );
  const figure = (html: string, label: string) =>
    new RegExp(`${label}</span><b[^>]*>([^<]*)</b><span class="muted">([^<]*)<`).exec(html)?.slice(1);

  it('semáforo, cifras, curva, Gantt, hitos y atención (CR-02 a CR-08)', () => {
    const html = report(slipped);
    expect(html).toContain('<section class="card status rojo">');
    expect(figure(html, 'Avance real')).toEqual(['30 %', expect.stringMatching(/^planificado \d+ %$/)]);
    expect(figure(html, 'Fin previsto')).toEqual(['09/04/2027', 'línea base 25/03/2027 · +15 días']);
    expect(figure(html, 'Tareas atrasadas')?.[0]).toBe('0');
    for (const part of ['class="base"', 'class="plan"', 'class="r-base"', 'class="r-late"', 'class="g sub"'])
      expect(html).toContain(part);
    expect(html).toContain(
      '<td>Energización</td><td>Fecha clave</td><td>01/04/2027</td><td>09/04/2027</td><td><span class="mid">+8 días</span></td>',
    );
    expect(html).toContain('<td>1 Actividad 1</td><td>Proveedor</td>');
  });

  it('un cronograma sin tareas se rotula «Sin tareas»', () => {
    expect(report(schedule([]))).toContain('Sin tareas</span>');
  });
});
