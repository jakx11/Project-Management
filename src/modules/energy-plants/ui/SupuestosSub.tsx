import { LIMITS } from '../domain/schema';
import type { SubProps } from './Levantamiento';
import { nextId, RowList } from './row-list';

// «Supuestos» (CA-13): lo que se da por hecho, quién lo sigue y cuándo se revisa.

export function SupuestosSub({ editor }: SubProps) {
  return (
    <RowList
      editor={editor}
      list="assumptions"
      label="Supuestos"
      noun="supuesto"
      nouns="supuestos"
      max={LIMITS.assumptions}
      nameOf={(r) => r.id}
      blank={(rows) => ({
        id: nextId(
          'S',
          rows.map((r) => r.id),
        ),
        text: null,
        owner: null,
        reviewDate: null,
      })}
      columns={[
        { head: 'ID', cell: (r) => <span className="mono">{r.id}</span> },
        { head: 'Supuesto', tip: 'Lo que se da por cierto.', cell: (_, f) => f.cellText('text', 'Supuesto') },
        {
          head: 'Responsable',
          tip: 'La persona que lo sigue. Solo nombres.',
          cell: (_, f) => f.cellText('owner', 'Responsable', 'name'),
        },
        {
          head: 'Revisar el',
          tip: 'Fecha para confirmar si sigue siendo cierto.',
          cell: (_, f) => f.cellText('reviewDate', 'Revisar el', 'date'),
        },
      ]}
    />
  );
}
