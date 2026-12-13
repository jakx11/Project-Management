import type { TransferViewProps } from './view-props';

// Provisional (T427): la implementación real llega con su tarea.
export function CloseView({ readOnly }: TransferViewProps) {
  return (
    <section className="panel" data-readonly={readOnly} aria-label="Cierre y firmas">
      <p className="tc-sub">Cierre y firmas</p>
    </section>
  );
}
