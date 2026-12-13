// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DECLARATIONS, TEXTS } from '../../transfer/texts';
import { newTransfer } from '../../transfer/template';
import { punch } from '../../transfer/test-fixtures';
import { actaInput, readyToSign, withPointCount } from './acta-test-utils';
import { buildActaTransferencia } from './acta-model';
import { ActaTransferencia } from './ActaTransferencia';

// T435 · CT-23: el Acta de Transferencia a Operaciones (A4 horizontal, 3 hojas), siempre en claro, sin internet.

describe('buildActaTransferencia · modelo (CT-23)', () => {
  it('tiene las seis secciones de la spec, en su orden y con los títulos aprobados', () => {
    const model = buildActaTransferencia(actaInput());
    expect(model.sections.map((s) => s.title)).toEqual([
      TEXTS.t142,
      TEXTS.t143,
      TEXTS.t144,
      TEXTS.t145,
      TEXTS.t147,
      TEXTS.t152,
    ]);
    expect(model.title).toBe(TEXTS.t141);
    expect(model.org).toBe(TEXTS.t140);
  });

  it('los datos del proyecto salen de general y la entrega lleva el ID', () => {
    const input = actaInput();
    const model = buildActaTransferencia(input);
    const find = (label: string) => model.delivery.find((r) => r.label === label)?.value;
    expect(find('Proyecto')).toBe(`${input.id} · ${input.general.name}`);
    expect(find('Gerente de proyecto')).toBe(input.general.projectManager);
    expect(find('Sponsor Ejecutivo')).toBe(input.general.sponsor);
    expect(model.delivery).toHaveLength(14);
  });

  it('con «NO todavía» el acta lo dice, con sus motivos', () => {
    const input = actaInput();
    const model = buildActaTransferencia(input);
    expect(model.verdict.ok).toBe(false);
    expect(model.verdict.text).toBe(input.summary.verdictTransfer.text);
    expect(model.verdict.text.startsWith('NO todavía')).toBe(true);
  });

  it('listo para firmar: el veredicto dice SÍ y las dos casillas siguen en blanco', () => {
    const model = buildActaTransferencia(actaInput(readyToSign()));
    expect(model.verdict.ok).toBe(true);
    expect(model.acceptance.map((a) => a.label)).toEqual([TEXTS.t149, TEXTS.t150]);
    expect(model.acceptance.every((a) => !a.checked)).toBe(true);
    expect(model.declaration).toBe(DECLARATIONS.transfer);
  });

  it('el paquete lleva todos los puntos por grupo, con avance y los críticos marcados', () => {
    const t = newTransfer();
    const model = buildActaTransferencia(actaInput(t));
    expect(model.groups.map((g) => g.name)).toEqual(t.groups.map((g) => g.name));
    expect(model.groups.flatMap((g) => g.points)).toHaveLength(t.points.length);
    const first = model.groups[0];
    expect(first?.progress).toBe('0 de 10');
    expect(model.groups.flatMap((g) => g.points).filter((p) => p.critical)).toHaveLength(28);
  });

  it('80 puntos: ninguno se pierde', () => {
    const t = withPointCount(80);
    const model = buildActaTransferencia(actaInput(t));
    const ids = model.groups.flatMap((g) => g.points.map((p) => p.id));
    expect(new Set(ids).size).toBe(80);
  });

  it('las 6 firmas van en blanco con su rol; los pendientes abiertos aparecen y los cerrados no', () => {
    const t = {
      ...newTransfer(),
      punchList: [punch({ itemId: 'P-01' }), punch({ itemId: 'P-02', status: 'Cerrado' })],
    };
    const model = buildActaTransferencia(actaInput(t));
    expect(model.signatures).toHaveLength(6);
    expect(model.signatures.map((s) => s.role)).toEqual(t.signatures.map((s) => s.role));
    expect(model.punch.map((p) => p.id)).toEqual(['P-01']);
  });
});

describe('<ActaTransferencia /> · CT-23', () => {
  it('muestra el título, las seis secciones y el veredicto; funciona sin internet y lleva el logo incluido', () => {
    const { container } = render(<ActaTransferencia input={actaInput()} />);
    const sheet = screen.getByRole('article', { name: TEXTS.t141 });
    for (const title of [TEXTS.t142, TEXTS.t143, TEXTS.t144, TEXTS.t145, TEXTS.t147, TEXTS.t152])
      expect(within(sheet).getByRole('heading', { name: title })).toBeTruthy();
    expect(within(sheet).getByText(/^NO todavía/)).toBeTruthy();
    expect(container.querySelectorAll('.acta-page')).toHaveLength(3);
    const images = [...container.querySelectorAll('img')];
    expect(images.length).toBeGreaterThan(0);
    for (const img of images) expect(img.getAttribute('src') ?? '').not.toMatch(/^(https?:)?\/\//);
    expect(container.innerHTML).not.toMatch(/https?:\/\//);
  });

  it('es A4 horizontal y siempre en claro', () => {
    const { container } = render(<ActaTransferencia input={actaInput()} />);
    const root = container.querySelector('.acta-sheet');
    expect(root?.getAttribute('data-orientation')).toBe('landscape');
    expect(root?.getAttribute('data-theme')).toBe('light');
  });

  it('con 80 puntos pinta los 80 en el paquete', () => {
    render(<ActaTransferencia input={actaInput(withPointCount(80))} />);
    const table = screen.getByRole('table', { name: TEXTS.t145 });
    expect(within(table).getAllByRole('row').length).toBeGreaterThanOrEqual(80);
  });

  it('glifo del punto cumplido, avance por grupo y acta firmada de la fase', () => {
    const t = newTransfer();
    const done = {
      ...t,
      points: t.points.map((p) => (p.groupId === 'G-01' ? { ...p, status: 'cumplido' as const } : p)),
      phases: t.phases.map((f) => ({ ...f, transferActSigned: true })),
    };
    const model = buildActaTransferencia(actaInput(done));
    expect(model.groups[0]?.points.every((p) => p.status === '☑')).toBe(true);
    expect(model.groups[0]?.pct).toBe(100);
    expect(model.groups[0]?.progress).toBe('10 de 10');
    expect(model.phases[0]?.signed).toBe('☑');
  });

  it('el glifo de un punto pendiente es ☐ y el de uno que no aplica es N/A', () => {
    const t = newTransfer();
    const first = t.points[0];
    const second = t.points[1];
    const model = buildActaTransferencia(
      actaInput({
        ...t,
        points: t.points.map((p) => (p.pointId === second?.pointId ? { ...p, status: 'na' as const } : p)),
      }),
    );
    const rows = model.groups.flatMap((g) => g.points);
    expect(rows.find((p) => p.id === first?.pointId)?.status).toBe('☐');
    expect(rows.find((p) => p.id === second?.pointId)?.status).toBe('N/A');
  });
});
