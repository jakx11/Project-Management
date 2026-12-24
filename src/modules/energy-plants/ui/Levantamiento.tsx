import type { ComponentType } from 'react';
import type { Client, ProjectView } from '../../../renderer/api';
import { hrefOf } from '../../../renderer/route';
import { SaveBar } from '../../../renderer/ui/fields';
import { Pill } from '../../../renderer/ui/Pill';
import { AprobacionesSub } from './AprobacionesSub';
import { CambiosSub } from './CambiosSub';
import { ChecklistSub } from './ChecklistSub';
import { CuestionarioSub } from './CuestionarioSub';
import { EquiposSub } from './EquiposSub';
import { FechasSub } from './FechasSub';
import { useLevantamiento, type LevEditor } from './plant-state';
import { PersonalSub } from './PersonalSub';
import { ProyectoSub } from './ProyectoSub';
import { RequerimientosSub } from './RequerimientosSub';
import { SupuestosSub } from './SupuestosSub';
import { TicketsSub } from './TicketsSub';
import './plant.css';

// Pestaña «Levantamiento»: sub-navegación, avisos, la sub-pantalla y la barra de guardar. El documento, su borrador y
// los errores son uno solo para todas las sub-pantallas. Una sub-pantalla nueva es una línea de `SUBS`.

export interface SubProps {
  editor: LevEditor;
  /** Lo que sigue en la ruta (`checklist/3` → `3`). */
  arg: string | undefined;
  today: string;
}

const SUBS: { key: string; label: string; Screen: ComponentType<SubProps> }[] = [
  { key: 'proyecto', label: 'Proyecto', Screen: ProyectoSub },
  { key: 'fechas', label: 'Fechas', Screen: FechasSub },
  { key: 'cuestionario', label: 'Cuestionario', Screen: CuestionarioSub },
  { key: 'checklist', label: 'Checklist', Screen: ChecklistSub },
  { key: 'requerimientos', label: 'Requerimientos', Screen: RequerimientosSub },
  { key: 'equipos', label: 'Equipos', Screen: EquiposSub },
  { key: 'personal', label: 'Personal y equipos', Screen: PersonalSub },
  { key: 'tickets', label: 'Tickets técnicos', Screen: TicketsSub },
  { key: 'supuestos', label: 'Supuestos', Screen: SupuestosSub },
  { key: 'aprobaciones', label: 'Aprobaciones', Screen: AprobacionesSub },
  { key: 'cambios', label: 'Cambios', Screen: CambiosSub },
];

export function Levantamiento({
  client,
  view,
  sub,
  today,
  onSaved,
}: {
  client: Client;
  view: ProjectView;
  sub: string;
  today: string;
  onSaved: (view: ProjectView) => void;
}) {
  const state = useLevantamiento(client, view, onSaved);
  const [key, arg] = sub.split('/');
  const current = SUBS.find((s) => s.key === key) ?? SUBS[0];
  if (current === undefined) return null;
  const { Screen } = current;
  const errors = Object.entries(state.editor.errors);
  return (
    <>
      <nav className="chips subnav" aria-label="Secciones del Levantamiento">
        {SUBS.map((s) => (
          <a
            key={s.key}
            className="chip"
            href={hrefOf.project(view.id, 'levantamiento', s.key)}
            aria-current={s.key === current.key ? 'page' : undefined}
          >
            {s.label}
          </a>
        ))}
      </nav>
      <section className="panel section-gap" aria-label={current.label} data-capture={state.scope}>
        {state.restored ? (
          <div className="notice plant-notice">
            <Pill tone="neutral">Borrador</Pill>
            <p>
              Lo que escribías quedó guardado como borrador y se recuperó. Revísalo y guarda, o descártalo.
            </p>
          </div>
        ) : null}
        {errors.length > 0 ? (
          <div className="notice plant-notice" role="alert">
            <Pill tone="crit">
              {errors.length === 1 ? '1 dato no válido' : `${String(errors.length)} datos no válidos`}
            </Pill>
            <p>
              No se guardó nada. Corrige los campos marcados.
              {errors.map(([field, message]) => (
                <span key={field} className="plant-line">
                  {message}
                </span>
              ))}
            </p>
          </div>
        ) : null}
        <fieldset className="plant-fieldset" disabled={state.busy}>
          <Screen editor={state.editor} arg={arg} today={today} />
        </fieldset>
        <SaveBar
          label="Guardar Levantamiento"
          changes={state.changes}
          stamp={state.stamp}
          failure={state.failure}
          busy={state.busy}
          saved={state.saved}
          onDiscard={() => void state.discard()}
          onSave={() => void state.save()}
        />
      </section>
    </>
  );
}
