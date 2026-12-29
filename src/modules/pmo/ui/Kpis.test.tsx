// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { expectNoViolations } from '../../../renderer/test-utils';
import type { Rating } from '../domain/types';
import type { MilestoneRecord, RaidRecord } from '../model';
import { Kpis, kpiFigures } from './Kpis';
import { keyDate } from '../schedule/test-fixtures';
import { scadaView, TODAY } from './test-fixtures';

// Tarjetas KPI de la pantalla del proyecto: cifras derivadas de la vista, estado siempre con glifo + texto.

describe('KPI del proyecto (look and feel de CMI)', () => {
  it('deriva las cinco cifras de los datos SCADA', () => {
    const k = kpiFigures(scadaView(), TODAY);
    expect(k.health.status).toBe('Atención');
    expect(k.controlPoints).toEqual({ approved: 2, total: 7 });
    expect(k.overdueMilestones).toBe(0);
    expect(k.highRisks).toBe(0);
    expect(k.benefits).toBeNull();
  });

  it('cuenta los hitos vencidos (pendientes con fecha anterior a hoy) y los riesgos altos sin cerrar', () => {
    const milestone = (status: MilestoneRecord['status'], date: string): MilestoneRecord => ({
      milestoneId: null,
      name: 'Hito',
      owner: null,
      date,
      acceptanceCriteria: null,
      status,
    });
    const risk = (probability: Rating, impact: Rating, status: RaidRecord['status']): RaidRecord => ({
      itemId: null,
      type: 'Riesgo',
      description: null,
      probability,
      impact,
      affectedAnchor: null,
      owner: null,
      mitigation: null,
      triggerEvent: null,
      contingency: null,
      reviewDate: null,
      status,
    });
    const view = scadaView({
      milestones: [
        milestone('Atención', '2026-11-01'),
        milestone('Completado', '2026-10-01'),
        milestone('Saludable', '2026-12-30'),
      ],
      raid: [risk(5, 4, 'Abierto'), risk(5, 5, 'Cerrado')],
    });
    const k = kpiFigures(view, TODAY);
    expect(k.overdueMilestones).toBe(1);
    expect(k.highRisks).toBe(1);
  });

  it('cada estado lleva glifo y texto, la cifra va en su tarjeta y no hay violaciones axe', async () => {
    const { container } = render(
      <main>
        <Kpis view={scadaView()} today={TODAY} />
      </main>,
    );
    const list = screen.getByRole('list', { name: 'Indicadores del proyecto' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(5);
    const health = within(list).getByText('Salud del proyecto').closest('li') as HTMLElement;
    expect(health.querySelector('.kv')?.textContent).toBe('▲ Atención');
    expect(health.querySelector('.kv [aria-hidden="true"]')?.textContent).toBe('▲');
    expect(within(list).getByText('de 7')).toBeTruthy();
    expect(within(list).getByRole('img', { name: '29 por ciento del recorrido' })).toBeTruthy();
    expect(within(list).getByRole('img', { name: 'Sin datos' })).toBeTruthy();
    await expectNoViolations(container);
  });

  it('cuenta también las fechas clave vencidas sin cumplir, sin cambiar la salud (reportes-pantallas)', () => {
    const base = scadaView();
    const late = keyDate({ name: 'Visita', plannedDate: '2026-11-01' });
    const view = scadaView({
      schedule: {
        ...base.schedule,
        keyDates: [
          late,
          keyDate({ name: 'Cumplida', plannedDate: '2026-11-01', actualDate: '2026-11-02' }),
          keyDate({ name: 'Futura', plannedDate: '2027-12-01' }),
        ],
      },
    });
    const k = kpiFigures(view, TODAY);
    expect(k.overdueMilestones).toBe(1);
    expect(k.health.status).toBe(kpiFigures(base, TODAY).health.status);
  });
});
