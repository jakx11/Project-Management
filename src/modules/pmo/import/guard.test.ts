import { DEFAULT_SCHEDULE_FIELDS } from '../model';
import type { ControlPointNumber } from '../domain/control-points';
import { emptySchedule } from '../schedule/types';
import type { BenefitRecord, ControlPointRecord, MilestoneRecord, SectionRows } from '../model';
import { validateSection } from '../main/validation';
import { guardSections } from './guard';

// T209 — nada inválido llega a la base (página importacion-excel.md §4; plan §4.3). AC4, AC12, EDGE-4.

const point = (n: ControlPointNumber, over: Partial<ControlPointRecord> = {}): ControlPointRecord => ({
  n,
  plannedDate: null,
  actualDate: null,
  decision: 'Pendiente',
  approver: null,
  cyberOtConformity: 'No aplica',
  notes: null,
  ...over,
});

const milestone = (id: string | null, name = 'Hito'): MilestoneRecord => ({
  milestoneId: id,
  name,
  owner: null,
  date: null,
  acceptanceCriteria: null,
  status: null,
});

function stored(over: Partial<SectionRows> = {}): SectionRows {
  return {
    general: {
      ...DEFAULT_SCHEDULE_FIELDS,
      name: 'Proyecto',
      businessOwner: null,
      itBusinessPartner: null,
      projectManager: null,
      sponsor: null,
      location: null,
      phase: null,
      status: 'Activo',
      startDate: null,
      plannedEndDate: null,
      approvedBudgetUsd: null,
      executedBudgetUsd: null,
      scheduleProgressPct: null,
      pendingDecision: null,
      statusComment: null,
      projectType: null,
    },
    classification: {
      factors: {
        businessImpact: null,
        techComplexity: null,
        implementationComplexity: null,
        dependencies: null,
        operationalCriticality: null,
        areasInvolved: null,
        vendorCount: null,
        residualRisk: null,
      },
      techChecklist: null,
      techForced: false,
      anchors: { cyber: null, ot: null, regulatory: null, continuity: null },
    },
    controlPoints: ([1, 2, 3, 4, 5, 6, 7] as const).map((n) => point(n)),
    milestones: [],
    raid: [],
    tests: [],
    benefits: [],
    schedule: emptySchedule(),
    transfer: null,
    plant: null,
    ...over,
  };
}

describe('AC4 — fecha fin anterior al inicio al llenar solo una (se descarta el campo llenado)', () => {
  it('llenar la fecha fin con una anterior al inicio guardado: se descarta la fecha fin', () => {
    const app = stored();
    app.general.startDate = '2027-05-01';
    const candidate = { ...app.general, plannedEndDate: '2027-04-01', sponsor: 'Ana Pérez' };
    const { sections, dropped } = guardSections(app, { general: candidate });
    expect(sections.general).toEqual({ ...app.general, sponsor: 'Ana Pérez' });
    expect(dropped).toEqual([
      {
        kind: 'dropped',
        text: 'No se importó Fin planificado del proyecto: el fin planificado del proyecto debe ser igual o posterior al inicio planificado.',
      },
    ]);
  });

  it('llenar la fecha de inicio con una posterior al fin guardado: se descarta la de inicio', () => {
    const app = stored();
    app.general.plannedEndDate = '2027-04-01';
    const { sections, dropped } = guardSections(app, {
      general: { ...app.general, startDate: '2027-05-01' },
    });
    expect(sections.general?.startDate).toBeNull();
    expect(sections.general?.plannedEndDate).toBe('2027-04-01');
    expect(dropped[0]?.text).toMatch(/^No se importó Inicio planificado del proyecto: /);
  });

  it('una calificación fuera de rango se descarta y el resto de la sección se importa', () => {
    const app = stored();
    const candidate = structuredClone(app.classification);
    candidate.factors.businessImpact = 7 as unknown as 1;
    candidate.factors.dependencies = 3;
    const { sections, dropped } = guardSections(app, { classification: candidate });
    expect(sections.classification?.factors.businessImpact).toBeNull();
    expect(sections.classification?.factors.dependencies).toBe(3);
    expect(dropped[0]?.text).toBe('No se importó Impacto al negocio: la calificación va de 1 a 5.');
  });
});

describe('AC4, EDGE-4 — ID de elemento vacío o repetido', () => {
  it('un hito agregado sin ID se descarta con aviso', () => {
    const app = stored({ milestones: [milestone('H-01')] });
    const { sections, dropped } = guardSections(app, {
      milestones: [milestone('H-01'), milestone('', 'Sin ID'), milestone('H-02', 'Bueno')],
    });
    expect(sections.milestones?.map((m) => m.milestoneId)).toEqual(['H-01', 'H-02']);
    expect(dropped).toEqual([
      { kind: 'dropped', text: 'No se importó un hito sin ID: el ID es obligatorio.' },
    ]);
  });

  it('un hito agregado con el ID de uno guardado (sin distinguir mayúsculas) se descarta', () => {
    const app = stored({ milestones: [milestone('H-01')] });
    const { sections, dropped } = guardSections(app, {
      milestones: [milestone('H-01'), milestone('h-01', 'Repetido')],
    });
    expect(sections.milestones).toEqual([milestone('H-01')]);
    expect(dropped[0]?.text).toBe('No se importó el hito h-01: el ID H-01 ya está en otra fila.');
  });
});

describe('§6, R4 — los avisos de la guarda llevan el ID crudo recortado y sin caracteres de control', () => {
  const clip = (raw: string): string => {
    const text = raw.replace(/\p{Cc}+/gu, ' ').trim();
    const chars = [...text];
    return chars.length <= 200 ? text : `${chars.slice(0, 199).join('')}…`;
  };

  it('hito repetido de ID largo: el nombre del elemento y el ID del motivo van recortados', () => {
    const long = `H-\u0007${'Z'.repeat(350)}`;
    const app = stored({ milestones: [milestone(long)] });
    const { sections, dropped } = guardSections(app, {
      milestones: [milestone(long), milestone(long.toLowerCase(), 'Repetido')],
    });
    expect(sections.milestones).toEqual([milestone(long)]);
    expect(dropped).toEqual([
      {
        kind: 'dropped',
        text: `No se importó el hito ${clip(long.toLowerCase())}: el ID ${clip(long)} ya está en otra fila.`,
      },
    ]);
    expect(dropped[0]?.text).not.toMatch(/\p{Cc}/u);
  });

  it('beneficio descartado de nombre largo: el aviso lleva el nombre recortado', () => {
    const name = `Beneficio\u0000${'b'.repeat(300)}`;
    const benefit: BenefitRecord = {
      name,
      type: null,
      kpi: null,
      baseline: null,
      target: null,
      measurementDate: '2027-02-31',
      actual: null,
      status: null,
    };
    const { dropped } = guardSections(stored(), { benefits: [benefit] });
    expect(dropped[0]?.text).toBe(
      `No se importó el beneficio «${clip(name)}»: no es una fecha válida (AAAA-MM-DD).`,
    );
  });
});

describe('AC4 — dos pasadas: los repetidos se juzgan tras quitar lo inválido', () => {
  it('si el primero de tres hitos con el mismo ID no valida, se queda el segundo y se descarta el tercero', () => {
    const app = stored();
    const bad = { ...milestone('H-05', 'Fecha mala'), date: '2027-02-31' };
    const { sections, dropped } = guardSections(app, {
      milestones: [bad, milestone('H-05', 'Segundo'), milestone('H-05', 'Tercero')],
    });
    expect(sections.milestones).toEqual([milestone('H-05', 'Segundo')]);
    expect(dropped.map((d) => d.text)).toEqual([
      'No se importó el hito H-05: no es una fecha válida (AAAA-MM-DD).',
      'No se importó el hito H-05: el ID H-05 ya está en otra fila.',
    ]);
  });
});

describe('AC4 — PC repetido (dos pasadas)', () => {
  it('se descarta el campo inválido y, en la segunda pasada, la casilla repetida agregada', () => {
    // Seis casillas guardadas: con la repetida son siete, dentro del máximo.
    const app = stored({ controlPoints: ([1, 2, 3, 4, 5, 6] as const).map((n) => point(n)) });
    const points = structuredClone(app.controlPoints);
    points[1] = point(2, { plannedDate: 'mal', notes: 'Bien' });
    points.push(point(2, { notes: 'Repetida' }));
    const { sections, dropped } = guardSections(app, { controlPoints: points });
    expect(sections.controlPoints).toHaveLength(6);
    expect(sections.controlPoints?.[1]).toEqual(point(2, { notes: 'Bien' }));
    expect(dropped.map((d) => d.text)).toEqual([
      'No se importó PC2 · Fecha planificada: no es una fecha válida (AAAA-MM-DD).',
      'No se importó PC2: hay un Punto de Control repetido.',
    ]);
  });
});

describe('AC4 — los datos viejos de la app no congelan la sección (`stored`)', () => {
  it('hitos guardados sin ID o repetidos no impiden agregar uno nuevo', () => {
    const old = [milestone(null, 'Viejo sin ID'), milestone('H-01'), milestone('h-01', 'Viejo repetido')];
    const app = stored({ milestones: old });
    const { sections, dropped } = guardSections(app, { milestones: [...old, milestone('H-02', 'Nuevo')] });
    expect(sections.milestones).toEqual([...old, milestone('H-02', 'Nuevo')]);
    expect(dropped).toEqual([]);
  });

  it('si el problema está en lo guardado y no se puede corregir, se descarta la sección entera', () => {
    const app = stored();
    app.general.approvedBudgetUsd = -1;
    const { sections, dropped } = guardSections(app, { general: { ...app.general, sponsor: 'Ana Pérez' } });
    expect(sections.general).toBeUndefined();
    expect(dropped).toEqual([
      {
        kind: 'dropped',
        text: 'No se importó la sección Datos generales: no puede ser negativo.',
      },
    ]);
  });

  it('solo se valida lo que cambia: una sección RAID guardada inválida que no llega no da avisos', () => {
    const app = stored({
      raid: [
        {
          itemId: 'R-01',
          type: 'Riesgo',
          description: 'Viejo',
          owner: null,
          probability: null,
          impact: null,
          affectedAnchor: null,
          mitigation: null,
          triggerEvent: null,
          contingency: null,
          reviewDate: '2027-02-31',
          status: null,
        },
      ],
    });
    expect(validateSection('raid', app.raid).ok).toBe(false);
    const { sections, dropped } = guardSections(app, { general: { ...app.general, sponsor: 'Ana Pérez' } });
    expect(sections).toEqual({ general: { ...app.general, sponsor: 'Ana Pérez' } });
    expect(dropped).toEqual([]);
  });

  it('una sección válida pasa igual, sin avisos; las que no llegan no se tocan', () => {
    const app = stored();
    const { sections, dropped } = guardSections(app, { general: { ...app.general, sponsor: 'Ana Pérez' } });
    expect(sections).toEqual({ general: { ...app.general, sponsor: 'Ana Pérez' } });
    expect(dropped).toEqual([]);
  });
});
