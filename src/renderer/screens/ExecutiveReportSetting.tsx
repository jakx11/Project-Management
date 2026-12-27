import { useState } from 'react';
import type { Client } from '../api';
import { Tip } from '../ui/Tip';

// «Este equipo publica el reporte ejecutivo» (spec reporte-ejecutivo): apagado al instalar. Solo un equipo debe
// encenderlo; si varios escribieran el mismo archivo, OneDrive crearía copias en conflicto.

export const EXECUTIVE_LABEL = 'Este equipo publica el reporte ejecutivo';

export function ExecutiveReportSetting({
  client,
  on,
  onChanged,
}: {
  client: Client;
  on: boolean;
  onChanged: () => Promise<void>;
}) {
  const [checked, setChecked] = useState(on);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const change = async (next: boolean) => {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    setChecked(next);
    try {
      const result = await client.setup.setExecutiveReport(next);
      if (!result.ok) {
        setChecked(!next);
        setMessage(result.message);
        return;
      }
      await onChanged();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel section-gap" aria-labelledby="h-exec">
      <div className="panel-h">
        <h2 id="h-exec">Reporte ejecutivo</h2>
      </div>
      <p>
        Es una página con gráficos del portafolio, pensada para quien dirige. Si este equipo la publica, la
        app la mantiene al día en la carpeta del equipo con el nombre «Reporte ejecutivo.html».
      </p>
      <label className="fchk">
        <input
          type="checkbox"
          checked={checked}
          disabled={busy}
          onChange={(e) => void change(e.target.checked)}
        />
        {EXECUTIVE_LABEL}
      </label>{' '}
      <Tip
        label="Ayuda: reporte ejecutivo"
        text="Encienda esta casilla en un solo equipo. Si dos equipos escriben el mismo archivo, OneDrive crea copias en conflicto y no se sabe cuál vale. Se actualiza solo mientras la app de este equipo esté abierta."
      />
      {message === null ? null : (
        <p className="err" role="alert">
          {message}
        </p>
      )}
    </section>
  );
}
