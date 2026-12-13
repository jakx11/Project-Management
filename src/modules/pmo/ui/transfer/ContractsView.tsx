import type { TransferViewProps } from './view-props';

// Provisional (T427): la implementación real llega con su tarea.
export function ContractsView({ readOnly }: TransferViewProps) {
  return (
    <section className="panel" data-readonly={readOnly} aria-label="Contratos y servicios">
      <p className="tc-sub">Contratos y servicios</p>
    </section>
  );
}
