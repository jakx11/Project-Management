// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ImportAction, ProjectPreview } from '../../../../renderer/api';
import { expectNoViolations } from '../../../../renderer/test-utils';
import {
  ACTION_LABELS,
  GROUP_LABELS,
  NOTHING_TO_IMPORT,
  NOTHING_TO_IMPORT_DRAFTS,
  SECTION_LABELS,
  UI_TEXTS,
  noticeDraft,
  noticeWeights,
} from '../../import/reasons';
import { ImportDetail } from './ImportDetail';
import { P012, P014, P018, PRJ07, preview } from './test-fixtures';

// T232: detalle de un proyecto del libro (D9 del boceto aprobado): «Se llenará», «Se agregará», «Distinto en el
// Excel» con sus dos valores y «Avisos», con «y N más» y el texto del libro siempre literal.

function show(
  project: ProjectPreview,
  choice: ImportAction | null = null,
  mode: 'create' | 'complete' = 'create',
) {
  document.documentElement.lang = 'es';
  document.title = 'PULSE PMO';
  render(
    <main>
      <ImportDetail project={project} choice={choice} mode={mode} />
    </main>,
  );
}

const groupOf = (label: string) =>
  screen.getByText(label, { selector: 'summary *' }).closest('details') as HTMLElement;

describe('T232: ImportDetail', () => {
  it('H-01 en «Distinto en el Excel» con sus dos valores y H-02 en «Se agregará»; aviso de pesos visible', async () => {
    show(P014, 'complete');
    const differs = groupOf(GROUP_LABELS.differs);
    expect(within(differs).getByText(UI_TEXTS.differsIntro)).toBeTruthy();
    expect(within(differs).getByText('H-01 · Fecha')).toBeTruthy();
    expect(within(differs).getByText('En la app: 2026-10-30')).toBeTruthy();
    expect(within(differs).getByText('En el Excel: 2026-11-15')).toBeTruthy();
    expect(within(differs).getByText(SECTION_LABELS.milestones)).toBeTruthy();

    const adds = groupOf(GROUP_LABELS.adds);
    expect(within(adds).getByText('H-02')).toBeTruthy();
    expect(within(adds).getByText('Pruebas FAT del SCADA')).toBeTruthy();
    expect(within(differs).queryByText('H-02')).toBeNull();

    const fills = groupOf(GROUP_LABELS.fills);
    expect(within(fills).getByText('Patrocinador')).toBeTruthy();
    expect(within(fills).getByText(SECTION_LABELS.controlPoints)).toBeTruthy();

    const notices = groupOf(GROUP_LABELS.notices);
    expect(within(notices).getByText(noticeWeights())).toBeTruthy();
    // El borrador va resaltado y su grupo se abre solo.
    const draft = within(notices).getByText(noticeDraft('raid')).closest('li') as HTMLElement;
    expect(draft.className).toContain('hot');
    expect(notices.hasAttribute('open')).toBe(true);
    // Los conteos de cada grupo.
    expect(fills.querySelector('summary')?.textContent).toContain('2');
    expect(differs.querySelector('summary')?.textContent).toContain('1');
    expect(screen.getByText(`${UI_TEXTS.chosen}:`, { exact: false }).textContent).toContain(
      ACTION_LABELS.complete,
    );
    await expectNoViolations();
  });

  it('el texto del libro se muestra literal: ni HTML ni fórmula', () => {
    show(
      preview({
        sourceId: 'P-019',
        name: '<b>Telemetría</b> =SUM(A1:A3)',
        fills: [
          { section: 'general', label: 'Comentario de estatus', value: '<b>negrita</b>' },
          { section: 'general', label: 'Presupuesto aprobado (USD)', value: '=SUM(A1:A3)' },
        ],
      }),
      'create',
    );
    expect(screen.getByRole('heading', { level: 2 }).textContent).toContain('<b>Telemetría</b> =SUM(A1:A3)');
    expect(screen.getByText('<b>negrita</b>')).toBeTruthy();
    expect(screen.getByText('=SUM(A1:A3)')).toBeTruthy();
    expect(document.querySelector('main b')).toBeNull();
  });

  it('«y N más» al final del grupo con líneas recortadas', () => {
    show({ ...P014, truncated: { fills: 3, adds: 0, differs: 0, notices: 1 } }, 'complete');
    const fills = groupOf(GROUP_LABELS.fills);
    expect(within(fills).getByText(UI_TEXTS.more(3))).toBeTruthy();
    expect(fills.querySelector('summary')?.textContent).toContain('5');
    expect(within(groupOf(GROUP_LABELS.notices)).getByText(UI_TEXTS.more(1))).toBeTruthy();
  });

  it('«Nuevo»: los conteos de lo que trae y las listas plegadas', async () => {
    show(P018, 'create');
    expect(screen.getByText(`${UI_TEXTS.bringsThisData}:`)).toBeTruthy();
    const sum = screen.getByRole('group', { name: UI_TEXTS.bringsThisData }) as HTMLElement;
    expect(within(sum).getByText(SECTION_LABELS.general).nextElementSibling?.textContent).toBe('9');
    expect(groupOf(GROUP_LABELS.fills).hasAttribute('open')).toBe(false);
    expect(groupOf(GROUP_LABELS.notices).hasAttribute('open')).toBe(true);
    expect(screen.queryByText(GROUP_LABELS.differs)).toBeNull();
    await expectNoViolations();
  });

  it('«Ya existe en la app» con «Crear con ID nuevo»: la elección, su nota y lo que trae el proyecto nuevo', () => {
    show(P014, 'newId');
    const chosen = screen.getByText(`${UI_TEXTS.chosen}:`, { exact: false });
    expect(chosen.textContent).toContain(ACTION_LABELS.newId('P-020'));
    expect(chosen.textContent).toContain(UI_TEXTS.newIdNote);
    expect(screen.getByRole('group', { name: UI_TEXTS.bringsThisData })).toBeTruthy();
  });

  it('con «Crear con ID nuevo» muestra lo que haría crear: sin los grupos ni el aviso de borrador de completar', async () => {
    show(P014, 'newId');
    const sum = screen.getByRole('group', { name: UI_TEXTS.bringsThisData }) as HTMLElement;
    expect(within(sum).getByText(SECTION_LABELS.general).nextElementSibling?.textContent).toBe('9');
    // Lo de completar no aplica a un proyecto aparte: ni «Se llenará», ni «Se agregará», ni «Distinto», ni el borrador.
    expect(screen.queryByText(GROUP_LABELS.fills)).toBeNull();
    expect(screen.queryByText(GROUP_LABELS.adds)).toBeNull();
    expect(screen.queryByText(GROUP_LABELS.differs)).toBeNull();
    expect(screen.queryByText(noticeDraft('raid'))).toBeNull();
    // Los avisos del libro sí siguen.
    expect(within(groupOf(GROUP_LABELS.notices)).getByText(noticeWeights())).toBeTruthy();
    expect(groupOf(GROUP_LABELS.notices).querySelector('summary')?.textContent).toContain('1');
    await expectNoViolations();
  });

  it('«Ya existe» sin «Crear con ID nuevo» sigue mostrando lo de completar', () => {
    show(P014, 'complete');
    expect(groupOf(GROUP_LABELS.fills)).toBeTruthy();
    expect(screen.getByText(noticeDraft('raid'))).toBeTruthy();
    expect(screen.queryByRole('group', { name: UI_TEXTS.bringsThisData })).toBeNull();
  });

  it('«No importar», inválido y «Sin cambios»', () => {
    show(P014, null);
    expect(screen.getByText(`${UI_TEXTS.chosen}:`, { exact: false }).textContent).toContain(
      UI_TEXTS.doNotImport,
    );

    document.body.innerHTML = '';
    show(PRJ07);
    expect(screen.getByText(PRJ07.reason as string)).toBeTruthy();
    expect(document.querySelector('details')).toBeNull();

    document.body.innerHTML = '';
    show(P012);
    expect(screen.getByText(NOTHING_TO_IMPORT)).toBeTruthy();
  });

  it('«Sin cambios» por un borrador (reservas T238): dice que hay secciones en borrador, no «Nada que importar»', () => {
    show(
      preview({
        sourceId: 'P-014',
        state: 'upToDate',
        choices: [],
        notices: [{ kind: 'draft', text: noticeDraft('milestones') }],
        draftBlocked: true,
      }),
      null,
      'complete',
    );
    expect(screen.getByText(NOTHING_TO_IMPORT_DRAFTS)).toBeTruthy();
    expect(screen.queryByText(NOTHING_TO_IMPORT)).toBeNull();
  });

  it('«Sin cambios» con avisos que no son de borrador: «Nada que importar», no el texto de borradores', () => {
    show(
      preview({
        sourceId: 'P-014',
        state: 'upToDate',
        choices: [],
        notices: [
          { kind: 'quality', text: 'Falta la fecha de inicio.' },
          { kind: 'params', text: noticeWeights() },
          { kind: 'dropped', text: 'H-01 repetido en el libro: se usa la primera fila.' },
          { kind: 'ids', text: '1 hito sin ID no se importó.' },
        ],
      }),
      null,
      'complete',
    );
    expect(screen.getByText(NOTHING_TO_IMPORT)).toBeTruthy();
    expect(screen.queryByText(NOTHING_TO_IMPORT_DRAFTS)).toBeNull();
  });

  it('«Sin cambios» por un borrador cuyo aviso quedó fuera del recorte a 200: decide la marca del plan, no la lista', () => {
    show(
      preview({
        sourceId: 'P-014',
        state: 'upToDate',
        choices: [],
        notices: Array.from({ length: 200 }, (_, i) => ({
          kind: 'dropped' as const,
          text: `H-${String(i)} repetido en el libro: se usa la primera fila.`,
        })),
        truncated: { fills: 0, adds: 0, differs: 0, notices: 1 },
        draftBlocked: true,
      }),
      null,
      'complete',
    );
    expect(screen.getByText(NOTHING_TO_IMPORT_DRAFTS)).toBeTruthy();
    expect(screen.queryByText(NOTHING_TO_IMPORT)).toBeNull();
  });

  it('modo completar: sin línea de elección, con los cuatro grupos', () => {
    show(P014, 'complete', 'complete');
    expect(screen.queryByText(`${UI_TEXTS.chosen}:`, { exact: false })).toBeNull();
    expect(groupOf(GROUP_LABELS.differs).hasAttribute('open')).toBe(true);
  });
});
