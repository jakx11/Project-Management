// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { Rate, SaveBar } from './fields';
import { sectionClient, showSection } from './section-test-utils';
import { SectionView } from './sections';
import { scadaView, TODAY } from './test-fixtures';

// Bloque 8: mensaje «Guardado exitosamente» en todas las secciones, título de RAID y calificación sin calificar.
// La parte que solo se ve en pantalla (fila única, mensaje a la vista) la cubre e2e/guardado.e2e.ts.

const SAVED = 'Guardado exitosamente';
const savedStatus = () => screen.getByText(SAVED).closest('[role="status"]') as HTMLElement;

describe('bloque 8: calificación 1-5 sin calificar', () => {
  it('no lleva la clase `empty` (la del estado vacío de las listas, que la partía en dos filas)', () => {
    render(<Rate value={null} label="Dependencias" onChange={() => undefined} />);
    const group = screen.getByRole('radiogroup', { name: 'Dependencias' });
    expect(group.classList.contains('empty')).toBe(false);
    expect(group.classList.contains('unrated')).toBe(true);
  });

  it('calificada, no lleva ninguna de las dos', () => {
    render(<Rate value={3} label="Dependencias" onChange={() => undefined} />);
    const group = screen.getByRole('radiogroup', { name: 'Dependencias' });
    expect(group.classList.contains('unrated')).toBe(false);
  });
});

describe('bloque 8: SaveBar muestra el guardado junto al botón', () => {
  const bar = (patch: { saved?: boolean; changes?: number; failure?: string | null }) =>
    render(
      <SaveBar
        label="Guardar algo"
        changes={patch.changes ?? 0}
        stamp={null}
        failure={patch.failure ?? null}
        busy={false}
        saved={patch.saved ?? false}
        onDiscard={() => undefined}
        onSave={() => undefined}
      />,
    );

  it('guardado y sin cambios: «Guardado exitosamente» con glifo, en un role=status', () => {
    bar({ saved: true });
    const status = savedStatus();
    expect(status.textContent).toContain(SAVED);
    expect(status.querySelector('svg')).not.toBeNull();
    expect(screen.queryByText('Sin cambios.')).toBeNull();
  });

  it('si la persona vuelve a editar, el mensaje se va y manda el borrador', () => {
    bar({ saved: true, changes: 2 });
    expect(screen.queryByText(SAVED)).toBeNull();
    expect(screen.getByText(/2 cambios sin guardar/)).toBeTruthy();
  });

  it('un fallo manda sobre el guardado', () => {
    bar({ saved: true, failure: 'No se pudo guardar.' });
    expect(screen.queryByText(SAVED)).toBeNull();
    expect(screen.getByText('No se pudo guardar.')).toBeTruthy();
  });

  it('sin guardar nada, sigue diciendo «Sin cambios.»', () => {
    bar({});
    expect(screen.getByText('Sin cambios.')).toBeTruthy();
  });
});

describe('bloque 8: RAID', () => {
  it('el título de la sección es «RAID (Risk, Assumption, Issue, Dependency)»', () => {
    showSection(sectionClient().client, 'raid');
    expect(
      screen.getByRole('heading', { level: 2, name: 'RAID (Risk, Assumption, Issue, Dependency)' }),
    ).toBeTruthy();
  });
});

describe('bloque 8: «Guardado exitosamente» en cada sección', () => {
  it('Clasificación: junto al botón Guardar, y se va al volver a editar', async () => {
    const user = userEvent.setup();
    const { client } = sectionClient();
    showSection(client, 'clasificacion');
    await user.click(
      within(screen.getByRole('radiogroup', { name: 'Dependencias' })).getByRole('radio', { name: '5' }),
    );
    await user.click(screen.getByRole('button', { name: 'Guardar clasificación' }));
    await screen.findByText(SAVED);
    const bar = screen.getByRole('button', { name: 'Guardar clasificación' }).closest('.savebar');
    expect(bar?.contains(savedStatus())).toBe(true);
    await user.click(
      within(screen.getByRole('radiogroup', { name: 'Dependencias' })).getByRole('radio', { name: '2' }),
    );
    expect(screen.queryByText(SAVED)).toBeNull();
  });

  it('Puntos de Control: junto al botón Guardar', async () => {
    const user = userEvent.setup();
    const { client } = sectionClient();
    // Como en la app: lo guardado vuelve a la pantalla (`onSaved` actualiza la vista), si no el borrador sigue distinto.
    function Live() {
      const [view, setView] = useState(scadaView());
      return <SectionView client={client} view={view} tab="pc" today={TODAY} onSaved={setView} />;
    }
    render(
      <main>
        <Live />
      </main>,
    );
    await user.type(screen.getByLabelText('PC3 · Observaciones'), 'x');
    await user.click(screen.getByRole('button', { name: 'Guardar Puntos de Control' }));
    await screen.findByText(SAVED);
    const bar = screen.getByRole('button', { name: 'Guardar Puntos de Control' }).closest('.savebar');
    expect(bar?.contains(savedStatus())).toBe(true);
  });

  // Cada lista abre su editor por una vía distinta: filas guardadas (hitos, RAID) o fila nueva (pruebas, beneficios).
  const openers: Record<string, (user: ReturnType<typeof userEvent.setup>) => Promise<void>> = {
    hitos: (user) =>
      user.click(document.querySelector<HTMLElement>('table.data button.rowlink') as HTMLElement),
    raid: (user) =>
      user.click(document.querySelector<HTMLElement>('table.data button.rowlink') as HTMLElement),
    pruebas: async (user) => {
      await user.click(screen.getByRole('button', { name: 'Agregar prueba' }));
      await user.type(within(screen.getByRole('dialog')).getByLabelText('Prueba'), 'Lazo');
    },
    beneficios: async (user) => {
      await user.click(screen.getAllByRole('button', { name: 'Agregar beneficio' })[0] as HTMLElement);
      await user.type(within(screen.getByRole('dialog')).getByLabelText('Beneficio'), 'Ahorro');
    },
  };

  it.each(['hitos', 'raid', 'pruebas', 'beneficios'])(
    '%s: tras guardar una fila, mensaje visible sobre la lista hasta abrir otra fila',
    async (tab) => {
      const user = userEvent.setup();
      const { client, update } = sectionClient();
      showSection(client, tab);
      await (openers[tab] as (u: typeof user) => Promise<void>)(user);
      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^Guardar/ }));
      await screen.findByText(SAVED);
      expect(update).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(savedStatus().textContent).toContain(SAVED);
      // Abrir una fila otra vez es volver a editar: el mensaje se va.
      await (openers[tab] as (u: typeof user) => Promise<void>)(user);
      expect(screen.queryByText(SAVED)).toBeNull();
    },
  );
});
