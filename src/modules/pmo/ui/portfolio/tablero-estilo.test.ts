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

  it('etiquetas de filtros y encabezados de tabla sin mayúsculas sostenidas ni línea naranja (solo el Tablero)', () => {
    const all = css('PortfolioScreen.css');
    const th = /\.portfolio table\.data th \{([^}]*)\}/g;
    const rules = [...all.matchAll(th)].map((m) => m[1] ?? '').join('\n');
    expect(rules).toMatch(/text-transform: none/);
    expect(rules).toMatch(/border-bottom: 1px solid var\(--border\)/);
    expect(rules).not.toMatch(/var\(--accent\)/);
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

  describe('PDF del Tablero (hoja impresa)', () => {
    const print = css('PortfolioPrint.css');
    const inPrint = print.slice(print.indexOf('@media print'));

    it('es A4 horizontal y siempre en tema claro', () => {
      expect(print).toMatch(/size: A4 landscape/);
      expect(inPrint).toMatch(/color-scheme: light/);
    });

    it('el encabezado de la hoja lleva una línea fina, no la línea naranja gruesa', () => {
      const head = /\.print-head \{([^}]*)\}/.exec(inPrint)?.[1] ?? '';
      expect(head).toMatch(/border-bottom: 1px solid var\(--border\)/);
      expect(head).not.toMatch(/var\(--accent\)/);
    });

    it('la franja de instrumentos cabe en una fila y no se parte entre páginas', () => {
      const strip = /\.strip \{([^}]*)\}/.exec(inPrint)?.[1] ?? '';
      expect(strip).toMatch(/break-inside: avoid/);
      expect(strip).toMatch(/grid-template-columns: 1\.4fr repeat\(5, minmax\(0, 1fr\)\)/);
    });

    it('el recorrido se imprime con color exacto y la forma de la salud no depende del color', () => {
      expect(inPrint).toMatch(/\.route-marks i \{[^}]*print-color-adjust: exact/);
    });
  });
});
