import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// Rediseño «sala de control» en el Tablero: reglas de estilo que jsdom no calcula, leídas del CSS real.
const css = (f: string) => readFileSync(path.resolve(import.meta.dirname, f), 'utf8');

describe('Tablero: estilo', () => {
  it('los filtros son una franja compacta, sin tarjeta con borde y esquinas', () => {
    const fbar = /\n\.fbar \{([^}]*)\}/.exec(css('PortfolioScreen.css'))?.[1] ?? '';
    expect(fbar).not.toMatch(/background/);
    expect(fbar).not.toMatch(/border-radius/);
    expect(fbar).toMatch(/border-bottom: 1px solid var\(--rule\)/);
  });

  it('ya no quedan las tarjetas de seis indicadores ni la barra apilada de salud', () => {
    const all = css('PortfolioTab.css') + css('PortfolioPrint.css');
    expect(all).not.toMatch(/ptab-k6/);
    expect(all).not.toMatch(/ptab-stack3/);
  });

  it('las marcas del recorrido usan solo tokens (sin colores sueltos)', () => {
    const marks =
      css('PortfolioTab.css').split('/* Columnas Diferencia y Recorrido')[1]?.split('/* Tabla:')[0] ?? '';
    expect(marks).not.toMatch(/#[0-9a-f]{3,6}\b/i);
    expect(marks).toMatch(/var\(--pulse-calm\)/);
  });
});
