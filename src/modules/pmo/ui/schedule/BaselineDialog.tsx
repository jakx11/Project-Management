import { useState } from 'react';
import { Dialog } from '../../../../renderer/ui/Dialog';
import type { Baseline, ScheduleData } from '../../schedule/types';
import { leavesOf } from '../../schedule/tree';
import { TextField, RequiredNote } from '../../../../renderer/ui/fields';

// Línea base (boceto 24 y 25; CR-20, D-3): «Fijar» y «Reemplazar» piden la versión y guardan en un solo paso, con
// los cambios pendientes del cronograma. Reemplazar muestra la versión y la fecha actuales antes de confirmar.

/** Versión que se propone al reemplazar: «v1» → «v2»; si no termina en número, vacío (la persona la escribe). */
export function nextVersion(current: string | null): string {
  const match = /^(.*?)(\d+)$/.exec(current?.trim() ?? '');
  return match === null ? '' : `${match[1] ?? ''}${String(Number(match[2]) + 1)}`;
}

export function BaselineDialog({
  baseline,
  schedule,
  today,
  onConfirm,
  onClose,
}: {
  baseline: Baseline | null;
  schedule: ScheduleData;
  today: string;
  onConfirm: (version: string, date: string) => void;
  onClose: () => void;
}) {
  const replacing = baseline !== null;
  const [version, setVersion] = useState(replacing ? nextVersion(baseline.version) : 'v1');
  const [error, setError] = useState<string | undefined>(undefined);
  // Las tareas con subtareas no cuentan: su línea base sale de las suyas.
  const leaves = leavesOf(schedule.tasks);
  const withDates = leaves.filter((t) => t.plannedStart !== null && t.plannedEnd !== null).length;
  const submit = () => {
    if (version.trim() === '') {
      setError('La versión es obligatoria.');
      return;
    }
    onConfirm(version.trim(), today);
  };
  const baseEnd = schedule.tasks.reduce<string | null>(
    (max, t) => (t.baselineEnd !== null && (max === null || t.baselineEnd > max) ? t.baselineEnd : max),
    null,
  );

  return (
    <Dialog
      title={replacing ? '¿Reemplazar la línea base?' : 'Fijar línea base'}
      describedBy="dlg-r-d"
      onClose={onClose}
      foot={
        <>
          <button className="btn" type="button" onClick={onClose}>
            Cancelar
          </button>
          <button className={`btn ${replacing ? 'danger' : 'primary'}`} type="button" onClick={submit}>
            {replacing ? 'Reemplazar línea base' : `Fijar línea base ${version.trim()}`.trim()}
          </button>
        </>
      }
    >
      <div id="dlg-r-d">
        {replacing ? (
          <>
            <p className="sub">
              La línea base actual se reemplaza por completo y no se guarda: la desviación se calcula con la
              nueva. Si hay cambios sin guardar, se guardan con la línea base.
            </p>
            <dl className="res-list">
              <dt>Actual</dt>
              <dd>
                <b>{baseline.version ?? 'Sin versión'}</b> · fijada el {baseline.date ?? 'sin fecha'}
                {baseEnd === null ? '' : ` · fin ${baseEnd}`}
              </dd>
              <dt>Nueva</dt>
              <dd>
                fecha de hoy {today} · {String(withDates)} tareas con fechas planificadas;{' '}
                {String(leaves.length - withDates)} sin fechas
              </dd>
            </dl>
          </>
        ) : (
          <p className="sub">
            Se copian el inicio planificado y el fin planificado de las {String(leaves.length)} tareas a su
            línea base. Los cambios sin guardar se guardan con ella.
          </p>
        )}
      </div>
      <RequiredNote />
      <div className="form" style={{ marginTop: 16 }}>
        <TextField
          id="b-v"
          label={replacing ? 'Versión nueva' : 'Versión'}
          required
          value={version}
          onChange={(value) => {
            setVersion(value);
            setError(undefined);
          }}
          onBlur={() => undefined}
          error={error}
        />
        {replacing ? null : (
          <div className="field">
            <span className="label-l">Fecha</span>
            <span className="ro">{today} (hoy)</span>
          </div>
        )}
      </div>
    </Dialog>
  );
}
