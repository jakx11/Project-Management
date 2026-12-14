import { useState } from 'react';
import type { Client, ProjectView } from '../../../renderer/api';
import { Pill } from '../../../renderer/ui/Pill';
import { SAVE_FAILED } from './section-kit';

// Pestaña Cronograma de un proyecto «sin cronograma» (CA-12): no pide tareas. Se avisa en una línea y se ofrece
// activarlo; activarlo solo cambia el modo, no borra ninguna fecha ni hito capturado a mano.

export function NoScheduleNotice({
  client,
  view,
  onSaved,
}: {
  client: Client;
  view: ProjectView;
  onSaved: (view: ProjectView) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const activate = async () => {
    if (busy) return;
    setBusy(true);
    setFailure(null);
    try {
      const result = await client.projects.update(view.id, 'general', {
        ...view.general,
        scheduleMode: 'con',
      });
      if (result.ok) onSaved(result.value);
      else setFailure(result.message);
    } catch {
      setFailure(SAVE_FAILED);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel" aria-labelledby="h-sin-cron">
      <div className="panel-h">
        <h2 id="h-sin-cron">Cronograma</h2>
      </div>
      <div className="notice">
        <Pill tone="neutral">Aviso</Pill>
        <p>
          Este proyecto no usa cronograma: sus fechas y sus hitos se capturan a mano en Datos generales y en
          Hitos, y esas fechas alimentan la salud y el Portafolio. Si lo activas, no se pierde nada de lo
          capturado.
        </p>
        <div className="act">
          <button className="btn" type="button" disabled={busy} onClick={() => void activate()}>
            Activar cronograma
          </button>
        </div>
      </div>
      {failure === null ? null : (
        <p className="err" role="alert">
          {failure}
        </p>
      )}
    </section>
  );
}
