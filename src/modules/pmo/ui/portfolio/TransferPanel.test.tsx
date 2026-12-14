// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { expectNoViolations } from '../../../../renderer/test-utils';
import { summarize } from '../../portfolio/aggregate';
import { NO_FILTERS } from '../../portfolio/aggregate-types';
import type { FileInfo, PortfolioProject } from '../../portfolio/model';
import { digest } from '../../transfer/digest';
import { newTransfer } from '../../transfer/template';
import type { TransferDigest, Verdict } from '../../transfer/types';
import { DataTab } from './DataTab';
import { DataNotices } from './PortfolioNotices';
import { PortfolioTab } from './PortfolioTab';
import { dataNoticeCount } from './portfolio-state';
import type { TabProps } from './tab-types';
import { loadResult, portfolioProject } from './test-fixtures';

// T442 (CT-22, CT-25, CT-26): panel «Transferencia y cierre por proyecto» del Tablero, chips, motivo de una
// transferencia ilegible, aviso con enlace a Datos y la etiqueta del libro de transferencia en Datos.

afterEach(cleanup);

const CUTOFF = '2027-03-01';
const OK: Verdict = { ok: true, text: 'SÍ: se puede firmar (con pendientes registrados)', reasons: [] };
const NO: Verdict = { ok: false, text: 'NO todavía', reasons: ['Faltan 6 puntos críticos'] };
const digestWith = (over: Partial<TransferDigest> = {}): TransferDigest => ({
  ...digest(newTransfer()),
  verdictTransfer: NO,
  verdictFinal: NO,
  ...over,
});
const ISSUE =
  'La transferencia de esta copia no se puede leer: el campo «points» no es válido. El resto del proyecto sí se lee.';

const projects: PortfolioProject[] = [
  portfolioProject('P-001', {
    general: { name: 'Migración del monitoreo' },
    transferDigest: digestWith({
      packagePct: 63,
      critical: { active: 20, done: 14, pending: 6 },
      open: { total: 3, high: 2, medium: 1, low: 0 },
      contractEnds: ['2027-02-20', '2027-03-15'],
      verdictTransfer: OK,
    }),
  }),
  portfolioProject('P-002', { general: { name: 'Reemplazo de UPS' }, transferDigest: digestWith() }),
  portfolioProject('P-003', { general: { name: 'Sin transferencia aún' } }),
  portfolioProject('P-004', { general: { name: 'Transferencia rota' }, transferIssue: ISSUE }),
];

function props(list: PortfolioProject[] = projects, over: Partial<TabProps> = {}): TabProps {
  return {
    summary: summarize(list, { cutoff: CUTOFF, filters: NO_FILTERS, includeClosed: false }),
    projects: list,
    load: loadResult(list),
    cutoff: CUTOFF,
    filters: NO_FILTERS,
    includeClosed: false,
    projectKey: list[0]?.key ?? null,
    openProject: () => undefined,
    goTab: () => undefined,
    ...over,
  };
}

const panel = () => screen.getByRole('region', { name: 'Transferencia y cierre por proyecto' });
const rows = () => within(panel()).getAllByRole('row').slice(1);

describe('transferencia: panel del Tablero (T442)', () => {
  it('CT-22: sin ninguna transferencia ni motivo, el panel no aparece', () => {
    render(<PortfolioTab {...props([portfolioProject('P-001'), portfolioProject('P-002')])} />);
    expect(screen.queryByRole('region', { name: 'Transferencia y cierre por proyecto' })).toBeNull();
  });

  it('una fila por proyecto con avance, críticos, Altos, contratos y los dos veredictos en texto', () => {
    render(<PortfolioTab {...props()} />);
    expect(within(panel()).getByText('4 de 4 proyectos')).toBeTruthy();
    const r = rows();
    expect(r).toHaveLength(4);
    const first = r.find((x) => x.textContent?.includes('P-001'));
    const text = first?.textContent ?? '';
    expect(text).toContain('63 %');
    expect(text).toContain('6');
    expect(text).toContain('2');
    expect(text).toContain('1 por vencer');
    expect(text).toContain('1 vencidos');
    expect(text).toContain('Lista para firmar');
    expect(text).toContain('SÍ: se puede firmar (con pendientes registrados)');
    expect(text).toContain('Aún no');
    const second = r.find((x) => x.textContent?.includes('P-002'));
    expect(second?.textContent).toContain('Aún no');
    expect(second?.textContent).not.toContain('Lista para firmar');
    expect(r.find((x) => x.textContent?.includes('P-003'))?.textContent).toContain(
      'Sin transferencia: la pestaña no se ha abierto.',
    );
  });

  it('CT-22: el chip «Listos para firmar» deja solo el listo, con su veredicto en texto', async () => {
    const user = userEvent.setup();
    render(<PortfolioTab {...props()} />);
    const chips = within(panel()).getByRole('group', { name: 'Filtro de transferencia' });
    expect(within(chips).getByRole('button', { name: 'Todos' }).getAttribute('aria-pressed')).toBe('true');
    await user.click(within(chips).getByRole('button', { name: /Listos para firmar/ }));
    expect(
      within(chips)
        .getByRole('button', { name: /Listos para firmar/ })
        .getAttribute('aria-pressed'),
    ).toBe('true');
    expect(within(panel()).getByText('1 de 4 proyectos · filtro: listos para firmar')).toBeTruthy();
    const r = rows();
    expect(r).toHaveLength(1);
    expect(r[0]?.textContent).toContain('P-001');
    expect(r[0]?.textContent).toContain('SÍ: se puede firmar');
    await user.click(within(chips).getByRole('button', { name: 'Todos' }));
    expect(rows()).toHaveLength(4);
  });

  it('sin ningún listo, el chip muestra el estado vacío', async () => {
    const user = userEvent.setup();
    render(<PortfolioTab {...props([projects[1] as PortfolioProject, projects[2] as PortfolioProject])} />);
    await user.click(within(panel()).getByRole('button', { name: /Listos para firmar/ }));
    expect(within(panel()).getByText('Ningún proyecto está listo para firmar.')).toBeTruthy();
  });

  it('CT-25: la fila de una transferencia ilegible muestra su motivo y el proyecto sigue en el Tablero', () => {
    render(<PortfolioTab {...props()} />);
    const broken = rows().find((x) => x.textContent?.includes('P-004'));
    expect(broken?.textContent).toContain(ISSUE);
    expect(
      within(screen.getByRole('region', { name: 'Estatus por proyecto' })).getByText(/P-004/),
    ).toBeTruthy();
  });

  it('el panel solo cuenta: lleva la nota de que la salud no cambia', () => {
    render(<PortfolioTab {...props()} />);
    expect(
      within(panel()).getByText(
        'El Tablero solo cuenta y avisa: la salud del proyecto no cambia con estos indicadores.',
      ),
    ).toBeTruthy();
  });

  it('abrir un proyecto desde su fila llama a openProject con su clave', async () => {
    const user = userEvent.setup();
    const openProject = vi.fn();
    render(<PortfolioTab {...props(projects, { openProject })} />);
    await user.click(within(panel()).getByRole('button', { name: /P-002/ }));
    expect(openProject).toHaveBeenCalledWith('P-002');
  });

  it('CT-26: 0 violaciones de axe', async () => {
    const { container } = render(<PortfolioTab {...props()} />);
    await expectNoViolations(container);
  });
});

describe('transferencia: aviso y Datos (T442)', () => {
  it('CT-25: aviso «1 transferencia ilegible» con el proyecto y enlace «Ver en Datos»', async () => {
    const user = userEvent.setup();
    const goTab = vi.fn();
    render(<DataNotices load={loadResult(projects)} goTab={goTab} />);
    expect(screen.getByText('1 transferencia ilegible')).toBeTruthy();
    expect(
      screen.getByText(
        /La copia publicada de P-004 trae una transferencia que no se pudo leer\. El proyecto se muestra sin sus datos de cierre; los demás no cambian\./,
      ),
    ).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Ver en Datos' }));
    expect(goTab).toHaveBeenCalledWith('datos');
  });

  it('sin transferencias ilegibles no hay aviso', () => {
    const { container } = render(
      <DataNotices load={loadResult([projects[0] as PortfolioProject])} goTab={() => undefined} />,
    );
    expect(container.textContent).toBe('');
  });

  it('Datos lista el motivo de la transferencia ilegible y lo cuenta', () => {
    const load = loadResult(projects);
    expect(dataNoticeCount(load)).toBe(1);
    render(<DataTab {...props(projects, { load })} />);
    expect(screen.getAllByText(ISSUE).length).toBeGreaterThan(0);
  });

  it('un libro de transferencia sale en archivos leídos como «Libro de transferencia (.xlsx)», proyectos «—»', () => {
    const file: FileInfo = {
      file: '27_PULSE_Transferencia_P-021.xlsx',
      kind: 'transferencia',
      label: 'ana',
      author: 'ana',
      updatedAt: '2027-03-01T10:00:00.000Z',
      format: 'xlsx',
      projectCount: 0,
      idRange: null,
    };
    const load = loadResult(projects, { files: [file] });
    render(<DataTab {...props(projects, { load })} />);
    expect(screen.getByText('Libro de transferencia (.xlsx)')).toBeTruthy();
  });
});
