import type { TabProps } from './tab-types';
import './RisksTab.css';

// TODO(T121): componente PROVISIONAL de T115 (marcador sin lógica). Lo reemplaza T121 entero; este archivo y su CSS son
// de esa tarea y de ninguna otra.
export function RisksTab(props: TabProps) {
  void props;
  return (
    <section className="panel" data-tab-placeholder="riesgos">
      <div className="panel-h">
        <h2>Riesgos</h2>
      </div>
      <p className="mini-empty">Esta pestaña se construye en T121.</p>
    </section>
  );
}
