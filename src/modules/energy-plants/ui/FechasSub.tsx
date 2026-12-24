import { Pill } from '../../../renderer/ui/Pill';
import { Tip } from '../../../renderer/ui/Tip';
import { filterName } from '../../../renderer/ui/input-filters';
import { CATALOG } from '../domain/catalog';
import { DATE_KEYS, type PlantDateEntry } from '../domain/types';
import type { SubProps } from './Levantamiento';
import { orNull } from './text';

// «Fechas» (CA-06): las 8 fechas clave con su paso, qué compromete, si llegó, quién la entregó y cuándo.

export function FechasSub({ editor }: SubProps) {
  const { doc, errors, flush } = editor;
  return (
    <div className="tablewrap">
      <table className="data plant-table" aria-label="Fechas clave">
        <thead>
          <tr>
            <th scope="col">Fecha clave y qué compromete</th>
            <th scope="col">
              Fecha <Tip label="Qué va en: Fecha" text="La fecha que entregó el equipo de construcción." />
            </th>
            <th scope="col">
              ¿Recibida?{' '}
              <Tip label="Qué va en: ¿Recibida?" text="Se marca sola cuando la fecha está escrita." />
            </th>
            <th scope="col">Quién la entregó</th>
            <th scope="col">Cuándo se recibió</th>
          </tr>
        </thead>
        <tbody>
          {DATE_KEYS.map((key) => {
            const meta = CATALOG.fechas.find((f) => f.k === key);
            const name = meta?.f ?? key;
            const entry = doc.dates[key];
            const set = (patch: Partial<PlantDateEntry>) =>
              editor.edit((d) => ({
                ...d,
                dates: { ...d.dates, [key]: { ...d.dates[key], ...patch } },
              }));
            const input = (label: string, field: keyof PlantDateEntry, type: 'date' | 'text') => (
              <input
                className="input"
                type={type}
                aria-label={`${label}: ${name}`}
                aria-invalid={errors[`dates.${key}.${field}`] === undefined ? undefined : true}
                value={entry[field] ?? ''}
                onChange={(e) =>
                  set({ [field]: orNull(type === 'text' ? filterName(e.target.value) : e.target.value) })
                }
                onBlur={flush}
                autoComplete="off"
              />
            );
            return (
              <tr key={key}>
                <th scope="row" className="plant-rowhead">
                  {name}
                  <small>
                    Paso {meta?.paso}. {meta?.comp}
                  </small>
                </th>
                <td>{input('Fecha', 'date', 'date')}</td>
                <td>
                  {entry.date === null ? (
                    <Pill tone="neutral">Pendiente</Pill>
                  ) : (
                    <Pill tone="good">Recibida</Pill>
                  )}
                </td>
                <td>{input('Quién la entregó', 'deliveredBy', 'text')}</td>
                <td>{input('Cuándo se recibió', 'receivedOn', 'date')}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
