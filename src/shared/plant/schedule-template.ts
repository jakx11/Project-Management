// Cronograma precargado de una planta: las actividades del protocolo y la actividad de cada fecha clave. Tipo neutro:
// el módulo de PMO y el de Plantas Nuevas no se importan entre sí (constitución 10).

export interface TemplateActivity {
  /** `P8-04`: el paso va en el ID. */
  id: string;
  activity: string;
  /** Un rol, no una persona. */
  owner: string;
  /** Días calendario, 1 o más. */
  durationDays: number;
  /** ID de la única actividad que debe terminar antes. */
  dependsOn: string | null;
  isMilestone: boolean;
}

export interface ScheduleTemplate {
  activities: readonly TemplateActivity[];
  /** Clave de fecha clave (`construccion`, …, `cod`) → ID de su actividad. */
  keyDateLinks: Readonly<Record<string, string>>;
}
