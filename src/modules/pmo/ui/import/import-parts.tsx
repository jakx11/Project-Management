import type { ProjectState } from '../../../../renderer/api';
import type { Glyph } from '../../../../renderer/ui/icons';
import { Pill, type Tone } from '../../../../renderer/ui/Pill';
import { STATE_LABELS } from '../../import/reasons';

// Piezas compartidas por la lista, el detalle y la pantalla de la importación (boceto pmo-importacion, D6).

const STATE_UI: Record<ProjectState, [Tone, Glyph]> = {
  new: ['acc', 'plus'],
  exists: ['warn', 'warn'],
  conflict: ['warn', 'warn'],
  invalid: ['crit', 'crit'],
  upToDate: ['neutral', 'wait'],
};

/** Estado de un proyecto del libro: texto de G1 §5 + glifo (+, !, ✕, ○), nunca solo color. */
export function StatePill({ state }: { state: ProjectState }) {
  const [tone, icon] = STATE_UI[state];
  return (
    <Pill tone={tone} icon={icon}>
      {STATE_LABELS[state]}
    </Pill>
  );
}

/** Un título de cabecera partido en la parte normal y la parte naranja (la última palabra). */
export function splitLast(text: string): { lead: string; accent: string } {
  const at = text.lastIndexOf(' ') + 1;
  return { lead: text.slice(0, at), accent: text.slice(at) };
}
