import { BOOK_SECTIONS, SECTIONS } from './model';

// T403 — CT-18, CT-19: `transfer` es la novena sección; el libro de portafolio sigue con las siete de siempre.
describe('secciones del modelo', () => {
  it('SECTIONS tiene diez, con `schedule`, `transfer` y `plant` al final', () => {
    expect(SECTIONS).toHaveLength(10);
    expect(SECTIONS.slice(-3)).toEqual(['schedule', 'transfer', 'plant']);
  });

  it('BOOK_SECTIONS son las siete de siempre, en su orden, sin cronograma ni transferencia', () => {
    expect(BOOK_SECTIONS).toEqual([
      'general',
      'classification',
      'controlPoints',
      'milestones',
      'raid',
      'tests',
      'benefits',
    ]);
  });
});
