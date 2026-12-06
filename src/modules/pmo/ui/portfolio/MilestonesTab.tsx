import type { TabProps } from './tab-types';
import './MilestonesTab.css';

// TODO(T122): componente PROVISIONAL de T115 (marcador sin lógica). Lo reemplaza T122 entero; este archivo y su CSS son
// de esa tarea y de ninguna otra.
export function MilestonesTab(props: TabProps) {
  void props;
  return (
    <section className="panel" data-tab-placeholder="hitos">
      <div className="panel-h">
        <h2>Hitos y beneficios</h2>
      </div>
      <p className="mini-empty">Esta pestaña se construye en T122.</p>
    </section>
  );
}
