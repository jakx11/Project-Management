// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { expectNoViolations } from '../../../renderer/test-utils';
import { sectionClient, showSection } from './section-test-utils';
import { scadaView } from './test-fixtures';

const rows = () => within(screen.getByRole('table')).getAllByRole('row').slice(1);
const row = (n: number) => rows()[n - 1] as HTMLElement;
const control = (name: string) => screen.getByLabelText(name) as HTMLInputElement | HTMLSelectElement;

const simpleView = () => {
  const base = scadaView();
  const ones = {
    businessImpact: 1,
    techComplexity: 1,
    implementationComplexity: 1,
    dependencies: 1,
    operationalCriticality: 1,
    areasInvolved: 1,
    vendorCount: 1,
    residualRisk: 1,
  } as const;
  return scadaView({
    general: {
      ...base.general,
      approvedBudgetUsd: 40000,
      startDate: '2027-01-04',
      plannedEndDate: '2027-02-15',
    },
    classification: {
      factors: { ...ones },
      techChecklist: [false, false, false, false, false, false],
      techForced: false,
      anchors: { cyber: 1, ot: 1, regulatory: 1, continuity: 1 },
    },
  });
};

describe('T024 Puntos de Control: captura (CA-06, CA-07, CA-08, CA-14)', () => {
  it('tabla con las cabeceras fijas del boceto y los 7 PC en orden', async () => {
    showSection(sectionClient().client, 'pc');
    expect(
      within(screen.getByRole('table'))
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual([
      'Punto de Control',
      'Modo · quién aprueba',
      'Planificada',
      'Real',
      'Decisión',
      'Conformidad Ciber/OT',
    ]);
    expect(rows()).toHaveLength(7);
    expect(rows().map((r) => r.textContent?.slice(0, 3))).toEqual([
      'PC1',
      'PC2',
      'PC3',
      'PC4',
      'PC5',
      'PC6',
      'PC7',
    ]);
    expect(row(3).textContent).toContain('Formal');
    expect(row(3).textContent).toContain('Comité Directivo');
    expect(
      screen.getByRole('heading', { name: 'Puntos de Control' }).closest('section')?.textContent,
    ).toContain('Nivel Estratégico');
    await expectNoViolations();
  });

  it('muestra lo guardado: fechas, decisión y conformidad; PC1 no lleva conformidad y lo dice con texto', () => {
    showSection(sectionClient().client, 'pc');
    expect(control('PC3 fecha planificada').value).toBe('2026-12-15');
    expect(control('PC2 fecha real').value).toBe('2026-10-06');
    expect(control('PC2 decisión').value).toBe('Aprobar con condiciones');
    expect(control('PC2 conformidad Ciber/OT').value).toBe('Conforme');
    expect(screen.queryByLabelText('PC1 conformidad Ciber/OT')).toBeNull();
    expect(within(row(1)).getByText('No aplica')).toBeTruthy();
  });

  it('CA-14: «Aprobó» es un campo de nombre: dígitos y símbolos no entran', async () => {
    showSection(sectionClient().client, 'pc');
    const approver = control('PC3 · Aprobó (nombre)');
    await userEvent.type(approver, 'Ana3#');
    expect(approver.value).toBe('Ana');
  });

  it('el próximo PC va resaltado y sus campos «Aprobó» y «Observaciones» son los de ese PC', () => {
    showSection(sectionClient().client, 'pc');
    expect(row(3).className).toContain('pcrow-next');
    expect(screen.getByLabelText('PC3 · Aprobó (nombre)')).toBeTruthy();
    expect(screen.getByLabelText('PC3 · Observaciones')).toBeTruthy();
    expect(screen.getByText('Según el Anexo C aprueba Comité Directivo.')).toBeTruthy();
  });

  it('aprobar el PC3 mueve el próximo al PC4 en vivo', async () => {
    const user = userEvent.setup();
    showSection(sectionClient().client, 'pc');
    await user.selectOptions(control('PC3 decisión'), 'Aprobar');
    expect(row(4).className).toContain('pcrow-next');
    expect(row(3).className).not.toContain('pcrow-next');
    expect(screen.getByLabelText('PC4 · Aprobó (nombre)')).toBeTruthy();
  });

  it('un veto Ciber/OT se dice con texto y glifo y bloquea el PC aunque la decisión sea Aprobar', async () => {
    const user = userEvent.setup();
    showSection(sectionClient().client, 'pc');
    await user.selectOptions(control('PC3 decisión'), 'Aprobar');
    await user.selectOptions(control('PC3 conformidad Ciber/OT'), 'Veto');
    expect(within(row(3)).getByText('Bloqueado por veto Ciber/OT')).toBeTruthy();
    expect(row(3).className).toContain('pcrow-next');
    const notice = screen.getByText(/vetó PC3/).closest('.notice') as HTMLElement;
    expect(within(notice).getByText('Veto')).toBeTruthy();
    expect(notice.textContent).toContain('No cuenta como aprobado aunque la decisión sea «Aprobar»');
    await expectNoViolations();
  });

  it('proyecto Simple sin beneficio en dinero: PC7 no aplica, con el motivo, y no se captura', () => {
    showSection(sectionClient().client, 'pc', simpleView());
    expect(row(7).textContent).toContain(
      'No aplica: el proyecto Simple no tiene un beneficio en dinero que medir',
    );
    expect(screen.queryByLabelText('PC7 decisión')).toBeNull();
    expect(control('PC1 decisión')).toBeTruthy();
  });

  it('sin nivel no hay matriz: explica por qué y lleva a la clasificación', async () => {
    const base = scadaView();
    showSection(
      sectionClient().client,
      'pc',
      scadaView({
        classification: {
          ...base.classification,
          factors: { ...base.classification.factors, dependencies: null },
        },
      }),
    );
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByText(/Sin nivel no hay matriz de Puntos de Control/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Completar clasificación' }).getAttribute('href')).toBe(
      '#/p/P-014/clasificacion',
    );
    await expectNoViolations();
  });
});

describe('T024 Puntos de Control: borrador y guardado (CA-16)', () => {
  it('escribir guarda un borrador de la sección «controlPoints»', async () => {
    const user = userEvent.setup();
    const { client, saveDraft } = sectionClient();
    showSection(client, 'pc');
    await user.type(control('PC3 · Aprobó (nombre)'), 'Ana Pérez');
    await user.tab();
    await waitFor(() => expect(saveDraft).toHaveBeenCalled());
    const [key, values] = saveDraft.mock.calls.at(-1) as [
      string,
      { rows: { n: number; approver: string }[] },
    ];
    expect(key).toBe('P-014:controlPoints');
    expect(values.rows.find((r) => r.n === 3)?.approver).toBe('Ana Pérez');
    expect(screen.getByText(/1 cambio sin guardar/)).toBeTruthy();
  });

  it('recupera el borrador y lo dice', async () => {
    const { client } = sectionClient({
      draft: {
        rows: [
          {
            n: 3,
            plannedDate: '2026-12-20',
            actualDate: '',
            decision: 'Pendiente',
            cyberOtConformity: 'Pendiente',
            approver: '',
            notes: '',
          },
        ],
      },
    });
    showSection(client, 'pc');
    expect(await screen.findByText(/se recuperó/)).toBeTruthy();
    expect(control('PC3 fecha planificada').value).toBe('2026-12-20');
  });

  it('Guardar manda las filas convertidas: vacío es null, y respeta la fila de PC7 que ya existía', async () => {
    const user = userEvent.setup();
    const { client, update } = sectionClient();
    const onSaved = vi.fn();
    showSection(client, 'pc', scadaView(), onSaved);
    await user.type(control('PC3 · Aprobó (nombre)'), 'Ana Pérez');
    await user.click(screen.getByRole('button', { name: 'Guardar Puntos de Control' }));
    expect(update).toHaveBeenCalledTimes(1);
    const sent = update.mock.calls[0]?.[2] as Record<string, unknown>[];
    expect(update.mock.calls[0]?.[1]).toBe('controlPoints');
    expect(sent).toHaveLength(7);
    expect(sent[2]).toEqual({
      n: 3,
      plannedDate: '2026-12-15',
      actualDate: null,
      decision: 'Pendiente',
      approver: 'Ana Pérez',
      cyberOtConformity: 'Pendiente',
      notes: null,
    });
    expect(sent[0]).toMatchObject({ n: 1, decision: 'Aprobar', cyberOtConformity: 'No aplica' });
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  });

  it('un error del servicio sale bajo su campo, con el foco ahí, y se limpia al corregir', async () => {
    const user = userEvent.setup();
    const { client } = sectionClient({
      update: () =>
        Promise.resolve({
          ok: false,
          code: 'Validation',
          message: 'No se guardó.',
          issues: [
            {
              field: 'controlPoints[2].plannedDate',
              message: 'Puntos de Control, fila 3 — Fecha planificada: no es una fecha válida.',
            },
          ],
        }),
    });
    showSection(client, 'pc');
    await user.type(control('PC3 · Observaciones'), 'x');
    await user.click(screen.getByRole('button', { name: 'Guardar Puntos de Control' }));
    expect(await screen.findByText(/fila 3 — Fecha planificada/)).toBeTruthy();
    const field = control('PC3 fecha planificada');
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(field);
    await user.clear(field);
    expect(screen.queryByText(/fila 3 — Fecha planificada/)).toBeNull();
  });

  it('un fallo de red se muestra', async () => {
    const user = userEvent.setup();
    const { client } = sectionClient({ update: () => Promise.reject(new Error('sin red')) });
    showSection(client, 'pc');
    await user.type(control('PC3 · Observaciones'), 'x');
    await user.click(screen.getByRole('button', { name: 'Guardar Puntos de Control' }));
    expect(await screen.findByText(/No se pudo guardar/)).toBeTruthy();
  });
});
