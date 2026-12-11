// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ImportAction, ProjectPreview } from '../../../../renderer/api';
import { expectNoViolations, fakeClient, ok } from '../../../../renderer/test-utils';
import { ACTION_LABELS, STATE_LABELS, UI_TEXTS } from '../../import/reasons';
import { ImportList } from './ImportList';
import { ImportScreen } from './ImportScreen';
import { BOOK, PRJ07, importPreview, preview } from './test-fixtures';

// T231: lista de proyectos del libro con un solo control por fila (D6, D7, D16 del boceto aprobado).

const DEFAULT: Record<string, ImportAction | null> = {
  'P-012': null,
  'P-014': null,
  'P-016': null,
  'P-018': 'create',
  'P-019': 'create',
  'PRJ-07': null,
};

function list(projects: ProjectPreview[] = BOOK, selection = DEFAULT, onChange = vi.fn(), onOpen = vi.fn()) {
  document.documentElement.lang = 'es';
  document.title = 'PULSE PMO';
  render(
    <main>
      <ImportList
        projects={projects}
        selection={selection}
        onChange={onChange}
        current="P-018"
        onOpen={onOpen}
        detailId="imp-detalle"
      />
      <section id="imp-detalle" aria-label="Detalle" />
    </main>,
  );
  return { onChange, onOpen };
}

const row = (id: string) => screen.getByText(id, { selector: '.c-id' }).closest('li') as HTMLElement;
const group = (id: string) => screen.getByRole('group', { name: UI_TEXTS.whatToDo(id) });

describe('T231: ImportList', () => {
  it('cada estado con su texto y su glifo; «Nuevo» con la casilla «Crear» marcada', async () => {
    list();
    for (const p of BOOK) {
      const pill = within(row(p.sourceId)).getByText(STATE_LABELS[p.state]);
      expect(pill.className).toContain('pill');
      expect(pill.querySelector('svg.ico')).not.toBeNull();
    }
    const create = within(group('P-018')).getByRole('checkbox', { name: ACTION_LABELS.create });
    expect((create as HTMLInputElement).checked).toBe(true);
    await expectNoViolations();
  });

  it('un conflicto empieza en «No importar»: «Ya existe en la app» y «ID ocupado en la carpeta del equipo»', () => {
    list();
    const exists = group('P-014');
    expect(
      (within(exists).getByRole('radio', { name: UI_TEXTS.doNotImport }) as HTMLInputElement).checked,
    ).toBe(true);
    expect(within(exists).getByRole('radio', { name: ACTION_LABELS.complete })).toBeTruthy();
    expect(within(exists).getByRole('radio', { name: ACTION_LABELS.newId('P-020') })).toBeTruthy();

    const conflict = group('P-016');
    expect(
      (within(conflict).getByRole('radio', { name: UI_TEXTS.doNotImport }) as HTMLInputElement).checked,
    ).toBe(true);
    expect(within(conflict).getByRole('radio', { name: ACTION_LABELS.newId('P-021') })).toBeTruthy();
    expect(within(conflict).queryByRole('radio', { name: ACTION_LABELS.complete })).toBeNull();
  });

  it('el inválido no se puede marcar y muestra su motivo; «Sin cambios» tampoco tiene control', () => {
    list();
    expect(within(row('PRJ-07')).queryByRole('checkbox')).toBeNull();
    expect(within(row('PRJ-07')).queryByRole('radio')).toBeNull();
    expect(within(row('PRJ-07')).getByText(PRJ07.reason as string)).toBeTruthy();
    expect(within(row('P-012')).queryByRole('checkbox')).toBeNull();
    expect(within(row('P-012')).queryByRole('radio')).toBeNull();
  });

  it('cada control avisa la acción elegida (null = «No importar») y el nombre abre el detalle', async () => {
    const user = userEvent.setup();
    const { onChange, onOpen } = list(BOOK, { ...DEFAULT, 'P-014': 'complete' });
    await user.click(within(group('P-014')).getByRole('radio', { name: ACTION_LABELS.newId('P-020') }));
    expect(onChange).toHaveBeenLastCalledWith('P-014', 'newId');
    await user.click(within(group('P-014')).getByRole('radio', { name: UI_TEXTS.doNotImport }));
    expect(onChange).toHaveBeenLastCalledWith('P-014', null);
    await user.click(within(group('P-018')).getByRole('checkbox', { name: ACTION_LABELS.create }));
    expect(onChange).toHaveBeenLastCalledWith('P-018', null);

    const open = screen.getByRole('button', { name: 'Modernización SCADA Planta Umaña' });
    expect(open.getAttribute('aria-controls')).toBe('imp-detalle');
    await user.click(open);
    expect(onOpen).toHaveBeenCalledWith('P-014');
    expect(
      screen
        .getByRole('button', { name: 'Renovación de la red OT de la Subestación Norte' })
        .getAttribute('aria-current'),
    ).toBe('true');
  });

  it('el filtro por estado solo aparece con más de 10 proyectos (D16)', async () => {
    const user = userEvent.setup();
    list();
    expect(screen.queryByRole('group', { name: UI_TEXTS.filterLabel })).toBeNull();

    document.body.innerHTML = '';
    const many = [...BOOK, ...Array.from({ length: 6 }, (_, i) => preview({ sourceId: `P-03${String(i)}` }))];
    list(many, { ...DEFAULT, ...Object.fromEntries(many.slice(6).map((p) => [p.sourceId, 'create'])) });
    const chips = screen.getByRole('group', { name: UI_TEXTS.filterLabel });
    const all = within(chips).getByRole('button', { name: `${UI_TEXTS.filterAll} 12` });
    expect(all.getAttribute('aria-pressed')).toBe('true');
    await user.click(within(chips).getByRole('button', { name: `${STATE_LABELS.new} 8` }));
    expect(screen.getAllByRole('listitem')).toHaveLength(8);
    expect(screen.queryByText('P-014', { selector: '.c-id' })).toBeNull();
    await expectNoViolations();
  });

  it('frontera del filtro: con exactamente 10 proyectos no aparece; con 11 sí', () => {
    const extra = (n: number) =>
      Array.from({ length: n }, (_, i) => preview({ sourceId: `P-04${String(i)}` }));
    list([...BOOK, ...extra(4)]);
    expect(screen.getAllByRole('listitem')).toHaveLength(10);
    expect(screen.queryByRole('group', { name: UI_TEXTS.filterLabel })).toBeNull();

    document.body.innerHTML = '';
    list([...BOOK, ...extra(5)]);
    expect(screen.getAllByRole('listitem')).toHaveLength(11);
    expect(screen.getByRole('group', { name: UI_TEXTS.filterLabel })).toBeTruthy();
  });
});

describe('T231: el resumen cuenta solo lo marcado (D7, D8)', () => {
  it('un conflicto en «No importar» no cuenta; al elegir una acción sí', async () => {
    const user = userEvent.setup();
    render(
      <main>
        <ImportScreen
          client={fakeClient({
            import: { status: () => ok({ undo: null }), inspect: () => ok(importPreview()) },
          })}
          target={null}
          onDone={vi.fn()}
        />
      </main>,
    );
    await user.click(screen.getByRole('button', { name: UI_TEXTS.chooseFile }));
    const bar = await screen.findByRole('region', { name: UI_TEXTS.summaryRegion });
    expect(bar.textContent).toContain(UI_TEXTS.willCreate(2));
    expect(bar.textContent).not.toContain(UI_TEXTS.willComplete(1));
    expect(bar.textContent).toContain(UI_TEXTS.notImported(4));
    expect(within(bar).getByRole('button', { name: UI_TEXTS.importN(2) })).toBeTruthy();

    await user.click(within(group('P-014')).getByRole('radio', { name: ACTION_LABELS.complete }));
    expect(bar.textContent).toContain(UI_TEXTS.willComplete(1));
    expect(bar.textContent).toContain(UI_TEXTS.notImported(3));
    await user.click(within(group('P-016')).getByRole('radio', { name: ACTION_LABELS.newId('P-021') }));
    expect(bar.textContent).toContain(UI_TEXTS.willCreate(3));
    expect(within(bar).getByRole('button', { name: UI_TEXTS.importN(4) })).toBeTruthy();

    for (const id of ['P-018', 'P-019'])
      await user.click(within(group(id)).getByRole('checkbox', { name: ACTION_LABELS.create }));
    for (const id of ['P-014', 'P-016'])
      await user.click(within(group(id)).getByRole('radio', { name: UI_TEXTS.doNotImport }));
    expect(bar.textContent).toContain(UI_TEXTS.noneMarked);
    expect(
      (within(bar).getByRole('button', { name: UI_TEXTS.importN(0) }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });
});
