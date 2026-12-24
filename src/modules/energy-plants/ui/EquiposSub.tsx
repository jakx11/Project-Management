import { CATALOG } from '../domain/catalog';
import { LIMITS } from '../domain/schema';
import type { Equipment } from '../domain/types';
import type { SubProps } from './Levantamiento';
import { nextId, RowList } from './row-list';

// «Equipos» (CA-11): las columnas de la hoja; cantidades y puertos solo admiten enteros.

const blank = (rows: Equipment[]): Equipment => ({
  id: nextId(
    'EQ',
    rows.map((r) => r.id),
  ),
  type: null,
  location: null,
  quantity: null,
  capacity: null,
  brand: null,
  copperPorts: null,
  fiberPorts: null,
  poe: null,
  redundancy: null,
  shared: null,
  provider: null,
  status: null,
  description: null,
  notes: null,
});

const { eq } = CATALOG;

export function EquiposSub({ editor }: SubProps) {
  return (
    <RowList
      editor={editor}
      list="equipment"
      label="Equipos"
      noun="equipo"
      nouns="equipos"
      max={LIMITS.equipment}
      nameOf={(r) => r.id}
      blank={blank}
      columns={[
        { head: 'ID', cell: (r) => <span className="mono">{r.id}</span> },
        { head: 'Tipo', cell: (r) => r.type },
        { head: 'Ubicación', cell: (r) => r.location },
        {
          head: 'Cantidad',
          cell: (r) => r.quantity ?? 'Sin definir',
        },
        { head: 'Proveedor', cell: (r) => r.provider },
        { head: 'Estado', cell: (r) => r.status ?? 'Sin definir' },
      ]}
      details={(_, f) => (
        <>
          {f.text('id', 'ID', 'Identificador del equipo, por ejemplo EQ-01.')}
          {f.select('type', 'Tipo', 'Clase de equipo.', eq.tipos)}
          {f.select('location', 'Ubicación', 'Dónde se instala.', eq.ubic)}
          {f.text('quantity', 'Cantidad', 'Solo números enteros.', { kind: 'integer' })}
          {f.text('capacity', 'Capacidad', 'Capacidad o tamaño requerido.')}
          {f.text('brand', 'Marca y modelo', 'Marca y modelo, si ya se conocen.')}
          {f.text('copperPorts', 'Puertos de cobre', 'Solo números enteros.', { kind: 'integer' })}
          {f.text('fiberPorts', 'Puertos de fibra', 'Solo números enteros.', { kind: 'integer' })}
          {f.select('poe', 'PoE', '¿Alimenta equipos por el cable de red?', eq.sn)}
          {f.select('redundancy', 'Redundancia', 'Cómo se respalda.', eq.red)}
          {f.select('shared', 'Compartido', '¿Se comparte con otra planta o sistema?', eq.sn)}
          {f.select('provider', 'Proveedor', 'Quién lo suministra.', eq.prov)}
          {f.select('status', 'Estado', 'Qué tan definido está.', eq.est)}
          {f.text('description', 'Descripción', 'Para qué es y qué debe cumplir.', {
            kind: 'area',
            wide: true,
          })}
          {f.text('notes', 'Notas', 'Lo que ayude a entenderlo.', { kind: 'area', wide: true })}
        </>
      )}
    />
  );
}
