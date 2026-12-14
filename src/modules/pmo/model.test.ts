import { BOOK_SECTIONS, SECTIONS } from './model';

// T403 — CT-18, CT-19: `transfer` es la novena sección; el libro de portafolio sigue con las siete de siempre.
describe('secciones del modelo', () => {
  it('SECTIONS tiene nueve, con `schedule` y `transfer` al final', () => {
    expect(SECTIONS).toHaveLength(9);
    expect(SECTIONS.slice(-2)).toEqual(['schedule', 'transfer']);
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
