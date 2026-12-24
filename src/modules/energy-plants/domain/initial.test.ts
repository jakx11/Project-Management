// En pruebas, los índices del documento inicial existen siempre.
/* eslint-disable @typescript-eslint/no-non-null-assertion */
import { CATALOG } from './catalog';
import { initialDocument } from './initial';
import { plantSchema } from './schema';

describe('documento inicial de una planta (CA-01)', () => {
  const doc = initialDocument();

  it('cumple su propio esquema', () => {
    expect(plantSchema.safeParse(doc).success).toBe(true);
  });

  it('trae 141 puntos en ☐ con su rol sugerido y sin respuestas', () => {
    const items = Object.values(doc.checklist);
    expect(items).toHaveLength(141);
    expect(items.every((i) => i.mark === '☐' && i.name === null && i.due === null)).toBe(true);
    expect(doc.checklist['1.1']?.role).toBe(CATALOG.steps[0]?.items[0]?.rol);
    expect(doc.answers).toEqual({});
  });

  it('trae 87 requerimientos «Por confirmar» con trazabilidad en ☐', () => {
    expect(doc.requirements).toHaveLength(87);
    expect(doc.requirements[0]).toMatchObject({
      id: 'OP-01',
      status: 'Por confirmar',
      auto: false,
      trace: ['☐', '☐', '☐', '☐', '☐'],
    });
    expect(doc.requirements.every((r) => r.status === 'Por confirmar')).toBe(true);
  });

  it('trae los equipos sugeridos, los 7 roles de firma, las áreas y el resto vacío', () => {
    expect(doc.equipment).toHaveLength(10);
    expect(doc.equipment[0]).toMatchObject({ id: 'EQ-01', type: 'Firewall', quantity: null });
    expect(doc.equipment[6]).toMatchObject({ id: 'EQ-07', quantity: 1 });
    expect(doc.approvals).toHaveLength(7);
    expect(doc.approvals.every((a) => a.signed === '☐' && a.name === null)).toBe(true);
    expect([doc.people, doc.tickets, doc.assumptions, doc.changes]).toEqual([[], [], [], []]);
    expect(doc.areas).toEqual(CATALOG.areas);
    expect(Object.keys(doc.dates)).toHaveLength(8);
  });

  it('cada llamada da un documento nuevo', () => {
    const other = initialDocument();
    other.requirements[0]!.status = 'Sí';
    expect(initialDocument().requirements[0]?.status).toBe('Por confirmar');
  });
});
