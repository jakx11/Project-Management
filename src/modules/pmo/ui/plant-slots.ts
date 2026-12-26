import type { ReactNode } from 'react';
import type { Client, ProjectView } from '../../../renderer/api';
import type { ScheduleTemplate } from '../../../shared/plant/schedule-template';
import type { TransferSeed } from '../transfer/seed';

// Huecos de la ficha para una planta: el núcleo no importa el módulo de Plantas Nuevas; `src/renderer` compone sus
// pantallas y las pasa aquí (constitución 10).

export interface PlantScreens {
  /** El cronograma del protocolo, para cargarlo en una planta sin tareas. */
  scheduleTemplate: ScheduleTemplate;
  /** Lo que prellena una transferencia aún sin guardar (CA-23); `undefined` si no es planta. */
  transferSeed(view: ProjectView): TransferSeed | undefined;
  /** Pestaña «Resumen» de una planta. */
  summary(props: { view: ProjectView; today: string }): ReactNode;
  /** Pestaña «Levantamiento»; `sub` es la sub-ruta (`fechas`, `checklist/3`). */
  levantamiento(props: {
    client: Client;
    view: ProjectView;
    sub: string;
    today: string;
    onSaved: (view: ProjectView) => void;
  }): ReactNode;
}
