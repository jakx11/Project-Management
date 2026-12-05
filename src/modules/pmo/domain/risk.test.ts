import { riskLevel } from './risk';

describe('riskLevel — nivel y escalamiento del RAID', () => {
  it('CA-09: probabilidad 2 × impacto 3 = 6 con ancla Ciberseguridad → Alto', () => {
    expect(riskLevel({ probability: 2, impact: 3, affectedAnchor: 'cyber' }, 'Estándar')).toMatchObject({
      score: 6,
      level: 'Alto',
    });
  });

  it('CA-09: cortes del puntaje 7 y 15 (Bajo < 7 ≤ Medio < 15 ≤ Alto)', () => {
    const level = (p: 1 | 2 | 3 | 4 | 5, i: 1 | 2 | 3 | 4 | 5) =>
      riskLevel({ probability: p, impact: i, affectedAnchor: null }, 'Simple').level;
    expect(level(2, 3)).toBe('Bajo'); // 6
    expect(level(1, 5)).toBe('Bajo'); // 5
    expect(level(1, 1)).toBe('Bajo'); // 1
    expect(level(2, 4)).toBe('Medio'); // 8
    expect(level(3, 4)).toBe('Medio'); // 12
    expect(level(3, 5)).toBe('Alto'); // 15
    expect(level(5, 5)).toBe('Alto'); // 25
  });

  it('CA-09: sin probabilidad o impacto y sin ancla → sin puntaje ni nivel; con ancla → Alto sin puntaje', () => {
    expect(riskLevel({ probability: null, impact: 3, affectedAnchor: null }, 'Estándar')).toEqual({
      score: null,
      level: null,
      escalation: [],
    });
    expect(riskLevel({ probability: null, impact: null, affectedAnchor: 'ot' }, 'Estándar')).toMatchObject({
      score: null,
      level: 'Alto',
    });
  });

  it('CA-10: riesgo Alto en Estándar escala al Patrocinador y no al Comité; en Estratégico a ambos', () => {
    const standard = riskLevel(
      { probability: 5, impact: 4, affectedAnchor: null },
      'Estándar',
    ).escalation.join(' · ');
    expect(standard).toContain('Patrocinador');
    expect(standard).not.toContain('Comité Directivo');
    const strategic = riskLevel(
      { probability: 5, impact: 4, affectedAnchor: null },
      'Estratégico',
    ).escalation.join(' · ');
    expect(strategic).toContain('Patrocinador');
    expect(strategic).toContain('Comité Directivo');
  });

  it('CA-10: Bajo lo gestiona el Gerente de proyecto; Medio se informa al Patrocinador cada dos semanas', () => {
    expect(riskLevel({ probability: 1, impact: 2, affectedAnchor: null }, 'Estratégico').escalation).toEqual([
      'Lo gestiona el Gerente de proyecto',
    ]);
    expect(riskLevel({ probability: 2, impact: 4, affectedAnchor: null }, 'Estratégico').escalation).toEqual([
      'Se informa al Patrocinador; revisión cada dos semanas',
    ]);
    expect(riskLevel({ probability: 5, impact: 5, affectedAnchor: null }, 'Simple').escalation).toEqual([
      'Patrocinador de inmediato',
    ]);
    expect(riskLevel({ probability: 5, impact: 5, affectedAnchor: null }, 'Estratégico').escalation).toEqual([
      'Patrocinador de inmediato',
      'Comité Directivo',
    ]);
  });
});
