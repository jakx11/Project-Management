// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ProjectView } from '../../../renderer/api';
import { expectNoViolations } from '../../../renderer/test-utils';
import type { BenefitRecord, MilestoneRecord, RaidRecord, TestRecord } from '../model';
import { benefitToForm, milestoneToForm, raidToForm } from './row-forms';
import { sectionClient, showSection } from './section-test-utils';
import { scadaProject, scadaView } from './test-fixtures';

const headers = () =>
  within(screen.getByRole('table'))
    .getAllByRole('columnheader')
    .map((h) => h.textContent);
const bodyRows = () => within(screen.getByRole('table')).getAllByRole('row').slice(1);
const dialog = () => screen.getByRole('dialog');
const field = (name: string) => within(dialog()).getByLabelText(name) as HTMLInputElement | HTMLSelectElement;
const rate = (group: string, value: number) =>
  within(within(dialog()).getByRole('radiogroup', { name: group })).getByRole('radio', {
    name: String(value),
  });

// ───────────────────────────── Hitos ─────────────────────────────
describe('T024 hitos (CA-11)', () => {
  it('tabla con cabeceras fijas, hitos en orden de fecha y resumen', async () => {
    showSection(sectionClient().client, 'hitos');
    expect(headers()).toEqual(['ID', 'Hito', 'Responsable', 'Fecha', 'Estado']);
    expect(bodyRows().map((r) => r.textContent?.slice(0, 4))).toEqual(['H-01', 'H-02', 'H-03', 'H-04']);
    expect(screen.getByText('4 hitos · 2 completados · ninguno con fecha pasada')).toBeTruthy();
    expect(within(bodyRows()[0] as HTMLElement).getByText('Completado')).toBeTruthy();
    await expectNoViolations();
  });

  it('un hito no completado con fecha pasada lo dice con texto (CA-11)', () => {
    const base = scadaProject();
    const milestones: MilestoneRecord[] = base.milestones.map((m) =>
      m.milestoneId === 'H-03' ? { ...m, date: '2026-11-20', status: 'Saludable' } : m,
    );
    showSection(sectionClient().client, 'hitos', scadaView({ milestones }));
    expect(screen.getByText('Fecha pasada')).toBeTruthy();
    expect(screen.getByText('4 hitos · 2 completados · 1 con fecha pasada')).toBeTruthy();
  });

  it('sin hitos: estado vacío con la acción', async () => {
    showSection(sectionClient().client, 'hitos', scadaView({ milestones: [] }));
    expect(screen.getByText(/Sin hitos todavía/)).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Agregar hito' }).length).toBeGreaterThan(0);
    await expectNoViolations();
  });

  it('la columna Fecha ordena al pulsarla', async () => {
    const user = userEvent.setup();
    showSection(sectionClient().client, 'hitos');
    await user.click(screen.getByRole('button', { name: /Fecha/ }));
    expect(bodyRows().map((r) => r.textContent?.slice(0, 4))).toEqual(['H-04', 'H-03', 'H-02', 'H-01']);
  });

  it('Agregar hito: propone el siguiente ID, pide el nombre y guarda la lista entera con valores nulos', async () => {
    const user = userEvent.setup();
    const { client, update } = sectionClient();
    const onSaved = vi.fn();
    showSection(client, 'hitos', scadaView(), onSaved);
    await user.click(screen.getAllByRole('button', { name: 'Agregar hito' })[0] as HTMLElement);
    expect(screen.getByRole('dialog', { name: 'Agregar hito' })).toBeTruthy();
    expect(field('ID').value).toBe('H-05');
    await user.click(within(dialog()).getByRole('button', { name: 'Guardar H-05' }));
    expect(update).not.toHaveBeenCalled();
    expect(within(dialog()).getByText('El nombre del hito es obligatorio.')).toBeTruthy();
    expect(document.activeElement).toBe(field('Hito'));
    expect(field('Hito').getAttribute('aria-invalid')).toBe('true');
    await user.type(field('Hito'), 'SAT');
    expect(within(dialog()).queryByText('El nombre del hito es obligatorio.')).toBeNull();
    await user.click(within(dialog()).getByRole('button', { name: 'Guardar H-05' }));
    expect(update).toHaveBeenCalledTimes(1);
    const sent = update.mock.calls[0]?.[2] as MilestoneRecord[];
    expect(update.mock.calls[0]?.[1]).toBe('milestones');
    expect(sent).toHaveLength(5);
    expect(sent[4]).toEqual({
      milestoneId: 'H-05',
      name: 'SAT',
      owner: null,
      date: null,
      acceptanceCriteria: null,
      status: null,
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it('editar un hito cambia solo esa fila y muestra en vivo la señal de hitos', async () => {
    const user = userEvent.setup();
    const { client, update } = sectionClient();
    showSection(client, 'hitos');
    await user.click(screen.getByRole('button', { name: 'Montaje de RTU en Planta Umaña' }));
    expect(screen.getByRole('dialog', { name: 'Editar H-04' })).toBeTruthy();
    expect(within(dialog()).getByRole('status').textContent).toContain('Saludable');
    await user.selectOptions(field('Estado'), 'En riesgo');
    expect(within(dialog()).getByRole('status').textContent).toContain('Atención');
    await user.click(within(dialog()).getByRole('button', { name: 'Guardar H-04' }));
    const sent = update.mock.calls[0]?.[2] as MilestoneRecord[];
    expect(sent.map((m) => m.status)).toEqual(['Completado', 'Completado', 'Saludable', 'En riesgo']);
    expect(sent[3]?.name).toBe('Montaje de RTU en Planta Umaña');
  });

  it('cada cambio del editor es un borrador de la sección «milestones» con la fila que se edita', async () => {
    const user = userEvent.setup();
    const { client, saveDraft } = sectionClient();
    showSection(client, 'hitos');
    await user.click(screen.getByRole('button', { name: 'Montaje de RTU en Planta Umaña' }));
    await user.type(field('Responsable'), ' B');
    await user.tab();
    await waitFor(() => expect(saveDraft).toHaveBeenCalled());
    const [key, values] = saveDraft.mock.calls.at(-1) as [string, Record<string, string>];
    expect(key).toBe('P-014:milestones');
    expect(values.editing).toBe('3');
    expect(values.owner).toBe('Kevin Matute B');
    expect(within(dialog()).getByText(/Borrador guardado/)).toBeTruthy();
  });

  it('con un borrador de una sesión anterior avisa qué se estaba editando y deja seguir o descartar', async () => {
    const user = userEvent.setup();
    const row = scadaProject().milestones[3] as MilestoneRecord;
    const { client, discardDraft } = sectionClient({
      draft: { ...milestoneToForm(row), editing: '3', status: 'En riesgo' },
    });
    showSection(client, 'hitos');
    const notice = (await screen.findByText(/Lo que escribiste quedó guardado como borrador/)).closest(
      '.notice',
    ) as HTMLElement;
    expect(notice.textContent).toContain('H-04');
    expect(notice.textContent).toContain('Estado');
    await user.click(within(notice).getByRole('button', { name: 'Seguir editando' }));
    expect(screen.getByRole('dialog', { name: 'Editar H-04' })).toBeTruthy();
    expect(field('Estado').value).toBe('En riesgo');
    await user.click(within(dialog()).getByRole('button', { name: 'Cerrar' }));
    expect(screen.getByText(/Lo que escribiste quedó guardado como borrador/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Descartar' }));
    expect(discardDraft).toHaveBeenCalledWith('P-014:milestones');
    await waitFor(() => expect(screen.queryByText(/Lo que escribiste quedó guardado/)).toBeNull());
  });

  it('error del servicio bajo su campo, fallo de red visible y el editor con axe en 0', async () => {
    const user = userEvent.setup();
    const { client } = sectionClient({
      update: () =>
        Promise.resolve({
          ok: false,
          code: 'Validation',
          message: 'No se guardó.',
          issues: [
            {
              field: 'milestones[3].date',
              message: 'Hitos, fila 4 — Fecha: no es una fecha válida (AAAA-MM-DD).',
            },
          ],
        }),
    });
    showSection(client, 'hitos');
    await user.click(screen.getByRole('button', { name: 'Montaje de RTU en Planta Umaña' }));
    await user.type(field('Responsable'), 'x');
    await user.click(within(dialog()).getByRole('button', { name: 'Guardar H-04' }));
    expect(await within(dialog()).findByText(/fila 4 — Fecha/)).toBeTruthy();
    expect(field('Fecha').getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(field('Fecha'));
    await expectNoViolations();
  });

  it('fallo de red: se dice y el diálogo sigue abierto con lo escrito', async () => {
    const user = userEvent.setup();
    const { client } = sectionClient({ update: () => Promise.reject(new Error('sin red')) });
    showSection(client, 'hitos');
    await user.click(screen.getByRole('button', { name: 'Montaje de RTU en Planta Umaña' }));
    await user.type(field('Responsable'), 'x');
    await user.click(within(dialog()).getByRole('button', { name: 'Guardar H-04' }));
    expect(await within(dialog()).findByText(/No se pudo guardar/)).toBeTruthy();
    expect(field('Responsable').value).toBe('Kevin Matutex');
  });
});

// ───────────────────────────── RAID ─────────────────────────────
describe('T024 RAID (CA-09, CA-10)', () => {
  it('tabla con cabeceras fijas; abiertos primero por puntaje; el cerrado dice que no cuenta para la salud', async () => {
    showSection(sectionClient().client, 'raid');
    expect(headers()).toEqual(['ID', 'Tipo', 'Descripción', 'P × I', 'Nivel', 'Estado']);
    expect(bodyRows().map((r) => r.textContent?.slice(0, 4))).toEqual(['R-03', 'R-01', 'R-02', 'R-05']);
    expect(bodyRows()[0]?.textContent).toContain('3 × 3 = 9');
    expect(within(bodyRows()[0] as HTMLElement).getByText('Medio')).toBeTruthy();
    expect(bodyRows()[3]?.textContent).toContain('Cerrado: no cuenta para la salud');
    expect(screen.getByText('4 filas · 3 sin cerrar · señal de riesgos Atención')).toBeTruthy();
    await expectNoViolations();
  });

  it('editar R-03: el nivel y el escalamiento salen en vivo; un ancla afectada lo pasa a Alto y, en Estratégico, llega al Comité', async () => {
    const user = userEvent.setup();
    const { client, update } = sectionClient();
    showSection(client, 'raid');
    await user.click(screen.getByRole('button', { name: 'Ventana de parada de planta sin confirmar' }));
    expect(screen.getByRole('dialog', { name: 'Editar R-03' })).toBeTruthy();
    const live = within(dialog()).getByRole('status');
    expect(live.textContent).toContain('3 × 3 = 9');
    expect(live.textContent).toContain('Medio');
    expect(live.textContent).toContain('Se informa al Patrocinador');
    await user.click(rate('Probabilidad', 1));
    expect(within(dialog()).getByRole('status').textContent).toContain('1 × 3 = 3');
    expect(within(dialog()).getByRole('status').textContent).toContain('Bajo');
    await user.click(rate('Probabilidad', 3));
    await user.selectOptions(field('Ancla afectada'), 'Ciberseguridad');
    const high = within(dialog()).getByRole('status');
    expect(high.textContent).toContain('Alto');
    expect(high.textContent).toContain('Patrocinador de inmediato');
    expect(high.textContent).toContain('Comité Directivo');
    await user.click(within(dialog()).getByRole('button', { name: 'Guardar R-03' }));
    const sent = update.mock.calls[0]?.[2] as RaidRecord[];
    expect(sent.map((r) => r.itemId)).toEqual(['R-01', 'R-02', 'R-03', 'R-05']);
    expect(sent[2]).toMatchObject({
      affectedAnchor: 'cyber',
      probability: 3,
      impact: 3,
      status: 'En mitigación',
    });
  });

  it('un riesgo Alto en un proyecto Estándar no escala al Comité Directivo (CA-10)', async () => {
    const user = userEvent.setup();
    const base = scadaView();
    const standard = scadaView({
      classification: { ...base.classification, anchors: { cyber: 4, ot: 3, regulatory: 2, continuity: 3 } },
      general: { ...base.general, approvedBudgetUsd: 100000 },
    });
    expect(
      standard.computed.classification.kind === 'classified' && standard.computed.classification.level,
    ).toBe('Estándar');
    showSection(sectionClient().client, 'raid', standard);
    await user.click(screen.getByRole('button', { name: 'Ventana de parada de planta sin confirmar' }));
    await user.selectOptions(field('Ancla afectada'), 'Ciberseguridad');
    const live = within(dialog()).getByRole('status');
    expect(live.textContent).toContain('Patrocinador de inmediato');
    expect(live.textContent).not.toContain('Comité Directivo');
  });

  it('Agregar fila: siguiente ID, descripción obligatoria y puntaje 6 con ancla = Alto (CA-09)', async () => {
    const user = userEvent.setup();
    const { client, update } = sectionClient();
    showSection(client, 'raid');
    await user.click(screen.getByRole('button', { name: 'Agregar fila' }));
    expect(screen.getByRole('dialog', { name: 'Agregar fila' })).toBeTruthy();
    expect(field('ID').value).toBe('R-06');
    expect(within(dialog()).getByRole('status').textContent).toContain('Califica probabilidad e impacto');
    await user.click(within(dialog()).getByRole('button', { name: 'Guardar R-06' }));
    expect(within(dialog()).getByText(/La descripción es obligatoria/)).toBeTruthy();
    expect(document.activeElement).toBe(field('Descripción'));
    await user.type(field('Descripción'), 'Fallo de fibra');
    await user.click(rate('Probabilidad', 2));
    await user.click(rate('Impacto', 3));
    expect(within(dialog()).getByRole('status').textContent).toContain('Bajo');
    await user.selectOptions(field('Ancla afectada'), 'Ciberseguridad');
    expect(within(dialog()).getByRole('status').textContent).toContain('2 × 3 = 6');
    expect(within(dialog()).getByRole('status').textContent).toContain('Alto');
    await user.click(within(dialog()).getByRole('button', { name: 'Guardar R-06' }));
    const sent = update.mock.calls[0]?.[2] as RaidRecord[];
    expect(sent).toHaveLength(5);
    expect(sent[4]).toMatchObject({
      itemId: 'R-06',
      type: 'Riesgo',
      description: 'Fallo de fibra',
      probability: 2,
      impact: 3,
      affectedAnchor: 'cyber',
      owner: null,
      status: 'Abierto',
    });
  });

  it('error del servicio bajo la probabilidad, con el foco ahí', async () => {
    const user = userEvent.setup();
    const { client } = sectionClient({
      update: () =>
        Promise.resolve({
          ok: false,
          code: 'Validation',
          message: 'No se guardó.',
          issues: [
            {
              field: 'raid[2].probability',
              message: 'RAID, fila 3 — Probabilidad: la calificación va de 1 a 5.',
            },
          ],
        }),
    });
    showSection(client, 'raid');
    await user.click(screen.getByRole('button', { name: 'Ventana de parada de planta sin confirmar' }));
    await user.type(field('Mitigación'), 'x');
    await user.click(within(dialog()).getByRole('button', { name: 'Guardar R-03' }));
    expect(await within(dialog()).findByText(/Probabilidad: la calificación va de 1 a 5/)).toBeTruthy();
    const group = within(dialog()).getByRole('radiogroup', { name: 'Probabilidad' });
    expect(group.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(within(group).getAllByRole('radio')[0]);
    await expectNoViolations();
  });

  it('borrador: avisa qué campos se escribieron (Mitigación y Fecha de revisión) y vuelve al editor', async () => {
    const user = userEvent.setup();
    const row = scadaProject().raid[2] as RaidRecord;
    const { client } = sectionClient({
      draft: {
        ...raidToForm(row),
        editing: '2',
        mitigation: 'Acordar dos ventanas',
        reviewDate: '2026-12-16',
      },
    });
    showSection(client, 'raid');
    const notice = (await screen.findByText(/Lo que escribiste quedó guardado como borrador/)).closest(
      '.notice',
    ) as HTMLElement;
    expect(notice.textContent).toContain('R-03');
    expect(notice.textContent).toContain('Mitigación y Fecha de revisión');
    await user.click(within(notice).getByRole('button', { name: 'Seguir editando' }));
    expect(field('Mitigación').value).toBe('Acordar dos ventanas');
    expect(field('Fecha de revisión').value).toBe('2026-12-16');
  });
});

// ───────────────────────────── Pruebas ─────────────────────────────
describe('T024 pruebas (CA-13)', () => {
  it('sin pruebas: estado vacío con la frase del boceto y la señal de calidad', async () => {
    showSection(sectionClient().client, 'pruebas');
    expect(screen.getByText('0 pruebas · señal de calidad Saludable')).toBeTruthy();
    expect(screen.getByText(/Sin pruebas todavía/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Agregar prueba' })).toBeTruthy();
    await expectNoViolations();
  });

  it('con una prueba: cabeceras fijas y resultado con texto', () => {
    const tests: TestRecord[] = [
      {
        testId: 'PR-01',
        name: 'Lazo de señales',
        result: 'No pasa',
        severity: 'Alta',
        comment: 'Falla en RTU 2',
      },
    ];
    showSection(sectionClient().client, 'pruebas', scadaView({ tests }));
    expect(headers()).toEqual(['ID', 'Prueba', 'Resultado', 'Severidad', 'Comentario']);
    expect(bodyRows()[0]?.textContent).toContain('No pasa');
    expect(bodyRows()[0]?.textContent).toContain('Alta');
    expect(screen.getByText('1 prueba · señal de calidad Crítico')).toBeTruthy();
  });

  it('No pasa con severidad Alta pone la calidad en Crítico en vivo y guarda la fila (CA-13)', async () => {
    const user = userEvent.setup();
    const { client, update } = sectionClient();
    showSection(client, 'pruebas');
    await user.click(screen.getByRole('button', { name: 'Agregar prueba' }));
    expect(field('ID').value).toBe('PR-01');
    await user.type(field('Prueba'), 'Lazo de señales');
    await user.selectOptions(field('Resultado'), 'No pasa');
    await user.selectOptions(field('Severidad si falla'), 'Alta');
    expect(within(dialog()).getByRole('status').textContent).toContain('Crítico');
    await user.click(within(dialog()).getByRole('button', { name: 'Guardar PR-01' }));
    expect(update).toHaveBeenCalledWith('P-014', 'tests', [
      { testId: 'PR-01', name: 'Lazo de señales', result: 'No pasa', severity: 'Alta', comment: null },
    ]);
  });

  it('el nombre de la prueba es obligatorio y el foco va ahí', async () => {
    const user = userEvent.setup();
    showSection(sectionClient().client, 'pruebas');
    await user.click(screen.getByRole('button', { name: 'Agregar prueba' }));
    await user.click(within(dialog()).getByRole('button', { name: 'Guardar PR-01' }));
    expect(within(dialog()).getByText('El nombre de la prueba es obligatorio.')).toBeTruthy();
    expect(document.activeElement).toBe(field('Prueba'));
    await expectNoViolations();
  });
});

// ───────────────────────────── Beneficios ─────────────────────────────
const benefits = (): BenefitRecord[] => [
  {
    name: 'Ahorro en mantenimiento correctivo',
    type: 'Ahorro de costos',
    kpi: 'USD por año',
    baseline: 0,
    target: 85000,
    measurementDate: '2027-08-31',
    actual: 21000,
    status: 'En curso',
  },
  {
    name: 'Menos horas de parada',
    type: 'Prevención de pérdidas',
    kpi: 'Horas por año',
    baseline: 120,
    target: 40,
    measurementDate: '2027-08-31',
    actual: null,
    status: null,
  },
  {
    name: 'Reporte regulatorio automático',
    type: 'Cumplimiento normativo',
    kpi: 'Reportes a mano',
    baseline: 12,
    target: 0,
    measurementDate: '2027-03-31',
    actual: 12,
    status: null,
  },
];
const withBenefits = (): ProjectView => scadaView({ benefits: benefits() });

describe('T024 beneficios (CA-15)', () => {
  it('tabla con cabeceras fijas y avance: con valor real es un %, sin valor real queda vacío (no 0 %)', async () => {
    showSection(sectionClient().client, 'beneficios', withBenefits());
    expect(headers()).toEqual(['Beneficio', 'KPI', 'Línea base', 'Meta', 'Real', 'Avance', 'Medición']);
    expect(
      screen.getByText('3 beneficios · 2 en dinero · avance = (real − línea base) ÷ (meta − línea base)'),
    ).toBeTruthy();
    const [a, b, c] = bodyRows() as [HTMLElement, HTMLElement, HTMLElement];
    expect(a.textContent).toContain('24,7 %');
    expect(a.textContent).toContain('85.000');
    expect(a.textContent).toContain('Ahorro de costos · en dinero');
    expect(within(b).getAllByRole('img', { name: 'Sin dato' })).toHaveLength(2);
    expect(b.textContent).not.toContain('0 %');
    expect(c.textContent).toContain('0,0 %');
    await expectNoViolations();
  });

  it('sin beneficios: estado vacío', async () => {
    showSection(sectionClient().client, 'beneficios');
    expect(screen.getByText(/Sin beneficios todavía/)).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Agregar beneficio' }).length).toBeGreaterThan(0);
    await expectNoViolations();
  });

  it('el avance sale en vivo: base 10, meta 20, real 25 es 100 %; real 5 es 0 %; sin meta queda vacío (CA-15)', async () => {
    const user = userEvent.setup();
    showSection(sectionClient().client, 'beneficios');
    await user.click(screen.getAllByRole('button', { name: 'Agregar beneficio' })[0] as HTMLElement);
    await user.type(field('Línea base'), '10');
    await user.type(field('Valor real medido'), '25');
    expect(within(dialog()).getByRole('status').textContent).toContain('Sin avance');
    await user.type(field('Meta'), '20');
    expect(within(dialog()).getByRole('status').textContent).toContain('100,0 %');
    await user.clear(field('Valor real medido'));
    await user.type(field('Valor real medido'), '5');
    expect(within(dialog()).getByRole('status').textContent).toContain('0,0 %');
    await user.clear(field('Meta'));
    expect(within(dialog()).getByRole('status').textContent).toContain('Sin avance');
  });

  it('un tipo de beneficio en dinero lo dice en vivo', async () => {
    const user = userEvent.setup();
    showSection(sectionClient().client, 'beneficios');
    await user.click(screen.getAllByRole('button', { name: 'Agregar beneficio' })[0] as HTMLElement);
    await user.selectOptions(field('Tipo de beneficio'), 'Ahorro de costos');
    expect(within(dialog()).getByRole('status').textContent).toContain('Beneficio en dinero');
  });

  it('guarda los números convertidos del formato es y valida los que no lo son', async () => {
    const user = userEvent.setup();
    const { client, update } = sectionClient();
    showSection(client, 'beneficios');
    await user.click(screen.getAllByRole('button', { name: 'Agregar beneficio' })[0] as HTMLElement);
    await user.type(field('Beneficio'), 'Ahorro');
    await user.type(field('Meta'), 'abc');
    await user.click(within(dialog()).getByRole('button', { name: /^Guardar/ }));
    expect(update).not.toHaveBeenCalled();
    expect(within(dialog()).getByText(/Escribe un número con coma decimal/)).toBeTruthy();
    expect(document.activeElement).toBe(field('Meta'));
    await user.clear(field('Meta'));
    await user.type(field('Meta'), '85.000,5');
    await user.type(field('Línea base'), '0');
    await user.selectOptions(field('Tipo de beneficio'), 'Ahorro de costos');
    await user.click(within(dialog()).getByRole('button', { name: /^Guardar/ }));
    expect(update).toHaveBeenCalledWith('P-014', 'benefits', [
      {
        name: 'Ahorro',
        type: 'Ahorro de costos',
        kpi: null,
        baseline: 0,
        target: 85000.5,
        measurementDate: null,
        actual: null,
        status: null,
      },
    ]);
  });

  it('borrador de beneficios: restaura el editor de una fila existente', async () => {
    const user = userEvent.setup();
    const row = benefits()[0] as BenefitRecord;
    const { client } = sectionClient({ draft: { ...benefitToForm(row), editing: '0', actual: '30.000' } });
    showSection(client, 'beneficios', withBenefits());
    const notice = (await screen.findByText(/Lo que escribiste quedó guardado como borrador/)).closest(
      '.notice',
    ) as HTMLElement;
    expect(notice.textContent).toContain('Valor real medido');
    await user.click(within(notice).getByRole('button', { name: 'Seguir editando' }));
    expect(field('Valor real medido').value).toBe('30.000');
    expect(within(dialog()).getByRole('status').textContent).toContain('35,3 %');
  });
});

// ───────────────────── ID de fila obligatorio y único por sección (T034) ─────────────────────
describe('T034 ID de fila: obligatorio y único dentro de la sección', () => {
  const cases = [
    {
      tab: 'hitos',
      add: 'Agregar hito',
      nameField: 'Hito',
      name: 'SAT',
      existing: 'Montaje de RTU en Planta Umaña',
      taken: 'H-01',
      save: 'Guardar H-04',
    },
    {
      tab: 'raid',
      add: 'Agregar fila',
      nameField: 'Descripción',
      name: 'Fallo de fibra',
      existing: 'Ventana de parada de planta sin confirmar',
      taken: 'R-01',
      save: 'Guardar R-03',
    },
  ] as const;

  for (const c of cases) {
    it(`${c.tab}: un ID vacío se avisa junto al campo, con texto y foco, y no se guarda`, async () => {
      const user = userEvent.setup();
      const { client, update } = sectionClient();
      showSection(client, c.tab);
      await user.click(screen.getAllByRole('button', { name: c.add })[0] as HTMLElement);
      await user.clear(field('ID'));
      await user.type(field(c.nameField), c.name);
      await user.click(within(dialog()).getByRole('button', { name: /^Guardar/ }));
      expect(update).not.toHaveBeenCalled();
      expect(within(dialog()).getByText('El ID es obligatorio.')).toBeTruthy();
      expect(field('ID').getAttribute('aria-invalid')).toBe('true');
      expect(document.activeElement).toBe(field('ID'));
      await expectNoViolations();
    });

    it(`${c.tab}: un ID de otra fila (sin mayúsculas ni espacios) no se guarda; el de la propia fila sí`, async () => {
      const user = userEvent.setup();
      const { client, update } = sectionClient();
      showSection(client, c.tab);
      await user.click(screen.getByRole('button', { name: c.existing }));
      await user.clear(field('ID'));
      await user.type(field('ID'), ` ${c.taken.toLowerCase()} `);
      await user.click(within(dialog()).getByRole('button', { name: /^Guardar/ }));
      expect(update).not.toHaveBeenCalled();
      expect(within(dialog()).getByText(`El ID ${c.taken} ya está en otra fila.`)).toBeTruthy();
      expect(document.activeElement).toBe(field('ID'));
      await expectNoViolations();
      // Con su propio ID otra vez, no choca consigo misma.
      await user.clear(field('ID'));
      await user.type(field('ID'), c.save.replace('Guardar ', ''));
      await user.click(within(dialog()).getByRole('button', { name: /^Guardar/ }));
      expect(update).toHaveBeenCalledTimes(1);
    });
  }

  it('pruebas: ID vacío y repetido se avisan junto al campo', async () => {
    const user = userEvent.setup();
    const tests: TestRecord[] = [
      { testId: 'PR-01', name: 'Lazo', result: 'Pasa', severity: null, comment: null },
    ];
    const { client, update } = sectionClient();
    showSection(client, 'pruebas', scadaView({ tests }));
    await user.click(screen.getByRole('button', { name: 'Agregar prueba' }));
    await user.type(field('Prueba'), 'FAT');
    await user.clear(field('ID'));
    await user.click(within(dialog()).getByRole('button', { name: /^Guardar/ }));
    expect(within(dialog()).getByText('El ID es obligatorio.')).toBeTruthy();
    expect(document.activeElement).toBe(field('ID'));
    await user.type(field('ID'), 'pr-01');
    await user.click(within(dialog()).getByRole('button', { name: /^Guardar/ }));
    expect(within(dialog()).getByText('El ID PR-01 ya está en otra fila.')).toBeTruthy();
    expect(update).not.toHaveBeenCalled();
    await expectNoViolations();
  });

  it('el mismo ID en otra sección es válido: R-01 en un hito no choca con el RAID', async () => {
    const user = userEvent.setup();
    const { client, update } = sectionClient();
    showSection(client, 'hitos');
    await user.click(screen.getAllByRole('button', { name: 'Agregar hito' })[0] as HTMLElement);
    await user.clear(field('ID'));
    await user.type(field('ID'), 'R-01');
    await user.type(field('Hito'), 'SAT');
    await user.click(within(dialog()).getByRole('button', { name: 'Guardar R-01' }));
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('proyecto con ID viejos repetidos: se abre sin romper, y el servicio que rechaza lo dice sin perder lo escrito', async () => {
    const user = userEvent.setup();
    const base = scadaProject();
    const milestones: MilestoneRecord[] = base.milestones.map((m, i) => ({
      ...m,
      milestoneId: i < 2 ? 'H-01' : m.milestoneId,
    }));
    const { client } = sectionClient({
      update: () =>
        Promise.resolve({
          ok: false,
          code: 'Validation',
          message: 'No se guardó.',
          issues: [
            {
              field: 'milestones[1].milestoneId',
              message: 'Hitos, fila 2 — ID hito: el ID H-01 ya está en otra fila.',
            },
          ],
        }),
    });
    showSection(client, 'hitos', scadaView({ milestones }));
    expect(bodyRows()).toHaveLength(4);
    await user.click(screen.getByRole('button', { name: 'Montaje de RTU en Planta Umaña' }));
    await user.type(field('Responsable'), 'x');
    await user.click(within(dialog()).getByRole('button', { name: 'Guardar H-04' }));
    expect(
      await within(dialog()).findByText(/fila 2 — ID hito: el ID H-01 ya está en otra fila/),
    ).toBeTruthy();
    expect(field('Responsable').value).toContain('x');
  });
});
