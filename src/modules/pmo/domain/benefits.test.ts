import { benefitProgress, BENEFIT_TYPES, isMonetaryBenefit } from './benefits';

describe('benefitProgress — % de avance hacia la meta', () => {
  it('CA-15: línea base 10, meta 20 y real 25 → 100 %; real 5 → 0 %; meta vacía → vacío', () => {
    expect(benefitProgress(10, 20, 25)).toBe(100);
    expect(benefitProgress(10, 20, 5)).toBe(0);
    expect(benefitProgress(10, null, 15)).toBeNull();
  });

  it('CA-15: valor intermedio y meta por debajo de la línea base (reducción)', () => {
    expect(benefitProgress(10, 20, 15)).toBe(50);
    expect(benefitProgress(100, 60, 90)).toBe(25);
    expect(benefitProgress(100, 60, 50)).toBe(100);
  });

  it('CA-15: falta la línea base o el valor real → vacío', () => {
    expect(benefitProgress(null, 20, 15)).toBeNull();
    expect(benefitProgress(10, 20, null)).toBeNull();
  });

  it('regla: meta = línea base → vacío (no hay avance que medir)', () => {
    expect(benefitProgress(10, 10, 12)).toBeNull();
  });
});

describe('isMonetaryBenefit — beneficio en dinero', () => {
  it('regla: solo Ahorro de costos, Incremento de margen y Prevención de pérdidas son en dinero', () => {
    const monetary = BENEFIT_TYPES.filter(isMonetaryBenefit);
    expect(monetary).toEqual(['Incremento de margen', 'Ahorro de costos', 'Prevención de pérdidas']);
  });
});
