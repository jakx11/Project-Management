import { describe, expect, it } from 'vitest';
import { PLANT_DELIVERY_LIST as LIST } from './delivery-list';

// T701 · la lista oficial de plantas (LE-01, LE-02, LE-03).

const id = (n: number): string => `T-${String(n).padStart(2, '0')}`;
const range = (from: number, to: number): string[] =>
  Array.from({ length: to - from + 1 }, (_, i) => id(from + i));
const point = (pointId: string) => {
  const found = LIST.points.find((p) => p.pointId === pointId);
  if (found === undefined) throw new Error(pointId);
  return found;
};

const GROUPS: [string, string, number, number, string[]][] = [
  ['G-01', 'Documentación técnica', 1, 9, range(1, 7)],
  ['G-02', 'Ciberseguridad y accesos', 10, 12, range(10, 12)],
  ['G-03', 'Garantías y soporte', 13, 15, range(13, 14)],
  ['G-04', 'Enlaces y monitoreo', 16, 20, range(16, 19)],
  ['G-05', 'Infraestructura compartida', 21, 22, ['T-21']],
  ['G-06', 'Oficinas y equipos temporales', 23, 25, []],
  ['G-07', 'Cierre administrativo y financiero', 26, 33, range(26, 31)],
];

describe('T701: lista de entrega de Plantas Nuevas', () => {
  it('LE-01: 33 puntos T-01 a T-33 en los 7 grupos de la spec, con 23 críticos', () => {
    expect(LIST.points.map((p) => p.pointId)).toEqual(range(1, 33));
    expect(LIST.groups).toEqual(GROUPS.map(([groupId, name]) => ({ groupId, name })));
    for (const [groupId, , from, to, critical] of GROUPS) {
      const own = LIST.points.filter((p) => p.groupId === groupId);
      expect(own.map((p) => p.pointId)).toEqual(range(from, to));
      expect(own.filter((p) => p.critical).map((p) => p.pointId)).toEqual(critical);
    }
    expect(LIST.points.filter((p) => p.critical)).toHaveLength(23);
  });

  it('LE-02: cada punto trae texto, responsable y carpeta del libro, con tildes y «/»', () => {
    for (const p of LIST.points) {
      expect(p.text.length).toBeGreaterThan(20);
      expect(p.owner).toBeTruthy();
      expect(p.suggestedFolder).toMatch(/^\d\d [^/\\]+(\/\d\d\.\d [^/\\]+)?$/);
    }
    expect(point('T-01').text).toBe(
      'Planos as-built de red y arquitectura TI/OT, validados con Operaciones.',
    );
    expect(point('T-01').owner).toBe('Líder de Integración OT/IT');
    expect(point('T-01').suggestedFolder).toBe(
      '01 Documentación Técnica/01.1 Planos As-Built y Arquitectura',
    );
    expect(point('T-33').suggestedFolder).toBe(
      '09 Cierre Administrativo y Financiero/09.5 Archivo y Disposición Final',
    );
  });

  it('LE-02: los puntos condicionales dicen su condición en el texto', () => {
    const conditions: Record<string, string> = {
      'T-07': 'Solo si el proyecto lo requiere.',
      'T-19': 'Solo si hay enlace redundante o alta disponibilidad.',
      'T-21': 'Solo si la infraestructura se comparte con otra operación.',
      'T-22': 'Solo si la infraestructura se comparte.',
      'T-23': 'Solo si hubo oficinas temporales.',
      'T-24': 'Solo si hubo enlaces temporales.',
      'T-25': 'Solo si hubo equipos temporales.',
      'T-31': 'Solo si la planta tiene sociedad propia.',
    };
    for (const [pointId, condition] of Object.entries(conditions))
      expect(point(pointId).text.endsWith(` ${condition}`), pointId).toBe(true);
    expect(LIST.points.filter((p) => p.text.includes('Solo si'))).toHaveLength(8);
  });

  it('LE-03: el acta de Aceptación Final es T-27 (T-26 es la de Transferencia)', () => {
    expect(LIST.points.filter((p) => p.isFinalActPoint).map((p) => p.pointId)).toEqual(['T-27']);
    expect(point('T-27').text).toContain('Acta de Aceptación Final');
    expect(point('T-26').text).toContain('Acta de Transferencia a Operaciones');
  });
});
