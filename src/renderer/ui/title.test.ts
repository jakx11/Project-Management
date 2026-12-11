import { describe, expect, it } from 'vitest';
import { splitTitle } from './title';

describe('splitTitle', () => {
  it('deja la primera palabra en el color de texto y el resto en naranja', () => {
    expect(splitTitle('Modernización SCADA Planta Umaña')).toEqual({
      lead: 'Modernización ',
      accent: 'SCADA Planta Umaña',
    });
  });
  it('con una sola palabra, todo va en naranja; ignora espacios sobrantes', () => {
    expect(splitTitle('  Telemetría ')).toEqual({ accent: 'Telemetría' });
  });
});
