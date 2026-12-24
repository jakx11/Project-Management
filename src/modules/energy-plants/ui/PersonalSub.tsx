import { Pill } from '../../../renderer/ui/Pill';
import { longDate } from '../../../renderer/ui/format';
import { CATALOG } from '../domain/catalog';
import { LIMITS } from '../domain/schema';
import type { Person } from '../domain/types';
import type { SubProps } from './Levantamiento';
import { RowList } from './row-list';

// «Personal y equipos» (CA-11): quién necesita equipo y accesos, y para cuándo. Una fecha requerida posterior a la
// entrada de colaboradores se dice con texto.

const ACCESS = [
  ['sap', 'SAP'],
  ['prometheus', 'Prometheus'],
  ['autodesk', 'Autodesk'],
  ['office365', 'Office 365'],
] as const;

const blank = (): Person => ({
  name: null,
  role: null,
  origin: null,
  device: null,
  sap: '☐',
  prometheus: '☐',
  autodesk: '☐',
  office365: '☐',
  otherAccess: null,
  requiredDate: null,
  status: null,
});

const { pers } = CATALOG;

export function PersonalSub({ editor }: SubProps) {
  const arrival = editor.doc.dates.colaboradores.date;
  return (
    <RowList
      editor={editor}
      list="people"
      label="Personal y equipos"
      noun="persona"
      nouns="personas"
      max={LIMITS.people}
      nameOf={(r) => r.name}
      blank={blank}
      columns={[
        { head: 'Nombre', cell: (r) => r.name },
        { head: 'Rol', cell: (r) => r.role },
        { head: 'Origen', cell: (r) => r.origin },
        { head: 'Equipo', cell: (r) => r.device },
        {
          head: 'Accesos',
          cell: (r) =>
            ACCESS.filter(([key]) => r[key] === '☑')
              .map(([, label]) => label)
              .join(', '),
        },
        {
          head: 'Fecha requerida',
          tip: 'Cuándo la persona necesita su equipo y accesos.',
          cell: (r) =>
            r.requiredDate === null ? (
              'Sin fecha'
            ) : (
              <>
                {longDate(r.requiredDate)}
                {arrival !== null && r.requiredDate > arrival ? (
                  <Pill tone="warn">Posterior a la entrada de colaboradores</Pill>
                ) : null}
              </>
            ),
        },
        { head: 'Estado', cell: (r) => r.status ?? 'Sin definir' },
      ]}
      details={(r, f) => (
        <>
          {f.text('name', 'Nombre', 'La persona. Solo nombres.', { kind: 'name' })}
          {f.text('role', 'Rol', 'Puesto o función en el proyecto.')}
          {f.select('origin', 'Origen', 'Si es nueva o viene de otro proyecto.', pers.origen)}
          {f.select('device', 'Equipo', 'Equipo de cómputo que necesita.', pers.equipo)}
          <fieldset className="plant-checks wide">
            <legend className="label">Accesos</legend>
            <div className="plant-row">
              {ACCESS.map(([key, label]) => (
                <label key={key}>
                  <input
                    type="checkbox"
                    checked={r[key] === '☑'}
                    onChange={(e) => f.set({ [key]: e.target.checked ? '☑' : '☐' } as Partial<Person>)}
                    onBlur={editor.flush}
                  />{' '}
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          {f.text('otherAccess', 'Otros accesos', 'Sistemas o carpetas que no están en la lista.')}
          {f.text('requiredDate', 'Fecha requerida', 'Cuándo la persona necesita su equipo y accesos.', {
            kind: 'date',
          })}
          {f.select('status', 'Estado', 'Cómo va la solicitud.', pers.estado)}
        </>
      )}
    />
  );
}
