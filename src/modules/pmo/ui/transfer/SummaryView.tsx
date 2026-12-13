import type { TransferViewProps } from './view-props';

// Provisional (T427): T428 completa el Resumen.
export function SummaryView({ summary }: TransferViewProps) {
  return (
    <section className="panel" aria-label="Resumen">
      <p className="tc-sub">
        {summary.donePoints} de {summary.activePoints} puntos activos
      </p>
    </section>
  );
}
