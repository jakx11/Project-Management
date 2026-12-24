import { LIMITS } from '../domain/schema';
import type { SubProps } from './Levantamiento';
import { RowList } from './row-list';

// «Cambios» (CA-13): el control de versiones del levantamiento.

export function CambiosSub({ editor }: SubProps) {
  return (
    <RowList
      editor={editor}
      list="changes"
      label="Cambios"
      noun="cambio"
      nouns="cambios"
      empty="Todavía no hay cambios registrados."
      max={LIMITS.changes}
      nameOf={(r) => r.version}
      blank={() => ({ version: null, date: null, description: null, approvedBy: null })}
      columns={[
        { head: 'Versión', tip: 'Por ejemplo 1.1.', cell: (_, f) => f.cellText('version', 'Versión') },
        {
          head: 'Fecha',
          tip: 'Cuándo se hizo el cambio.',
          cell: (_, f) => f.cellText('date', 'Fecha', 'date'),
        },
        { head: 'Descripción', tip: 'Qué cambió.', cell: (_, f) => f.cellText('description', 'Descripción') },
        {
          head: 'Aprobado por',
          tip: 'La persona que lo aprobó. Solo nombres.',
          cell: (_, f) => f.cellText('approvedBy', 'Aprobado por', 'name'),
        },
      ]}
    />
  );
}
