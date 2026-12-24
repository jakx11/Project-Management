import { LIMITS } from '../domain/schema';
import type { SubProps } from './Levantamiento';
import { RowList } from './row-list';

// «Aprobaciones» (CA-13, S10): las firmas son un registro (nombre, fecha, ☑), no un flujo.

export function AprobacionesSub({ editor }: SubProps) {
  return (
    <RowList
      editor={editor}
      list="approvals"
      label="Aprobaciones"
      noun="firma"
      nouns="firmas"
      max={LIMITS.approvals}
      nameOf={(r) => r.role}
      blank={() => ({ role: null, name: null, date: null, signed: '☐' as const })}
      columns={[
        { head: 'Rol', tip: 'Quién debe firmar.', cell: (_, f) => f.cellText('role', 'Rol') },
        {
          head: 'Nombre',
          tip: 'La persona que firma. Solo nombres.',
          cell: (_, f) => f.cellText('name', 'Nombre', 'name'),
        },
        { head: 'Fecha', tip: 'Cuándo firmó.', cell: (_, f) => f.cellText('date', 'Fecha', 'date') },
        {
          head: 'Firmado',
          tip: 'Se marca cuando la persona ya firmó.',
          cell: (r, f, what) => (
            <label>
              <input
                type="checkbox"
                aria-label={`Firmado por ${what}`}
                checked={r.signed === '☑'}
                onChange={(e) => f.set({ signed: e.target.checked ? '☑' : '☐' })}
                onBlur={editor.flush}
              />{' '}
              {r.signed === '☑' ? '☑ Firmado' : '☐ Sin firma'}
            </label>
          ),
        },
      ]}
    />
  );
}
