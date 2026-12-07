import { benefitKey, itemKey, nextItemId, rowKey } from './keys';

// T206 — identidad de elementos (página importacion-excel.md §2; plan §4.3). AC5, EDGE-2.

describe('AC5 — identidad de hito, RAID y prueba por ID normalizado', () => {
  it('el ID se recorta y no distingue mayúsculas', () => {
    expect(itemKey(' H-01 ')).toBe(itemKey('h-01'));
    expect(itemKey('H-01')).not.toBe(itemKey('H-02'));
  });

  it('sin ID (null o en blanco) no hay identidad', () => {
    expect(itemKey(null)).toBeNull();
    expect(itemKey('   ')).toBeNull();
  });

  it('rowKey lee el campo de ID de cada sección', () => {
    expect(rowKey('milestones', { milestoneId: 'H-01' })).toBe(itemKey('H-01'));
    expect(rowKey('raid', { itemId: ' r-02' })).toBe(itemKey('R-02'));
    expect(rowKey('tests', { testId: null })).toBeNull();
  });
});

describe('AC5 — identidad de beneficio por nombre normalizado (precisión c)', () => {
  it('sin tildes, sin mayúsculas, sin signos y con espacios colapsados', () => {
    expect(benefitKey('Ahorro de energía')).toBe(benefitKey('ahorro  de energia.'));
    expect(benefitKey('¡Menos paros!')).toBe(benefitKey('menos paros'));
  });

  it('nombres distintos dan claves distintas; sin nombre no hay clave', () => {
    expect(benefitKey('Ahorro de energía')).not.toBe(benefitKey('Ahorro de agua'));
    expect(benefitKey('  ')).toBeNull();
    expect(benefitKey('...')).toBeNull();
  });
});

describe('EDGE-4 — siguiente ID libre al crear (regla `nextId` de la app)', () => {
  it('prefijos H, R y PR, dos cifras, máximo más uno', () => {
    expect(nextItemId('milestones', ['H-01', 'H-04'])).toBe('H-05');
    expect(nextItemId('raid', [])).toBe('R-01');
    expect(nextItemId('tests', ['PR-09'])).toBe('PR-10');
  });

  it('no choca con un ID ya tomado aunque difiera en mayúsculas', () => {
    expect(nextItemId('milestones', ['h-02', null])).toBe('H-03');
  });
});
