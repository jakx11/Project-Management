import type { Client, ProjectView } from '../../../renderer/api';
import type { ScheduleTemplate } from '../../../shared/plant/schedule-template';
import { BenefitsForm } from './BenefitsForm';
import { ClassificationForm } from './ClassificationForm';
import { ControlPointsForm } from './ControlPointsForm';
import { MilestonesForm } from './MilestonesForm';
import { NoScheduleNotice } from './NoScheduleNotice';
import { ProjectMilestones } from './ProjectMilestones';
import { RaidForm } from './RaidForm';
import { ScheduleTab } from './schedule/ScheduleTab';
import { TransferTab } from './transfer/TransferTab';
import type { TransferSeed } from '../transfer/seed';
import { TestsForm } from './TestsForm';

// Las secciones de captura de la pantalla del proyecto (T024): clasificación, Puntos de Control, hitos, RAID,
// pruebas y beneficios. Cada una vive en su archivo; aquí solo se elige cuál mostrar.

export interface SectionProps {
  client: Client;
  view: ProjectView;
  tab: string;
  today: string;
  onSaved: (view: ProjectView) => void;
  /** Semilla de la transferencia sin guardar; la da la composición (CA-23). */
  transferSeed?: ((view: ProjectView) => TransferSeed | undefined) | undefined;
  /** Cronograma del protocolo para las plantas; lo da la composición. */
  scheduleTemplate?: ScheduleTemplate | undefined;
}

export function SectionView({
  client,
  view,
  tab,
  today,
  onSaved,
  transferSeed,
  scheduleTemplate,
}: SectionProps) {
  switch (tab) {
    case 'clasificacion':
      return <ClassificationForm client={client} view={view} onSaved={onSaved} />;
    case 'pc':
      return <ControlPointsForm client={client} view={view} onSaved={onSaved} />;
    case 'cronograma':
      if (view.general.scheduleMode === 'sin')
        return <NoScheduleNotice client={client} view={view} onSaved={onSaved} />;
      return (
        <ScheduleTab
          client={client}
          view={view}
          today={today}
          onSaved={onSaved}
          template={scheduleTemplate}
        />
      );
    case 'hitos':
      // Sin cronograma los hitos se capturan a mano; con cronograma son los vigentes, solo lectura.
      if (view.general.scheduleMode === 'sin')
        return <MilestonesForm client={client} view={view} today={today} onSaved={onSaved} />;
      return <ProjectMilestones client={client} view={view} onSaved={onSaved} />;
    case 'raid':
      return <RaidForm client={client} view={view} onSaved={onSaved} />;
    case 'pruebas':
      return <TestsForm client={client} view={view} today={today} onSaved={onSaved} />;
    case 'beneficios':
      return <BenefitsForm client={client} view={view} onSaved={onSaved} />;
    case 'transferencia':
      return (
        <TransferTab
          client={client}
          id={view.id}
          today={today}
          onSaved={onSaved}
          {...(transferSeed === undefined ? {} : { seedOf: transferSeed })}
        />
      );
    default:
      return (
        <div className="empty">
          <p>La sección «{tab}» no existe.</p>
        </div>
      );
  }
}
