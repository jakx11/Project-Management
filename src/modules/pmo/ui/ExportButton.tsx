import { useState } from 'react';
import type { Client } from '../../../renderer/api';
import { Pill } from '../../../renderer/ui/Pill';

// «Exportar a Excel» (CA-24): el diálogo de guardar lo abre el proceso principal; aquí solo se ve el resultado.

/** Textos del resultado de exportar, en un solo sitio. */
export const EXPORT_OK = 'Proyecto exportado exitosamente';
export const EXPORT_FAILED = 'No se pudo exportar el proyecto';

export type ExportOutcome = { kind: 'ok'; path: string | null } | { kind: 'error'; message: string };

export function ExportButton({
  client,
  id,
  plant = false,
  onOutcome,
}: {
  client: Client;
  id: string;
  /** Una planta exporta el libro del Levantamiento (CA-18). */
  plant?: boolean;
  onOutcome: (outcome: ExportOutcome | null) => void;
}) {
  const [busy, setBusy] = useState(false);

  const run = async () => {
    if (busy) return;
    setBusy(true);
    onOutcome(null);
    try {
      if (plant) {
        const saved = await client.plant.exportExcel(id);
        if (!saved.ok) onOutcome({ kind: 'error', message: saved.message });
        else if (saved.value.saved) onOutcome({ kind: 'ok', path: null });
        return;
      }
      const result = await client.export.toExcel(id);
      if (result.ok) onOutcome({ kind: 'ok', path: result.value });
      // Cancelar el diálogo de guardar no es un error: no se muestra nada.
      else if (result.code !== 'Cancelled') onOutcome({ kind: 'error', message: result.message });
    } catch {
      onOutcome({ kind: 'error', message: 'Vuelve a intentarlo.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <button className="btn" type="button" onClick={() => void run()} disabled={busy}>
      {busy ? 'Exportando…' : 'Exportar a Excel'}
    </button>
  );
}

export function ExportNotice({ outcome }: { outcome: ExportOutcome | null }) {
  if (outcome === null) return null;
  return outcome.kind === 'ok' ? (
    <div className="notice" style={{ marginTop: 16 }} role="status" aria-label="Resultado de la exportación">
      <Pill tone="good">{EXPORT_OK}</Pill>
      <p>
        {outcome.path === null ? (
          'El libro se guardó.'
        ) : (
          <>
            El libro se guardó en <span className="mono">{outcome.path}</span>.
          </>
        )}{' '}
        Exportar no cambia nada en la app.
      </p>
    </div>
  ) : (
    <div className="notice" style={{ marginTop: 16 }} role="alert">
      <Pill tone="crit">{EXPORT_FAILED}</Pill>
      <p>{outcome.message}</p>
    </div>
  );
}
