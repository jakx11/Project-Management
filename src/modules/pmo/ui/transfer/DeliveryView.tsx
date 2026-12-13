import type { TransferViewProps } from './view-props';

// Provisional (T427): la implementación real llega con su tarea.
export function DeliveryView({ readOnly }: TransferViewProps) {
  return (
    <section className="panel" data-readonly={readOnly} aria-label="Entrega">
      <p className="tc-sub">Entrega</p>
    </section>
  );
}
