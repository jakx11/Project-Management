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
  ['G-07', 'Cierre administrativo y financiero', 26, 33, range(28, 31)],
];

/** La hoja «Solicitud» del libro oficial: [número, grupo, texto, responsable, carpeta, crítico]. */
const SHEET: readonly (readonly [number, string, string, string, string, boolean])[] = [
  [
    1,
    'Documentación técnica',
    'Planos as-built de red y arquitectura TI/OT, validados con Operaciones.',
    'Líder de Integración OT/IT',
    '01 Documentación Técnica/01.1 Planos As-Built y Arquitectura',
    true,
  ],
  [
    2,
    'Documentación técnica',
    'Diagramas de zonas y conductos de seguridad actualizados.',
    'Arquitecto de Ciberseguridad',
    '01 Documentación Técnica/01.1 Planos As-Built y Arquitectura',
    true,
  ],
  [
    3,
    'Documentación técnica',
    'Diagramas de red de la planta (físico y lógico), actualizados y validados con Operaciones.',
    'Arquitecto de Infraestructura',
    '01 Documentación Técnica/01.2 Diagramas de Red',
    true,
  ],
  [
    4,
    'Documentación técnica',
    'Matriz de direccionamiento IP y VLANs.',
    'Arquitecto de Infraestructura',
    '01 Documentación Técnica/01.3 Direccionamiento IP y VLANs',
    true,
  ],
  [
    5,
    'Documentación técnica',
    'Switches, firewalls y access points entregados, con su configuración final, conforme al Documento de Levantamiento de Equipos.',
    'Arquitecto de Infraestructura',
    '01 Documentación Técnica/01.4 Equipos y Configuración Final',
    true,
  ],
  [
    6,
    'Documentación técnica',
    'Tickets de solicitudes técnicas cerrados y reglas de firewall documentadas (razón, IP origen, IP destino, red y puertos).',
    'Arquitecto de Infraestructura',
    '01 Documentación Técnica/01.5 Tickets Técnicos y Reglas de Firewall',
    true,
  ],
  [
    7,
    'Documentación técnica',
    'PMU y RTU: configuración, enlace dedicado y acuerdos con el ente regulatorio documentados (si aplica). Solo si el proyecto lo requiere.',
    'Líder de Integración OT/IT',
    '01 Documentación Técnica/01.6 PMU y RTU',
    true,
  ],
  [
    8,
    'Documentación técnica',
    'Inventario de activos de TI/OT actualizado en el CMMS/CMDB corporativo.',
    'Arquitecto de Infraestructura',
    '01 Documentación Técnica/01.7 Inventario de Activos',
    false,
  ],
  [
    9,
    'Documentación técnica',
    'Registro de riesgos final y registro de cambios del proyecto.',
    'Gerente de Proyecto de Tecnología',
    '01 Documentación Técnica/01.8 Riesgos y Cambios',
    false,
  ],
  [
    10,
    'Ciberseguridad y accesos',
    'Respaldos de configuración de todos los equipos críticos.',
    'Arquitecto de Infraestructura',
    '02 Ciberseguridad y Accesos/02.1 Respaldos de Configuración',
    true,
  ],
  [
    11,
    'Ciberseguridad y accesos',
    'Listado de usuarios y roles de acceso, con sus vigencias.',
    'Arquitecto de Ciberseguridad',
    '02 Ciberseguridad y Accesos/02.2 Usuarios y Roles de Acceso',
    true,
  ],
  [
    12,
    'Ciberseguridad y accesos',
    'Dictamen de Ciberseguridad de la planta emitido y entregado a Operaciones.',
    'Arquitecto de Ciberseguridad',
    '02 Ciberseguridad y Accesos/02.3 Dictamen de Ciberseguridad',
    true,
  ],
  [
    13,
    'Garantías y soporte',
    'Garantías técnicas de equipos y contratos de soporte formalizados y registrados en la hoja Contratos y servicios.',
    'Abastecimiento Estratégico',
    '03 Garantías y Soporte/03.1 Garantías y Contratos de Soporte',
    true,
  ],
  [
    14,
    'Garantías y soporte',
    'SLA y contactos de escalamiento de proveedores (24/7) entregados a Operaciones.',
    'Abastecimiento Estratégico',
    '03 Garantías y Soporte/03.2 SLA y Contactos de Escalamiento',
    true,
  ],
  [
    15,
    'Garantías y soporte',
    'Licencias de software con su vigencia y renovación.',
    'Abastecimiento Estratégico',
    '03 Garantías y Soporte/03.3 Licencias de Software',
    false,
  ],
  [
    16,
    'Enlaces y monitoreo',
    'Todos los enlaces de internet (principal, redundante y temporales) dados de alta en la plataforma de monitoreo desde su entrega.',
    'Líder de Telecomunicaciones',
    '04 Enlaces y Monitoreo/04.2 Alta en Plataforma de Monitoreo',
    true,
  ],
  [
    17,
    'Enlaces y monitoreo',
    'Inventario de enlaces con proveedor, ancho de banda, SLA y contacto entregado a Operaciones.',
    'Líder de Telecomunicaciones',
    '04 Enlaces y Monitoreo/04.1 Inventario de Enlaces',
    true,
  ],
  [
    18,
    'Enlaces y monitoreo',
    'Alertas de enlace caído probadas, con destinatarios definidos en Operaciones.',
    'Líder de Telecomunicaciones',
    '04 Enlaces y Monitoreo/04.3 Pruebas de Alertas',
    true,
  ],
  [
    19,
    'Enlaces y monitoreo',
    'Redundancia demostrada con acta de prueba (si hay enlace redundante o alta disponibilidad). Solo si hay enlace redundante o alta disponibilidad.',
    'Ingeniero de Puesta en Marcha',
    '04 Enlaces y Monitoreo/04.4 Pruebas de Redundancia',
    true,
  ],
  [
    20,
    'Enlaces y monitoreo',
    'IPs públicas, telefonía y radio registradas con proveedor y SLA.',
    'Líder de Telecomunicaciones',
    '04 Enlaces y Monitoreo/04.5 IPs Públicas Telefonía y Radio',
    false,
  ],
  [
    21,
    'Infraestructura compartida',
    'Acuerdo con la otra operación del sitio sobre los equipos y enlaces compartidos: puertos de firewall y switch, ancho de banda y horarios (si aplica). Solo si la infraestructura se comparte con otra operación.',
    'Arquitecto de Infraestructura',
    '05 Infraestructura Compartida/05.1 Acuerdo con la Otra Operación',
    true,
  ],
  [
    22,
    'Infraestructura compartida',
    'Responsable de cada equipo o enlace compartido definido, con contacto y regla de escalamiento (si aplica). Solo si la infraestructura se comparte.',
    'Gerente de Proyecto de Tecnología',
    '05 Infraestructura Compartida/05.2 Responsables de lo Compartido',
    false,
  ],
  [
    23,
    'Oficinas y equipos temporales',
    'Oficinas temporales dadas de baja: equipos (switch, access point y OWL), accesos y mobiliario de TI retirados (si aplica). Solo si hubo oficinas temporales.',
    'Gerente de Proyecto de Tecnología',
    '06 Oficinas y Equipos Temporales/06.1 Baja de Oficinas Temporales',
    false,
  ],
  [
    24,
    'Oficinas y equipos temporales',
    'Enlaces temporales (incluidos los satelitales) dados de baja o transferidos, y retirados de la plataforma de monitoreo (si aplica). Solo si hubo enlaces temporales.',
    'Líder de Telecomunicaciones',
    '06 Oficinas y Equipos Temporales/06.2 Baja de Enlaces Temporales',
    false,
  ],
  [
    25,
    'Oficinas y equipos temporales',
    'Equipos temporales reubicados o devueltos, con el inventario actualizado. Solo si hubo equipos temporales.',
    'Arquitecto de Infraestructura',
    '06 Oficinas y Equipos Temporales/06.3 Equipos Reubicados o Devueltos',
    false,
  ],
  [
    26,
    'Cierre administrativo y financiero',
    'Acta de Transferencia a Operaciones firmada (una por sección si la entrega es parcial).',
    'Gerente de Planta (Operaciones)',
    '08 Actas y Firmas/08.1 Acta de Transferencia',
    false,
  ],
  [
    27,
    'Cierre administrativo y financiero',
    'Acta de Aceptación Final firmada tras superar el periodo de garantía sin observaciones críticas abiertas.',
    'Gerente de Planta (Operaciones)',
    '08 Actas y Firmas/08.2 Acta de Aceptación Final',
    false,
  ],
  [
    28,
    'Cierre administrativo y financiero',
    'Liberación de retenciones contractuales condicionada al cierre satisfactorio de los pendientes.',
    'Abastecimiento Estratégico',
    '09 Cierre Administrativo y Financiero/09.1 Retenciones Contractuales',
    true,
  ],
  [
    29,
    'Cierre administrativo y financiero',
    'Contratos y órdenes de compra del proyecto cerrados.',
    'Abastecimiento Estratégico',
    '09 Cierre Administrativo y Financiero/09.2 Contratos y Órdenes de Compra',
    true,
  ],
  [
    30,
    'Cierre administrativo y financiero',
    'Cierre financiero: CAPEX real contra presupuestado, documentado y reportado al Sponsor Ejecutivo.',
    'Gerente de Proyecto de Tecnología',
    '09 Cierre Administrativo y Financiero/09.3 Cierre Financiero',
    true,
  ],
  [
    31,
    'Cierre administrativo y financiero',
    'Frente SAP: Control SAP 5 cerrado (soporte transferido, activos conciliados con el as-built y primer cierre contable), si aplica. Solo si la planta tiene sociedad propia.',
    'Líder SAP',
    '09 Cierre Administrativo y Financiero/09.4 Frente SAP',
    true,
  ],
  [
    32,
    'Cierre administrativo y financiero',
    'Informe de lecciones aprendidas entregado a la PMO.',
    'PMO',
    '10 Lecciones Aprendidas/10.1 Informe de Lecciones Aprendidas',
    false,
  ],
  [
    33,
    'Cierre administrativo y financiero',
    'Archivo y disposición final de la documentación del proyecto conforme a la política de gestión documental.',
    'PMO',
    '09 Cierre Administrativo y Financiero/09.5 Archivo y Disposición Final',
    false,
  ],
];

describe('T701: lista de entrega de Plantas Nuevas', () => {
  it('LE-01: 33 puntos T-01 a T-33 en los 7 grupos de la spec, con 21 críticos', () => {
    expect(LIST.points.map((p) => p.pointId)).toEqual(range(1, 33));
    expect(LIST.groups).toEqual(GROUPS.map(([groupId, name]) => ({ groupId, name })));
    for (const [groupId, , from, to, critical] of GROUPS) {
      const own = LIST.points.filter((p) => p.groupId === groupId);
      expect(own.map((p) => p.pointId)).toEqual(range(from, to));
      expect(own.filter((p) => p.critical).map((p) => p.pointId)).toEqual(critical);
    }
    expect(LIST.points.filter((p) => p.critical)).toHaveLength(21);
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

  it('LE-01/LE-02: los 33 puntos son los de la hoja, salvo T-26 y T-27 sin marca de crítico', () => {
    const names = new Map(LIST.groups.map((g) => [g.groupId, g.name]));
    expect(
      LIST.points.map((p) => [
        Number(p.pointId.slice(2)),
        names.get(p.groupId),
        p.text,
        p.owner,
        p.suggestedFolder,
        p.critical,
      ]),
    ).toEqual(SHEET);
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
