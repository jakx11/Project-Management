import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// Guardia rápida de contraste (WCAG 2.2 AA; principio 19 de la constitución). jsdom no calcula estilos y por eso las
// pruebas de componente apagan `color-contrast`: aquí se leen los tokens reales del CSS y se miden los pares
// documentados en los dos temas. La guardia en la pantalla pintada vive en e2e/contraste.ts (axe en Electron).
// Texto ≥ 4,5:1; indicadores sin texto (barras del Gantt, marcas) ≥ 3:1.

const css = (file: string): string => readFileSync(path.resolve(import.meta.dirname, file), 'utf8');
const PULSE = css('pulse.css');

type Rgb = [number, number, number];
type Tokens = Record<string, string>;

/** Declaraciones `--token: valor;` de un bloque que empieza en `selector`. */
function declarations(source: string, selectorStart: string): Tokens {
  const open = source.indexOf(selectorStart);
  if (open < 0) throw new Error(`no hay bloque «${selectorStart}» en el CSS`);
  const body = source.slice(source.indexOf('{', open) + 1, source.indexOf('}', open));
  const out: Tokens = {};
  for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[m[1] ?? ''] = (m[2] ?? '').trim();
  return out;
}

// El tema claro hereda de `:root` (que es el oscuro) lo que no redefine; por eso se superpone.
const dark = declarations(PULSE, ":root,\n:root[data-theme='dark']");
const light = { ...dark, ...declarations(PULSE, ":root[data-theme='light'] {") };
const THEMES: Record<'dark' | 'light', Tokens> = { dark, light };

function parse(value: string): Rgb {
  const hex = /^#([0-9a-f]{6})$/i.exec(value);
  if (hex !== null) {
    const n = parseInt(hex[1] ?? '', 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  throw new Error(`color no medible: «${value}»`);
}

/** Valor del token como color, siguiendo `var(--otro)`. */
function color(tokens: Tokens, name: string): Rgb {
  let value = tokens[name];
  for (let i = 0; i < 5 && value !== undefined && value.startsWith('var('); i += 1)
    value = tokens[/var\((--[\w-]+)\)/.exec(value)?.[1] ?? ''];
  if (value === undefined) throw new Error(`falta el token ${name}`);
  return parse(value);
}

const luminance = ([r, g, b]: Rgb): number => {
  const lin = (c: number): number => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};

export function ratio(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

/** `fg` con opacidad `alpha` sobre `bg` (lo que hace `color-mix(in srgb, fg N%, transparent)` al pintarse). */
const over = (fg: Rgb, bg: Rgb, alpha: number): Rgb =>
  [0, 1, 2].map((i) => (fg[i] ?? 0) * alpha + (bg[i] ?? 0) * (1 - alpha)) as Rgb;

/** El porcentaje del tinte de la píldora, leído del CSS (si alguien lo sube, la medida lo sigue). */
const pillTint =
  Number(/\.pill \{[^}]*background: color-mix\(in srgb, var\(--c\) (\d+)%/.exec(PULSE)?.[1] ?? 'NaN') / 100;

/** Sobre qué se mezcla el tinte de la píldora, leído del CSS: `transparent` (deja ver la fila) o un token opaco. */
const pillBase =
  /\.pill \{[^}]*background: color-mix\(in srgb, var\(--c\) \d+%, (transparent|var\(--[\w-]+\))\);/.exec(
    PULSE,
  )?.[1] ?? '';

/** Fondo real de la píldora de color `c` puesta sobre `under` en el tema `t`. */
const pillBg = (t: Tokens, c: Rgb, under: Rgb): Rgb => {
  if (pillBase === 'transparent') return over(c, under, pillTint);
  const token = /^var\((--[\w-]+)\)$/.exec(pillBase)?.[1];
  if (token === undefined) throw new Error(`fondo de la píldora no reconocido: ${pillBase}`);
  return over(c, color(t, token), pillTint);
};

interface Pair {
  what: string;
  min: number;
  fg: Rgb;
  bg: Rgb;
}

/** Pares que no llegan a su mínimo. Es lo que mira la prueba y lo que se auto-comprueba abajo. */
const failing = (pairs: Pair[]): string[] =>
  pairs
    .map((p) => ({ ...p, got: ratio(p.fg, p.bg) }))
    .filter((p) => p.got < p.min)
    .map((p) => `${p.what}: ${p.got.toFixed(2)}:1 < ${String(p.min)}:1`);

function pairsFor(t: Tokens): Pair[] {
  const pairs: Pair[] = [];
  const layers = ['ground', 'surface', 'raised', 'active'] as const;
  for (const layer of layers) {
    const bg = color(t, `--${layer}`);
    for (const fg of ['text', 'muted', 'faint', 'accent-text'] as const)
      pairs.push({ what: `${fg} sobre ${layer}`, min: 4.5, fg: color(t, `--${fg}`), bg });
  }
  pairs.push({
    what: 'on-accent sobre accent (botón primario)',
    min: 4.5,
    fg: color(t, '--on-accent'),
    bg: color(t, '--accent'),
  });
  pairs.push({
    what: 'accent-text sobre accent-soft (píldora de gobierno)',
    min: 4.5,
    fg: color(t, '--accent-text'),
    bg: color(t, '--accent-soft'),
  });
  pairs.push({
    what: 'sb-ink sobre sb-bg',
    min: 4.5,
    fg: color(t, '--sb-ink'),
    bg: color(t, '--sb-bg'),
  });
  pairs.push({
    what: 'sb-muted sobre sb-bg',
    min: 4.5,
    fg: color(t, '--sb-muted'),
    bg: color(t, '--sb-bg'),
  });
  pairs.push({
    what: 'sb-act-ink sobre sb-act-bg',
    min: 4.5,
    fg: color(t, '--sb-act-ink'),
    bg: color(t, '--sb-act-bg'),
  });
  // Píldoras de estado: texto del color de estado sobre su tinte, encima de cualquier capa.
  for (const status of ['good', 'warn', 'crit', 'muted'] as const) {
    const c = color(t, `--${status}`);
    const label = status === 'muted' ? 'neutral' : status;
    // `active` solo es el fondo del botón pulsado y del esqueleto de carga: ninguna píldora se apoya en él.
    for (const layer of ['ground', 'surface', 'raised'] as const) {
      const base = color(t, `--${layer}`);
      pairs.push({
        what: `píldora ${label} sobre ${layer}`,
        min: 4.5,
        fg: c,
        bg: pillBg(t, c, base),
      });
    }
    // Filas pares de `table.data` (zebra): `wash` al 55 % sobre `surface`; es donde cae la píldora de las tablas.
    const wash = /^rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)$/.exec(t['--wash'] ?? '');
    if (wash === null) throw new Error('--wash ya no es rgb(r g b / a)');
    const zebra = over(
      [Number(wash[1]), Number(wash[2]), Number(wash[3])],
      color(t, '--surface'),
      Number(wash[4]) * 0.55,
    );
    pairs.push({
      what: `píldora ${label} en fila par de tabla`,
      min: 4.5,
      fg: c,
      bg: pillBg(t, c, zebra),
    });
    // Fila elegida (p. ej. el riesgo seleccionado en el Tablero): fondo `accent-soft`.
    pairs.push({
      what: `píldora ${label} en fila elegida (accent-soft)`,
      min: 4.5,
      fg: c,
      bg: pillBg(t, c, color(t, '--accent-soft')),
    });
    // La píldora de la barra lateral lleva fondo sólido `surface`.
    pairs.push({ what: `píldora ${label} en la barra`, min: 4.5, fg: c, bg: color(t, '--surface') });
    // Gantt y marcas: el relleno de la barra es un indicador sin texto (≥ 3:1 contra el lienzo).
    for (const layer of ['surface', 'raised'] as const)
      pairs.push({ what: `barra Gantt ${label} sobre ${layer}`, min: 3, fg: c, bg: color(t, `--${layer}`) });
  }
  for (const layer of ['surface', 'raised'] as const)
    pairs.push({
      what: `marca de hoy / eje (accent-text) sobre ${layer}`,
      min: 3,
      fg: color(t, '--accent-text'),
      bg: color(t, `--${layer}`),
    });
  // El hito del Gantt (rombo `text`) y la línea base (borde `faint`).
  pairs.push({
    what: 'hito (text) sobre surface',
    min: 3,
    fg: color(t, '--text'),
    bg: color(t, '--surface'),
  });
  pairs.push({
    what: 'línea base (faint) sobre surface',
    min: 3,
    fg: color(t, '--faint'),
    bg: color(t, '--surface'),
  });
  // Rediseño «sala de control»: tramos del pulso (indicadores sin texto, ≥ 3:1 contra la capa donde se pintan).
  for (const layer of ['ground', 'surface', 'raised'] as const)
    for (const token of ['pulse-calm', 'pulse-ahead'] as const)
      pairs.push({
        what: `pulso ${token} sobre ${layer}`,
        min: 3,
        fg: color(t, `--${token}`),
        bg: color(t, `--${layer}`),
      });
  // Marca del logo (provisional, sin placa blanca): borde fino de la placa y placa sobre el lienzo.
  pairs.push({
    what: 'borde de la placa del logo sobre su fondo',
    min: 3,
    fg: color(t, '--logo-line'),
    bg: color(t, '--logo-plate'),
  });
  // El logo (PNG transparente; «CMI» en gris ≈ #505050). En oscuro se invierte con `filter` (gris → #afafaf, naranja a
  // naranja claro) sobre la placa del color de superficie; en claro va tal cual sobre la placa clara.
  const inverted = t === dark;
  pairs.push({
    what: inverted ? 'logo invertido sobre la placa (oscuro)' : 'logo sobre la placa (claro)',
    min: 4.5,
    fg: inverted ? [0xaf, 0xaf, 0xaf] : [0x50, 0x50, 0x50],
    bg: color(t, '--logo-plate'),
  });
  return pairs;
}

describe('contraste de los tokens (WCAG 2.2 AA)', () => {
  it('lee el tinte de la píldora del CSS', () => {
    expect(pillTint).toBeGreaterThan(0);
    expect(pillTint).toBeLessThan(0.5);
    // Decisión 2026-12-10: tinte opaco sobre `surface`. Volver a `transparent` hace fallar los pares de filas elegidas.
    expect(pillBase).toBe('var(--surface)');
  });

  for (const [name, tokens] of Object.entries(THEMES))
    it(`tema ${name}: texto ≥ 4,5:1 e indicadores ≥ 3:1 en cada par documentado`, () => {
      expect(failing(pairsFor(tokens))).toEqual([]);
    });

  describe('auto-comprobación: la guardia sí falla con un par malo', () => {
    it('mide la razón de referencia de WCAG', () => {
      expect(ratio([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 5);
      expect(ratio([0x76, 0x76, 0x76], [255, 255, 255])).toBeCloseTo(4.54, 2);
      expect(ratio([0x77, 0x77, 0x77], [255, 255, 255])).toBeCloseTo(4.48, 2);
    });

    it('señala un texto de píldora a ~2:1 y un indicador a ~2:1', () => {
      const bad = failing([
        { what: 'píldora gris claro', min: 4.5, fg: parse('#9a9a9a'), bg: parse('#ffffff') },
        { what: 'barra tenue', min: 3, fg: parse('#c0c0c0'), bg: parse('#ffffff') },
        { what: 'bueno', min: 4.5, fg: parse('#000000'), bg: parse('#ffffff') },
      ]);
      expect(bad).toHaveLength(2);
      expect(bad[0]).toMatch(/^píldora gris claro: 2\.8\d:1 < 4\.5:1$/);
    });

    it('un token de estado bajado a ~2:1 haría fallar el tema', () => {
      const weak: Tokens = { ...light, '--warn': '#d9a24a' };
      expect(failing(pairsFor(weak)).some((f) => f.includes('píldora warn'))).toBe(true);
    });
  });

  describe('logo sin placa blanca en oscuro (AC8)', () => {
    it('la placa usa el token del color de superficie y el logo se invierte solo en oscuro', () => {
      expect(PULSE).toMatch(/\.plate \{[^}]*background: var\(--logo-plate\)/);
      expect(PULSE).toMatch(/\.plate \{[^}]*border: 1px solid var\(--logo-line\)/);
      expect(PULSE).toMatch(/:root:not\(\[data-theme='light'\]\) \.plate img \{[^}]*filter: invert\(1\)/);
      expect(PULSE).not.toMatch(/\.plate \{[^}]*var\(--plate\)/);
    });
    it('en oscuro la placa no es blanca', () => {
      expect(color(dark, '--logo-plate')).not.toEqual([255, 255, 255]);
      expect(ratio(color(dark, '--logo-plate'), color(dark, '--surface'))).toBeLessThan(1.1);
    });
  });
});
