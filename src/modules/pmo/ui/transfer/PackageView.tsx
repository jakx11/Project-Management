import type { TransferViewProps } from './view-props';

// Provisional (T427): la implementación real llega con su tarea.
export function PackageView({ readOnly }: TransferViewProps) {
  return (
    <section className="panel" data-readonly={readOnly} aria-label="Paquete">
      <p className="tc-sub">Paquete</p>
    </section>
  );
}
