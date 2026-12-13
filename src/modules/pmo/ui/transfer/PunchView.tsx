import type { TransferViewProps } from './view-props';

// Provisional (T427): la implementación real llega con su tarea.
export function PunchView({ readOnly }: TransferViewProps) {
  return (
    <section className="panel" data-readonly={readOnly} aria-label="Pendientes">
      <p className="tc-sub">Pendientes</p>
    </section>
  );
}
