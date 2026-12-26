import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { EXTRA_TEXTS, INSTRUCTION_LINES } from './texts-extra';

// T448 (seguimiento) · los textos aprobados que no vienen del apéndice del boceto viven aquí, en un solo lugar.
describe('textos aprobados fuera del apéndice', () => {
  it('los cuatro textos de la interfaz son los aprobados', () => {
    expect(EXTRA_TEXTS.exportFailed).toBe('No se pudo exportar la transferencia. Vuelve a intentarlo.');
    expect(EXTRA_TEXTS.pdfSaved).toBe('PDF guardado.');
    expect(EXTRA_TEXTS.exportChangesNothing).toBe('Exportar no cambia nada en la app.');
    expect(EXTRA_TEXTS.noOpenPunch).toBe('Sin pendientes abiertos.');
  });

  it('la hoja Instrucciones empieza por el título y es solo texto', () => {
    expect(INSTRUCTION_LINES[0]).toBe('PULSE — Libro de transferencia y cierre');
    expect(INSTRUCTION_LINES.length).toBeGreaterThan(5);
    expect(INSTRUCTION_LINES.every((l) => typeof l === 'string' && !l.startsWith('='))).toBe(true);
  });

  it('la hoja Instrucciones no cambia: 8 filas y la misma huella que el texto aprobado (borrar, mover o editar una línea la rompe)', () => {
    expect(INSTRUCTION_LINES).toHaveLength(8);
    const hash = createHash('sha256').update(INSTRUCTION_LINES.join('\n')).digest('hex');
    expect(hash).toBe('db6b42f06c88698db7923db7fa7a14b97becc8a83f8f5d906ed357c8473b6677');
  });
});
