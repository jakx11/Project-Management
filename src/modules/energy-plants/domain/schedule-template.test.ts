import { PLANT_SCHEDULE_TEMPLATE } from './schedule-template';

// CP-01: la tabla del libro «Cronograma de la Planta - Hoja de Datos», fila por fila.
// Columnas: ID | Duración (días) | Depende de | Hito | Responsable | Actividad
const BOOK = `
P1-01|2||No|Equipo de construcción|Convocar y realizar la reunión de kickoff con Tecnología, EPC, PMO, Finanzas y Legal
P1-02|5|P1-01|No|Equipo de construcción|Recibir los planos de la planta en su última versión
P1-03|3|P1-01|No|Equipo de construcción|Recibir las fechas clave y la modalidad de entrega (parcial o definitiva)
P1-04|1|P1-02|Sí|Sponsor Ejecutivo|Compuerta 1: kickoff cerrado, planos y fechas clave recibidos
P2-01|5|P1-04|No|Gerente de Proyecto de Tecnología|Llenar el cuestionario de arranque con el negocio
P2-02|3|P2-01|No|Gerente de Proyecto de Tecnología|Definir el alcance tecnológico macro
P2-03|5|P2-02|No|Gerente de Proyecto de Tecnología|Armar el plan: presupuesto estimado (ROM), riesgos y compras críticas
P2-04|5|P2-01|No|Líder SAP|Iniciar la Solicitud de Nueva Sociedad (frente SAP), si aplica
P2-05|1|P2-03|Sí|Comité Directivo y Finanzas|Compuerta 2: cuestionario completo y plan aprobado
P3-01|3|P2-05|No|Gerente de Proyecto de Tecnología|Cargar en el Dashboard de Cronograma las actividades de cada paso
P3-02|2|P3-01|No|Gerente de Proyecto de Tecnología|Ubicar fechas clave, compras largas, enlaces, entrada de colaboradores y mudanza
P3-03|2|P3-01|No|Gerente de Proyecto de Tecnología|Definir las secciones de entrega y sus fechas (si la entrega es parcial)
P3-04|3|P3-02|No|Gerente de Proyecto de Tecnología|Validar el cronograma con Construcción, EPC, Operaciones y Abastecimiento Estratégico
P3-05|1|P3-04|Sí|Sponsor Ejecutivo y Equipo de construcción|Compuerta 3: cronograma base aprobado (línea base guardada)
P4-01|5|P3-05|No|Gerente de Proyecto de Tecnología|Entrevistar a Operaciones, EPC, O&M, Ingeniería, Seguridad Física y Finanzas
P4-02|10|P4-01|No|Gerente de Proyecto de Tecnología|Documentar requerimientos funcionales, de operación, de datos, de red y de ciberseguridad
P4-03|5|P4-02|No|Arquitecto de Infraestructura|Levantar los equipos de red y seguridad (Documento de Levantamiento de Equipos)
P4-04|5|P4-01|No|Líder de Integración OT/IT|Confirmar requisitos del operador de red y entes regulatorios (incluidos PMU y RTU)
P4-05|3|P4-01|No|Gerente de Proyecto de Tecnología|Consolidar el listado de personal con equipos, licencias y accesos
P4-06|5|P4-01|No|Líder SAP|Control SAP 1: plan, equipo y sandbox listos (si aplica)
P4-07|1|P4-03|Sí|Representante de Operaciones y Sponsor Ejecutivo|Compuerta 4: requerimientos firmados y trazables
P5-01|7|P4-07|No|Arquitecto de Infraestructura|Definir la arquitectura general: niveles de control, SCADA/EMS, zonas de red y salas
P5-02|4|P5-01|No|Arquitecto de Infraestructura|Seleccionar equipos y plataformas del catálogo corporativo homologado
P5-03|5|P5-01|No|Gerente de Proyecto de Tecnología|Levantar con Arquitectura los tickets de solicitudes técnicas (razón, IP origen y destino, red, puertos)
P5-04|3|P5-02|No|Comité Técnico de Arquitectura|Revisar el diseño en el Comité Técnico de Arquitectura
P5-05|5|P5-01|No|Arquitecto de Infraestructura|Acordar con Ingeniería y Construcción el cuarto de cableados, la canalización, la energía y las interferencias
P5-06|1|P5-04|Sí|Comité Técnico de Arquitectura|Compuerta 5: Design Freeze firmado
P6-01|10|P5-06|No|Arquitecto de Infraestructura|Diseñar la infraestructura: cuartos de cableados, gabinetes, cableado, switches, firewalls y access points
P6-02|8|P5-06|No|Líder de Telecomunicaciones|Diseñar las telecomunicaciones: enlaces, IPs públicas y red de telecomunicaciones
P6-03|7|P6-02|No|Líder de Telecomunicaciones|Diseñar los servicios de la planta: radio, telefonía, Teams Rooms u OWL, Wi-Fi en bodegas, PMU y RTU
P6-04|8|P5-06|No|Arquitecto de Ciberseguridad|Diseñar la ciberseguridad: zonas, DMZ, acceso remoto y respaldos
P6-05|15|P5-06|No|Líder SAP|Cerrar el Business Blueprint SAP (Control SAP 2), si aplica
P6-06|4|P6-01|No|Arquitecto de Infraestructura|Consolidar la lista de equipos y servicios a contratar (BOM)
P6-07|1|P6-06|Sí|Comité Técnico de Arquitectura y Gerente de Proyecto de Tecnología|Compuerta 6: diseños y ciberseguridad aprobados
P7-01|5|P6-07|No|Gerente de Proyecto de Tecnología|Cerrar el presupuesto definitivo (CAPEX y OPEX)
P7-02|5|P7-01|No|Abastecimiento Estratégico|Emitir las solicitudes de cotización (primero los equipos de mayor tiempo de entrega)
P7-03|10|P7-02|No|Abastecimiento Estratégico|Evaluar propuestas, adjudicar y homologar proveedores
P7-04|10|P7-03|No|Abastecimiento Estratégico|Contratar equipos y servicios con SLA, garantías y pruebas FAT/SAT
P7-05|15|P7-03|No|Abastecimiento Estratégico|Contratar los enlaces de internet, IPs públicas, radio y telefonía (con alta en monitoreo)
P7-06|15|P7-01|No|Gerente de Proyecto de Tecnología|Dotar al personal de equipos, licencias y accesos antes de su entrada
P7-07|1|P7-06|Sí|Gerente de Proyecto de Tecnología|Entrada de colaboradores nuevos o transferidos al proyecto (fecha clave)
P7-08|1|P7-04|Sí|Gerente de Proyecto de Tecnología, Finanzas y Comité Directivo|Compuerta 7: contratos firmados y calendario de entregas confirmado
P8-01|10|P7-05|No|Líder de Telecomunicaciones|Instalar las oficinas temporales: enlace, switch y access point (y OWL en la sala de juntas, si aplica)
P8-02|2|P8-01|No|Líder de Telecomunicaciones|Dar de alta cada enlace de internet entregado en la plataforma de monitoreo (principal, redundante o temporal)
P8-03|5|P7-08|No|Gerente de Proyecto de Tecnología|Recibir los equipos en sitio e inspeccionarlos contra la orden de compra
P8-04|20|P8-03|No|Arquitecto de Infraestructura|Instalar gabinetes, cableado estructurado, fibra, UPS y equipos de red
P8-05|10|P8-04|No|Arquitecto de Infraestructura|Configurar con las plantillas corporativas y respaldar las configuraciones
P8-06|5|P8-05|No|Gerente de Proyecto de Tecnología|Preparar las oficinas permanentes (red y Wi-Fi) para la mudanza administrativa
P8-07|1|P8-05|Sí|Gerente de Proyecto de Tecnología|Compuerta 8: equipos instalados, respaldados y as-built al día
P8-08|1|P8-06|Sí|Gerente de Proyecto de Tecnología|Mudanza administrativa a las oficinas permanentes (fecha clave)
P9-01|10|P8-07|No|Líder de Integración OT/IT|Conectar SCADA/EMS, protecciones, medidores e inversores o turbinas
P9-02|7|P9-01|No|Líder de Integración OT/IT|Conectar con el centro de control y el operador de red; validar telemetría
P9-03|7|P8-07|No|Líder de Telecomunicaciones|Poner en servicio radio, telefonía, impresión, Teams Rooms u OWL y Wi-Fi en bodegas
P9-04|7|P9-02|No|Líder de Integración OT/IT|Integrar PMU y RTU y activarlos según los acuerdos con el ente regulatorio
P9-05|10|P9-02|No|Líder SAP|Integrar SAP, mantenimiento e historiador por la DMZ (Control SAP 3)
P9-06|1|P9-05|Sí|Gerente de Proyecto de Tecnología|Compuerta 9: integración extremo a extremo validada
P10-01|5|P7-04|No|Ingeniero de Puesta en Marcha|Aprobar el protocolo de pruebas y ejecutar el FAT
P10-02|7|P9-06|No|Ingeniero de Puesta en Marcha|Ejecutar el SAT en sitio y cerrar las no conformidades
P10-03|7|P10-02|No|Ingeniero de Puesta en Marcha|Ejecutar las pruebas funcionales con Operaciones
P10-04|5|P10-02|No|Arquitecto de Ciberseguridad|Probar la ciberseguridad: vulnerabilidades, accesos y segmentación
P10-05|3|P10-03|No|Ingeniero de Puesta en Marcha|Probar la redundancia y las alertas de la plataforma de monitoreo
P10-06|5|P10-03|No|Líder SAP|Go/No-Go SAP (Control SAP 4), si aplica
P10-07|1|P10-05|Sí|Gerente de Proyecto de Tecnología y Representante de Operaciones|Compuerta 10: actas de aceptación firmadas
P11-01|3|P10-07|No|Ingeniero de Puesta en Marcha|Preparar el plan de corte y realizar la reunión Go/No-Go
P11-02|2|P11-01|No|Ingeniero de Puesta en Marcha|Energizar y pasar a producción
P11-03|15|P11-02|No|Operaciones|Hypercare y estabilización (repetir por sección si la entrega es parcial)
P11-04|1|P11-03|Sí|Sponsor Ejecutivo y Comité Directivo|Compuerta 11: planta estable, sin incidentes críticos
P12-01|5|P11-04|No|Gerente de Proyecto de Tecnología|Entregar el paquete a Operaciones: as-built, configuraciones, accesos e inventario
P12-02|3|P11-04|No|Abastecimiento Estratégico|Registrar garantías, contratos de soporte y servicios de terceros
P12-03|2|P12-01|No|Gerente de Planta|Firmar el Acta de Transferencia y el Acta de Aceptación Final (una por sección si la entrega es parcial)
P12-04|5|P12-03|No|Gerente de Proyecto de Tecnología|Cerrar contratos, presupuesto y accesos temporales; dar de baja oficinas, equipos y enlaces temporales
P12-05|2|P12-04|No|PMO|Taller de lecciones aprendidas
P12-06|1|P12-05|Sí|Gerente de Planta y PMO|Compuerta 12: Operaciones firma y el proyecto queda cerrado
`
  .trim()
  .split('\n');

const { activities, keyDateLinks } = PLANT_SCHEDULE_TEMPLATE;

describe('plantilla del cronograma de una planta (CP-01)', () => {
  it('trae las actividades del libro, en su orden y sin cambiar un texto', () => {
    expect(
      activities.map((a) =>
        [a.id, a.durationDays, a.dependsOn ?? '', a.isMilestone ? 'Sí' : 'No', a.owner, a.activity].join('|'),
      ),
    ).toEqual(BOOK);
  });

  it('son 73 en 12 pasos, con 14 hitos', () => {
    const perStep = Array.from(
      { length: 12 },
      (_, i) => activities.filter((a) => a.id.startsWith(`P${String(i + 1)}-`)).length,
    );
    expect(activities).toHaveLength(73);
    expect(perStep).toEqual([4, 5, 5, 7, 6, 7, 8, 8, 6, 7, 4, 6]);
    expect(activities.filter((a) => a.isMilestone)).toHaveLength(14);
    expect(new Set(activities.map((a) => a.id)).size).toBe(73);
  });

  it('cada dependencia es una actividad anterior de la tabla', () => {
    const seen = new Set<string>();
    for (const a of activities) {
      if (a.dependsOn !== null) expect(seen).toContain(a.dependsOn);
      seen.add(a.id);
    }
    expect(activities.filter((a) => a.dependsOn === null).map((a) => a.id)).toEqual(['P1-01']);
  });

  it('CP-05: liga las 8 fechas clave a la actividad del libro', () => {
    expect(keyDateLinks).toEqual({
      construccion: 'P5-06',
      internet: 'P8-02',
      colaboradores: 'P7-07',
      equipos: 'P8-07',
      mudanza: 'P8-08',
      pruebas: 'P9-06',
      energizacion: 'P10-07',
      cod: 'P11-04',
    });
  });
});
