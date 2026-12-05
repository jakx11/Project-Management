import { health, type HealthInput, type Signal } from './health';

const TODAY = '2027-03-10';

const healthy: HealthInput = {
  phase: 'Ejecución',
  risks: [],
  milestones: [],
  tests: [],
  approvedBudgetUsd: 100_000,
  executedBudgetUsd: 30_000,
  scheduleProgressPct: 30,
};

const signal = (signals: Signal[], name: Signal['name']) => {
  const s = signals.find((x) => x.name === name);
  if (!s) throw new Error(`falta la señal ${name}`);
  return s;
};
const status = (s: Signal) => (s.computed ? s.status : 'no calculada');

describe('health — salud del proyecto (la peor de cuatro señales)', () => {
  it('sin problemas → Saludable, sin causa, con las 4 señales', () => {
    const h = health(healthy, TODAY);
    expect(h.status).toBe('Saludable');
    expect(h).not.toHaveProperty('cause');
    expect(h.signals.map((s) => `${s.name}:${status(s)}`)).toEqual([
      'Riesgos:Saludable',
      'Hitos:Saludable',
      'Calidad:Saludable',
      'Presupuesto:Saludable',
    ]);
  });

  it('CA-09: un riesgo abierto 2×3 con ancla Ciberseguridad → salud Crítico por Riesgos', () => {
    const h = health(
      { ...healthy, risks: [{ probability: 2, impact: 3, affectedAnchor: 'cyber', status: 'Abierto' }] },
      TODAY,
    );
    expect(h.status).toBe('Crítico');
    expect(h.cause).toBe('Riesgos');
  });

  it('CA-11: hito no completado con fecha anterior a hoy y estado «Saludable» → señal de hitos Atención', () => {
    const h = health({ ...healthy, milestones: [{ status: 'Saludable', date: '2027-03-09' }] }, TODAY);
    expect(status(signal(h.signals, 'Hitos'))).toBe('Atención');
    expect(h.status).toBe('Atención');
    expect(h.cause).toBe('Hitos');
  });

  it('CA-11: hito completado con fecha pasada, o con fecha de hoy, no afecta', () => {
    const h = health(
      {
        ...healthy,
        milestones: [
          { status: 'Completado', date: '2027-01-01' },
          { status: 'Saludable', date: TODAY },
          { status: 'Saludable', date: null },
        ],
      },
      TODAY,
    );
    expect(status(signal(h.signals, 'Hitos'))).toBe('Saludable');
  });

  it('CA-11: hito Crítico → Crítico; En riesgo o Atención → Atención', () => {
    const m = (s: 'Crítico' | 'En riesgo' | 'Atención') =>
      status(signal(health({ ...healthy, milestones: [{ status: s, date: null }] }, TODAY).signals, 'Hitos'));
    expect(m('Crítico')).toBe('Crítico');
    expect(m('En riesgo')).toBe('Atención');
    expect(m('Atención')).toBe('Atención');
  });

  it('CA-12: 50 % ejecutado y 30 % de avance → presupuesto Atención (20 puntos); 60 % → Crítico (30 puntos)', () => {
    const at50 = health({ ...healthy, executedBudgetUsd: 50_000 }, TODAY);
    expect(status(signal(at50.signals, 'Presupuesto'))).toBe('Atención');
    expect(signal(at50.signals, 'Presupuesto').reason).toContain('20');
    const at60 = health({ ...healthy, executedBudgetUsd: 60_000 }, TODAY);
    expect(status(signal(at60.signals, 'Presupuesto'))).toBe('Crítico');
    expect(at60.cause).toBe('Presupuesto');
  });

  it('CA-12: los cortes de 12 y 25 puntos son estrictos (> 12, > 25)', () => {
    const at = (executed: number) =>
      status(signal(health({ ...healthy, executedBudgetUsd: executed }, TODAY).signals, 'Presupuesto'));
    expect(at(42_000)).toBe('Saludable'); // 12 puntos
    expect(at(43_000)).toBe('Atención'); // 13
    expect(at(55_000)).toBe('Atención'); // 25
    expect(at(56_000)).toBe('Crítico'); // 26
  });

  it('CA-13: una prueba «No pasa» de severidad Alta → Crítico con causa «Calidad»', () => {
    const h = health({ ...healthy, tests: [{ result: 'No pasa', severity: 'Alta' }] }, TODAY);
    expect(h.status).toBe('Crítico');
    expect(h.cause).toBe('Calidad');
  });

  it('CA-13: «No pasa» Crítica → Crítico; Media, Baja o N-A → Atención; «Pasa» no afecta', () => {
    const q = (tests: HealthInput['tests']) =>
      status(signal(health({ ...healthy, tests }, TODAY).signals, 'Calidad'));
    expect(q([{ result: 'No pasa', severity: 'Crítica' }])).toBe('Crítico');
    expect(q([{ result: 'No pasa', severity: 'Media' }])).toBe('Atención');
    expect(q([{ result: 'No pasa', severity: 'Baja' }])).toBe('Atención');
    expect(q([{ result: 'No pasa', severity: 'N-A' }])).toBe('Atención');
    expect(q([{ result: 'Pasa', severity: 'Crítica' }])).toBe('Saludable');
  });

  it('CA-23: sin presupuesto ejecutado → señal «no calculada: falta presupuesto ejecutado» y salud con las otras tres', () => {
    const h = health(
      { ...healthy, executedBudgetUsd: null, milestones: [{ status: 'En riesgo', date: null }] },
      TODAY,
    );
    const budget = signal(h.signals, 'Presupuesto');
    expect(budget).toEqual({
      name: 'Presupuesto',
      computed: false,
      missing: ['presupuesto ejecutado'],
      reason: 'no calculada: falta presupuesto ejecutado',
    });
    expect(h.status).toBe('Atención');
    expect(h.cause).toBe('Hitos');
  });

  it('CA-23: faltan varios valores → los nombra todos', () => {
    const h = health({ ...healthy, approvedBudgetUsd: null, scheduleProgressPct: null }, TODAY);
    expect(signal(h.signals, 'Presupuesto').reason).toBe(
      'no calculada: falta presupuesto aprobado y % de avance del cronograma',
    );
    expect(h.status).toBe('Saludable');
  });

  it('regla: riesgo Medio sin cerrar → Atención; un riesgo Cerrado no cuenta; Materializado sí', () => {
    const r = (risks: HealthInput['risks']) => health({ ...healthy, risks }, TODAY);
    expect(r([{ probability: 2, impact: 4, affectedAnchor: null, status: 'En mitigación' }]).status).toBe(
      'Atención',
    );
    expect(r([{ probability: 5, impact: 5, affectedAnchor: 'ot', status: 'Cerrado' }]).status).toBe(
      'Saludable',
    );
    expect(r([{ probability: 5, impact: 5, affectedAnchor: null, status: 'Materializado' }]).status).toBe(
      'Crítico',
    );
    expect(r([{ probability: null, impact: null, affectedAnchor: null, status: 'Abierto' }]).status).toBe(
      'Saludable',
    );
  });

  it('regla: prueba «Pendiente» en Despliegue, Cierre o Realización de Beneficios → Atención; en Ejecución no', () => {
    const pending = [{ result: 'Pendiente', severity: null }] as const;
    for (const phase of ['Despliegue', 'Cierre', 'Realización de Beneficios'] as const) {
      expect(health({ ...healthy, phase, tests: pending }, TODAY).status).toBe('Atención');
    }
    expect(health({ ...healthy, phase: 'Ejecución', tests: pending }, TODAY).status).toBe('Saludable');
  });

  it('regla: con varias señales en el peor estado, la causa es la primera (Riesgos, Hitos, Calidad, Presupuesto)', () => {
    const h = health(
      {
        ...healthy,
        tests: [{ result: 'No pasa', severity: 'Crítica' }],
        executedBudgetUsd: 90_000,
        milestones: [{ status: 'En riesgo', date: null }],
      },
      TODAY,
    );
    expect(h.status).toBe('Crítico');
    expect(h.cause).toBe('Calidad');
  });
});
