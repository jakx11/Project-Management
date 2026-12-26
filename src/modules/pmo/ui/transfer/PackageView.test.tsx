// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useMemo, useState } from 'react';
import { describe, expect, it } from 'vitest';
import type { ProjectView } from '../../../../renderer/api';
import { expectNoViolations } from '../../../../renderer/test-utils';
import { ANNEX_A_PARAMS } from '../../domain/types';
import { computeProject } from '../../main/compute';
import type { Project } from '../../model';
import { summarize } from '../../transfer/summary';
import { newTransfer } from '../../transfer/template';
import { must } from '../../transfer/test-fixtures';
import { TEXTS } from '../../transfer/texts';
import type { TransferData } from '../../transfer/types';
import { scadaProject, TODAY } from '../test-fixtures';
import { PackageView } from './PackageView';

// T430 · Paquete: filtros, estados con texto, editor de punto, grupos (CT-15, CT-28), solo lectura y axe.

import { requiredFields } from '../../../../renderer/test-utils';
const viewOf = (patch: Partial<Project> = {}): ProjectView => {
  const project = scadaProject(patch);
  return { ...project, computed: computeProject(project, ANNEX_A_PARAMS, TODAY), notices: [] };
};

function Harness({ readOnly = false, initial }: { readOnly?: boolean; initial?: TransferData }) {
  const [transfer, setTransfer] = useState<TransferData>(initial ?? newTransfer());
  const summary = useMemo(
    () => summarize(transfer, { today: TODAY, approvedBudgetUsd: null, schedule: null }),
    [transfer],
  );
  return (
    <main>
      <PackageView
        transfer={transfer}
        summary={summary}
        today={TODAY}
        view={viewOf()}
        readOnly={readOnly}
        errors={{}}
        edit={(fn) => setTransfer((t) => fn(t))}
        flush={() => Promise.resolve()}
        go={() => undefined}
      />
      <output data-testid="sum">
        {summary.donePoints}/{summary.activePoints}
      </output>
    </main>
  );
}

const show = (props: { readOnly?: boolean; initial?: TransferData } = {}) => {
  document.documentElement.lang = 'es';
  document.title = 'PULSE PMO';
  return render(<Harness {...props} />);
};

const rowSelects = () => screen.queryAllByLabelText(/^Estado de T-/);
const dialog = () => screen.getByRole('dialog');

describe('T430: lista y filtros', () => {
  it('muestra los 44 puntos con ID, texto, grupo, estado y crítico con texto', () => {
    show();
    expect(screen.getByText(TEXTS.t074)).toBeTruthy();
    expect(rowSelects()).toHaveLength(44);
    expect(screen.getByText('Documentación técnica', { selector: 'th' })).toBeTruthy();
    expect(screen.getAllByText('Crítico', { selector: '.pill' })).toHaveLength(28);
    const first = must(rowSelects()[0]) as HTMLSelectElement;
    expect(first.value).toBe('pendiente');
    expect(within(first).getByRole('option', { name: 'Pendiente' })).toBeTruthy();
    expect(within(first).getByRole('option', { name: 'Cumplido' })).toBeTruthy();
    expect(within(first).getByRole('option', { name: 'N/A' })).toBeTruthy();
  });

  it('«Solo críticos» deja 28', async () => {
    show();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Solo críticos' }));
    expect(screen.getByText('28 de 44 puntos')).toBeTruthy();
    expect(rowSelects()).toHaveLength(28);
  });

  it('filtros combinados y sin resultados con «Quitar filtros»', async () => {
    show();
    await userEvent.selectOptions(screen.getByLabelText('Grupo'), 'G-01');
    const inGroup = rowSelects().length;
    expect(inGroup).toBeGreaterThan(0);
    expect(inGroup).toBeLessThan(44);
    await userEvent.selectOptions(screen.getByLabelText('Estado'), 'cumplido');
    expect(screen.getByText(TEXTS.t079)).toBeTruthy();
    expect(screen.getByText(`0 de 44 puntos`)).toBeTruthy();
    const empty = must(document.querySelector('.empty')) as HTMLElement;
    await userEvent.click(within(empty).getByRole('button', { name: TEXTS.t080 }));
    expect(screen.queryByText(TEXTS.t079)).toBeNull();
    expect(rowSelects()).toHaveLength(44);
    await userEvent.type(screen.getByLabelText('Buscar'), 't-08');
    expect(rowSelects()).toHaveLength(1);
  });

  it('marcar el estado desde la lista cambia el resumen (props.edit)', async () => {
    show();
    expect(screen.getByTestId('sum').textContent).toBe('0/44');
    await userEvent.selectOptions(must(rowSelects()[0]), 'cumplido');
    expect(screen.getByTestId('sum').textContent).toBe('1/44');
    await userEvent.selectOptions(must(rowSelects()[1]), 'na');
    expect(screen.getByTestId('sum').textContent).toBe('1/43');
    expect(screen.getByText('N/A', { selector: '.tc-stl' })).toBeTruthy();
    expect(screen.getByText('Cumplido', { selector: '.tc-stl' })).toBeTruthy();
  });
});

describe('T430: editor de punto', () => {
  it('editar y aplicar cambia el punto y el resumen; muestra la carpeta como solo texto', async () => {
    show();
    await userEvent.click(screen.getByRole('button', { name: TEXTS.t081 }));
    const dlg = within(dialog());
    expect(dlg.getByText(TEXTS.t082)).toBeTruthy();
    await userEvent.selectOptions(dlg.getByLabelText('Estado'), 'cumplido');
    await userEvent.click(dlg.getByRole('button', { name: TEXTS.t084 }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByTestId('sum').textContent).toBe('1/44');
  });

  it('un valor no válido se dice junto al campo y no se aplica', async () => {
    const t = newTransfer();
    const bad: TransferData = {
      ...t,
      points: t.points.map((p) => (p.pointId === 'T-08' ? { ...p, evidence: 'x'.repeat(2001) } : p)),
    };
    show({ initial: bad });
    await userEvent.click(screen.getByRole('button', { name: TEXTS.t081 }));
    const dlg = within(dialog());
    await userEvent.click(dlg.getByRole('button', { name: TEXTS.t084 }));
    expect(dlg.getByText(/demasiado largo/)).toBeTruthy();
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('quitar un punto pide confirmación con foco en «Cancelar» y el nuevo toma el número de su posición (CR-11)', async () => {
    show();
    await userEvent.click(screen.getByRole('button', { name: 'Editar punto T-44' }));
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Quitar punto T-44' }));
    expect(within(dialog()).getByText(TEXTS.t197)).toBeTruthy();
    expect(document.activeElement).toBe(within(dialog()).getByRole('button', { name: 'Cancelar' }));
    await userEvent.click(within(dialog()).getByRole('button', { name: TEXTS.t199 }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText(TEXTS.t085)).toBeTruthy();

    await userEvent.click(screen.getAllByRole('button', { name: TEXTS.t076 })[0] as HTMLElement);
    const dlg = within(dialog());
    expect(dlg.getByText('Se asigna al agregar')).toBeTruthy();
    await userEvent.type(dlg.getByLabelText('Punto de verificación'), 'Punto nuevo de prueba');
    await userEvent.click(dlg.getByRole('button', { name: TEXTS.t087 }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText(TEXTS.t074)).toBeTruthy();
    const row = must(screen.getByText('Punto nuevo de prueba').closest('tr') ?? undefined);
    // Queda al final de su grupo, con el número de esa posición; la lista vuelve a ser de 44 seguidos.
    expect(within(row).getByText(/^T-\d\d$/)).toBeTruthy();
    expect(screen.getByRole('table').querySelectorAll('tr[id^="pt-"]')).toHaveLength(44);
    expect(screen.queryByRole('row', { name: /T-45/ })).toBeNull();
    expect(within(row).queryByText('Crítico', { selector: '.pill' })).toBeNull();
  });

  it('cancelar la confirmación vuelve al editor sin quitar nada', async () => {
    show();
    await userEvent.click(screen.getByRole('button', { name: TEXTS.t081 }));
    await userEvent.click(within(dialog()).getByRole('button', { name: TEXTS.t083 }));
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Cancelar' }));
    expect(within(dialog()).getByText(TEXTS.t082)).toBeTruthy();
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Cerrar' }));
    expect(screen.getByText(TEXTS.t074)).toBeTruthy();
  });
});

describe('T430: grupos del paquete', () => {
  it('CT-28: quitar un grupo con puntos no se permite y el aviso dice qué hacer', async () => {
    show();
    await userEvent.click(screen.getByRole('button', { name: TEXTS.t075 }));
    const dlg = within(dialog());
    expect(dlg.getByText(TEXTS.t088)).toBeTruthy();
    await userEvent.click(dlg.getAllByRole('button', { name: TEXTS.t089 })[0] as HTMLElement);
    const notice = within(screen.getAllByRole('dialog').at(-1) as HTMLElement);
    expect(notice.getByText(TEXTS.t194)).toBeTruthy();
    expect(notice.getByText(/«Documentación técnica» tiene \d+ puntos\. Mueva esos puntos/)).toBeTruthy();
    await userEvent.click(notice.getByRole('button', { name: TEXTS.t196 }));
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    await userEvent.click(within(dialog()).getByRole('button', { name: TEXTS.t091 }));
    await userEvent.click(screen.getByRole('button', { name: TEXTS.t075 }));
    expect(within(dialog()).getAllByRole('textbox').length).toBe(8);
  });

  it('renombra, agrega y quita un grupo vacío', async () => {
    show();
    await userEvent.click(screen.getByRole('button', { name: TEXTS.t075 }));
    let dlg = within(dialog());
    const name = dlg.getByLabelText('Nombre del grupo 1');
    await userEvent.clear(name);
    await userEvent.type(name, 'Documentos');
    await userEvent.type(dlg.getByLabelText('Nombre del grupo nuevo'), 'Extra');
    await userEvent.click(dlg.getByRole('button', { name: TEXTS.t090 }));
    await userEvent.click(dlg.getByRole('button', { name: TEXTS.t091 }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getAllByText('Documentos', { exact: false }).length).toBeGreaterThan(0);

    await userEvent.click(screen.getByRole('button', { name: TEXTS.t075 }));
    dlg = within(dialog());
    expect(dlg.getByLabelText('Nombre del grupo 8')).toBeTruthy();
    const extraRemove = dlg.getAllByRole('button', { name: TEXTS.t089 }).at(-1) as HTMLElement;
    await userEvent.click(extraRemove);
    expect(dlg.queryByLabelText('Nombre del grupo 8')).toBeNull();
    await userEvent.click(dlg.getByRole('button', { name: TEXTS.t091 }));
    await userEvent.click(screen.getByRole('button', { name: TEXTS.t075 }));
    expect(within(dialog()).queryByLabelText('Nombre del grupo 8')).toBeNull();
  });
});

describe('T430: solo lectura y accesibilidad', () => {
  it('con solo lectura todos los controles de edición están deshabilitados', () => {
    show({ readOnly: true });
    for (const s of rowSelects()) expect((s as HTMLSelectElement).disabled).toBe(true);
    for (const name of [TEXTS.t075, TEXTS.t076, 'Editar punto T-08']) {
      for (const b of screen.getAllByRole('button', { name }))
        expect((b as HTMLButtonElement).disabled).toBe(true);
    }
  });

  it('0 violaciones de axe: lista, editor y grupos', async () => {
    show();
    await expectNoViolations();
    await userEvent.click(screen.getByRole('button', { name: TEXTS.t081 }));
    await expectNoViolations();
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Cerrar' }));
    await userEvent.click(screen.getByRole('button', { name: TEXTS.t075 }));
    await expectNoViolations();
  });
});

describe('T430: grupos (hallazgo del revisor)', () => {
  it('un nombre escrito en «Grupo nuevo» sin pulsar «Agregar grupo» no se pierde al aplicar', async () => {
    show();
    await userEvent.click(screen.getByRole('button', { name: TEXTS.t075 }));
    await userEvent.type(within(dialog()).getByLabelText('Nombre del grupo nuevo'), 'Redes');
    await userEvent.click(within(dialog()).getByRole('button', { name: TEXTS.t091 }));
    expect(screen.queryByRole('dialog')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: TEXTS.t075 }));
    expect((within(dialog()).getByLabelText('Nombre del grupo 8') as HTMLInputElement).value).toBe('Redes');
  });

  it('un nombre repetido (sin importar mayúsculas) no se aplica y el mensaje lo explica', async () => {
    show();
    await userEvent.click(screen.getByRole('button', { name: TEXTS.t075 }));
    const dlg = within(dialog());
    const first = (dlg.getByLabelText('Nombre del grupo 1') as HTMLInputElement).value;
    const second = dlg.getByLabelText('Nombre del grupo 2');
    await userEvent.clear(second);
    await userEvent.type(second, first.toUpperCase());
    await userEvent.click(dlg.getByRole('button', { name: TEXTS.t091 }));
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(dlg.getByText('Ya existe un grupo con ese nombre.')).toBeTruthy();
    expect(second.getAttribute('aria-invalid')).toBe('true');
  });
});

describe('CR-11: cambiar un punto de grupo desde el editor', () => {
  it('renumera para que los números sigan el orden en que se ven', async () => {
    show();
    await userEvent.click(screen.getByRole('button', { name: 'Editar punto T-01' }));
    const dlg = within(dialog());
    await userEvent.selectOptions(dlg.getByLabelText('Grupo'), 'G-02');
    await userEvent.click(dlg.getByRole('button', { name: 'Aplicar al punto T-01' }));
    const ids = [...screen.getByRole('table').querySelectorAll('tr[id^="pt-"]')].map((r) => r.id.slice(3));
    expect(ids).toEqual(Array.from({ length: 44 }, (_, i) => `T-${String(i + 1).padStart(2, '0')}`));
  });
});

describe('CR-02 y CR-03: paquete de transferencia', () => {
  it('el punto exige su texto y los grupos su nombre', async () => {
    show();
    await userEvent.click(screen.getByRole('button', { name: 'Editar punto T-44' }));
    expect(requiredFields(screen.getByRole('dialog'))).toEqual(['Punto de verificación']);
    expect(within(screen.getByRole('dialog')).getByText('Campo obligatorio')).toBeTruthy();
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('button', { name: TEXTS.t075 }));
    const names = requiredFields(screen.getByRole('dialog'));
    expect(names.length).toBeGreaterThan(0);
    expect(names.every((n) => /^Nombre del grupo \d+$/.test(n))).toBe(true);
    expect(within(screen.getByRole('dialog')).getByText('Campo obligatorio')).toBeTruthy();
  });
});
