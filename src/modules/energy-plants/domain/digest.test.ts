import { plantDigest } from './digest';
import { initialDocument } from './initial';
import { gateItemIds } from './rules';
import type { DateKey, PlantData } from './types';

// Una fecha clave que compromete dos pasos («8, 12», «11, 12») solo está lista con las dos compuertas.

const close = (doc: PlantData, n: number): void => {
  for (const id of gateItemIds(n)) {
    const item = doc.checklist[id];
    if (item !== undefined) item.mark = '☑';
  }
};

const ready = (doc: PlantData, key: DateKey) =>
  plantDigest(doc).keyDates.find((k) => k.key === key)?.stepsReady;

describe('pasos listos de una fecha clave', () => {
  it.each([
    ['mudanza', 8, 12],
    ['cod', 11, 12],
  ] as const)('%s: con solo la compuerta del paso posterior no está lista', (key, first, last) => {
    const doc = initialDocument();
    close(doc, last);
    expect(ready(doc, key)).toBe(false);
    close(doc, first);
    expect(ready(doc, key)).toBe(true);
  });
});
