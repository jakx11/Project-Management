import { describe, expect, it } from 'vitest';
import { visibleTexts } from './visible-texts.test-utils';

// CR-13: las etiquetas retiradas en la 2.3 no vuelven a ninguna pantalla, Excel ni impresión.

const RETIRED: [string, RegExp][] = [
  // «Entregar el paquete a Operaciones» es un paquete de documentos de planta, no la pestaña retirada.
  ['Paquete', /\bPaquete\b|\b(el|del|al) paquete\b(?! a Operaciones)/],
  ['Depende de', /\bDepende de\b/],
  ['Datos que vienen del proyecto', /Datos que vienen del proyecto/i],
  ['si realiza esta eliminación', /si realiza esta eliminación/i],
  ['Fecha fin planificada', /Fecha fin planificada/i],
  ['Inicio plan', /\bInicio plan\b/i],
  ['Fin plan', /\bFin plan\b/i],
  ['Prevista', /\bPrevista\b/],
];

describe('cambios-2-3 · etiquetas retiradas (CR-13)', () => {
  const texts = visibleTexts();

  it('el recorrido encuentra los textos de los dos módulos', () => {
    expect(texts.some((t) => t.text === 'Verificación')).toBe(true);
    expect(texts.some((t) => t.file.startsWith('modules/energy-plants/'))).toBe(true);
    expect(texts.length).toBeGreaterThan(1500);
  });

  it.each(RETIRED)('nadie muestra «%s»', (_, pattern) => {
    expect(
      texts.filter((t) => pattern.test(t.text)).map((t) => `${t.file}:${String(t.line)} ${t.text}`),
    ).toEqual([]);
  });
});
