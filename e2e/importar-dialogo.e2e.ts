import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { buildWorkbook, sampleProject } from '../src/modules/pmo/portfolio/test-fixtures';
import { closeGracefully, launch, pulse, queueWorkbook, Sandbox } from './harness';

// Infraestructura de la importación (T227): el cuadro nativo «Importar desde Excel» está sustituido por una cola de
// rutas en el proceso principal. Base de los recorridos de T236 (AC1, AC7, AC15).

const sandbox = new Sandbox();
afterEach(() => sandbox.cleanup());

interface Response<T> {
  ok: boolean;
  value?: T;
  code?: string;
}

describe('e2e: cuadro de archivos sustituido para importar (T227)', () => {
  it('import.inspect abre el cuadro sustituido, recibe la ruta encolada y, con la cola vacía, cancela', async () => {
    const team = sandbox.make('equipo');
    const books = sandbox.make('libros');
    const file = path.join(books, 'PULSE_Importacion.xlsx');
    writeFileSync(
      file,
      await buildWorkbook({
        layout: 'original',
        projects: [sampleProject('P-010')],
        author: 'Responsable Uno',
        idRange: [1, 99],
      }),
    );
    const session = await launch({ userData: sandbox.make('perfil'), teamFolder: team });
    try {
      expect((await pulse<Response<string>>(session.page, 'setup.chooseTeamFolder')).value).toBe(team);

      await queueWorkbook(session.app, file);
      const preview = await pulse<Response<{ file: string; projects: { sourceId: string }[] }>>(
        session.page,
        'import.inspect',
        { target: null },
      );
      expect(preview.ok).toBe(true);
      expect(preview.value?.file).toBe('PULSE_Importacion.xlsx');
      expect(preview.value?.projects.map((p) => p.sourceId)).toEqual(['P-010']);
      // Ni la ruta ni la carpeta de los libros cruzan al renderer.
      expect(JSON.stringify(preview)).not.toContain(path.basename(books));

      const canceled = await pulse<Response<unknown>>(session.page, 'import.inspect', { target: null });
      expect(canceled).toEqual({ ok: true, value: { canceled: true } });
    } finally {
      await closeGracefully(session);
    }
  });
});
