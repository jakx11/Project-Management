import {
  TECH_FACTORS,
  TECH_FACTOR_INFO,
  checklistFromText,
  checklistToText,
  countMarked,
  effectiveTechScore,
  techScoreFor,
  type TechChecklist,
} from './tech-checklist';

const marked = (n: number): TechChecklist => [0, 1, 2, 3, 4, 5].map((i) => i < n) as unknown as TechChecklist;

describe('lista de verificación de Complejidad tecnológica', () => {
  it('son seis factores, cada uno con nombre y descripción literal', () => {
    expect(TECH_FACTORS).toHaveLength(6);
    expect(TECH_FACTOR_INFO.integrations.name).toBe('Integraciones');
    expect(TECH_FACTOR_INFO.integrations.description).toBe(
      'Se integra con tres o más sistemas existentes (por ejemplo SAP, SCADA, Active Directory o sistemas comerciales).',
    );
    expect(TECH_FACTOR_INFO.newTechnology.description).toBe(
      'Usa una tecnología o plataforma nueva para CMI, o sin experiencia previa en el equipo.',
    );
    expect(TECH_FACTOR_INFO.otEnvironment.description).toBe(
      'Toca equipos físicos o la red de control de una planta (OT).',
    );
    expect(TECH_FACTOR_INFO.migration.name).toBe('Migración o corte');
    expect(TECH_FACTOR_INFO.architecture.name).toBe('Arquitectura o proveedor');
    expect(TECH_FACTOR_INFO.demand.name).toBe('Exigencia técnica');
    expect(TECH_FACTOR_INFO.demand.description).toBe(
      'Tiene requisitos estrictos de disponibilidad, seguridad o tiempo real.',
    );
  });

  it.each([
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 4],
    [4, 5],
    [5, 5],
    [6, 5],
  ])('con %i factores marcados el puntaje es %i', (n, score) => {
    expect(techScoreFor(n)).toBe(score);
  });

  it('cuenta las casillas marcadas', () => {
    expect(countMarked(marked(0))).toBe(0);
    expect(countMarked([true, false, true, false, false, true])).toBe(3);
  });

  describe('puntaje efectivo', () => {
    it('automático: sale de la lista; sin lista es null (sin evaluar)', () => {
      expect(effectiveTechScore({ techChecklist: null, techForced: false, techComplexity: 4 })).toBeNull();
      expect(effectiveTechScore({ techChecklist: marked(0), techForced: false, techComplexity: 4 })).toBe(1);
      expect(effectiveTechScore({ techChecklist: marked(3), techForced: false, techComplexity: null })).toBe(
        4,
      );
    });
    it('forzado: manda el valor guardado, con o sin lista', () => {
      expect(effectiveTechScore({ techChecklist: marked(3), techForced: true, techComplexity: 2 })).toBe(2);
      expect(effectiveTechScore({ techChecklist: null, techForced: true, techComplexity: 5 })).toBe(5);
      expect(effectiveTechScore({ techChecklist: null, techForced: true, techComplexity: null })).toBeNull();
    });
  });

  it('el texto 0/1 de seis caracteres va y vuelve', () => {
    expect(checklistToText([false, true, false, true, true, false])).toBe('010110');
    expect(checklistFromText('010110')).toEqual([false, true, false, true, true, false]);
    expect(checklistFromText(null)).toBeNull();
    expect(checklistFromText('')).toBeNull();
    expect(checklistFromText('0101')).toBeNull();
    expect(checklistFromText('01011x')).toBeNull();
  });
});
