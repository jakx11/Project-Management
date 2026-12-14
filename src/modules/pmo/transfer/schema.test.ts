import { newTransfer } from './template';
import { transferSchema, MAX_ITEMS } from './schema';
import { addPoint } from './edit';
import type { TransferData } from './types';

// Esquema de forma del documento (plan pmo-transferencia-cierre T416/T417/T420). Solo la forma: los topes de texto y
// las reglas de valor las dice `transferIssues`, con su mensaje en español.

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- documento roto a propósito: la prueba muta campos a tipos que el modelo prohíbe
type Loose = any;

const parse = (value: unknown) => transferSchema.safeParse(value);
const clone = (): TransferData => structuredClone(newTransfer());
// Mutación de un clon como dato suelto: la prueba rompe a propósito la forma.
const broken = (mutate: (t: Loose) => void): unknown => {
  const t = clone() as unknown as Loose;
  mutate(t);
  return t;
};

describe('transferSchema — forma del documento', () => {
  it('acepta la plantilla y un documento con altas', () => {
    expect(parse(clone()).success).toBe(true);
    expect(parse(addPoint(clone(), 'G-01').t).success).toBe(true);
  });

  it.each([
    ['campo faltante', (t: Loose) => delete t.indicators],
    ['tipo equivocado', (t: Loose) => (t.points[0].critical = 'sí')],
    ['enumeración fuera de la lista', (t: Loose) => (t.points[0].status = 'listo')],
    ['campo desconocido', (t: Loose) => (t.extra = 1)],
    ['campo desconocido anidado', (t: Loose) => (t.delivery.otro = 1)],
    ['versión de esquema distinta', (t: Loose) => (t.schemaVersion = 2)],
    ['5 firmas', (t: Loose) => t.signatures.pop()],
    ['7 firmas', (t: Loose) => t.signatures.push({ ...t.signatures[0] })],
    ['número no finito', (t: Loose) => (t.indicators.actualCost = Infinity)],
  ])('rechaza: %s', (_name, mutate) => {
    expect(parse(broken(mutate)).success).toBe(false);
  });

  it('rechaza una fecha con formato distinto de AAAA-MM-DD (la que no existe la dice transferIssues)', () => {
    expect(parse(broken((t) => (t.points[0].date = '01/02/2027'))).success).toBe(false);
    expect(parse(broken((t) => (t.points[0].date = '2027-02-30'))).success).toBe(true);
  });

  it('no limita el largo de los textos: lo dice transferIssues con su mensaje (CT-29)', () => {
    expect(parse(broken((t) => (t.points[0].text = 'x'.repeat(2001)))).success).toBe(true);
  });
});

describe('transferSchema — IDs acotados y contadores', () => {
  it.each([
    ['punto', (t: Loose) => (t.points[0].pointId = 'X-01')],
    ['punto con texto libre', (t: Loose) => (t.points[0].pointId = 'T-01; DROP')],
    ['punto de más de 6 cifras', (t: Loose) => (t.points[0].pointId = 'T-1234567')],
    ['grupo', (t: Loose) => (t.groups[0].groupId = 'grupo uno')],
    ['fase', (t: Loose) => (t.phases[0].phaseId = '')],
    ['contrato', (t: Loose) => (t.contracts[0].contractId = 'C-1')],
    ['pendiente', (t: Loose) => t.punchList.push({ ...pendiente(), itemId: 'P-x' })],
  ])('rechaza un ID de %s que no es del formato', (_name, mutate) => {
    expect(parse(broken(mutate)).success).toBe(false);
  });

  it.each(['point', 'group', 'phase', 'contract'] as const)(
    'rechaza un contador de %s menor o igual al mayor ID existente',
    (kind) => {
      const t = clone();
      const next = t.counters[kind];
      expect(parse({ ...t, counters: { ...t.counters, [kind]: next - 1 } }).success).toBe(false);
      expect(parse({ ...t, counters: { ...t.counters, [kind]: next } }).success).toBe(true);
    },
  );

  it('rechaza el contador de pendientes menor que el mayor ID de pendiente', () => {
    const t = clone();
    const withItem = {
      ...t,
      punchList: [{ ...pendiente(), itemId: 'P-07' }],
      counters: { ...t.counters, punch: 8 },
    };
    expect(parse(withItem).success).toBe(true);
    expect(parse({ ...withItem, counters: { ...withItem.counters, punch: 7 } }).success).toBe(false);
  });

  it('rechaza contadores no enteros, cero, negativos o absurdos', () => {
    const t = clone();
    for (const bad of [0, -1, 1.5, 1e9, Number.NaN])
      expect(parse({ ...t, counters: { ...t.counters, point: bad } }).success).toBe(false);
  });

  it('rechaza contadores con campos de más o de menos', () => {
    expect(parse(broken((t) => delete t.counters.punch)).success).toBe(false);
    expect(parse(broken((t) => (t.counters.otro = 1))).success).toBe(false);
  });

  it(`acota el número de elementos de cada lista (${String(MAX_ITEMS)})`, () => {
    const t = clone();
    const point = t.points[0];
    if (point === undefined) throw new Error('la plantilla trae puntos');
    const many = Array.from({ length: MAX_ITEMS + 1 }, (_, i) => ({
      ...point,
      pointId: `T-${String(i + 1).padStart(2, '0')}`,
    }));
    expect(parse({ ...t, points: many, counters: { ...t.counters, point: MAX_ITEMS + 2 } }).success).toBe(
      false,
    );
  });

  it('las fronteras son 1000 elementos por lista y 1 000 000 por contador', () => {
    expect(MAX_ITEMS).toBe(1000);
    const t = clone();
    const point = t.points[0];
    if (point === undefined) throw new Error('la plantilla trae puntos');
    const exactly = Array.from({ length: 1000 }, (_, i) => ({
      ...point,
      pointId: `T-${String(i + 1).padStart(4, '0')}`,
    }));
    expect(parse({ ...t, points: exactly, counters: { ...t.counters, point: 1001 } }).success).toBe(true);
    expect(parse({ ...t, counters: { ...t.counters, punch: 1_000_000 } }).success).toBe(true);
    expect(parse({ ...t, counters: { ...t.counters, punch: 1_000_001 } }).success).toBe(false);
  });
});

function pendiente() {
  return {
    itemId: 'P-01',
    description: 'Falta algo',
    severity: 'Alta',
    phaseId: null,
    owner: null,
    commitDate: null,
    impact: null,
    status: 'Abierto',
    closeDate: null,
    notes: null,
  };
}
