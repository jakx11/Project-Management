import type { Client, ProjectView } from '../../../renderer/api';
import { GeneralForm } from './GeneralForm';
import { OldDraftNotice, useOldDraft } from './old-draft';

// Datos generales. Si quedó un borrador de antes del cronograma (con `scheduleProgressPct`), se resuelve primero:
// el formulario nuevo no lo restaura ni lo guarda de vuelta (D-6, pregunta heredada del bloque C).

export function GeneralTab({
  client,
  view,
  onSaved,
}: {
  client: Client;
  view: ProjectView;
  onSaved: (view: ProjectView) => void;
}) {
  const old = useOldDraft(client, view.id, 'general');
  if (!old.loaded) return null;
  if (old.draft !== null)
    return (
      <OldDraftNotice
        client={client}
        view={view}
        section="general"
        draft={old.draft}
        onDone={old.clear}
        onSaved={onSaved}
      />
    );
  return <GeneralForm client={client} view={view} onSaved={onSaved} />;
}
