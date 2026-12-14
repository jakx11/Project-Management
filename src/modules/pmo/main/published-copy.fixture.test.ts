import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readTeamFolder } from '../../../shared/team-folder/read';
import { COPY_MODULE, COPY_SCHEMAS } from './published-copy';
import { BROKEN, FIXTURES_ROOT, V3_DIR, v3Fixtures } from './test-copy-v3';

// Ejemplos versionados de la copia publicada v3 (plan pmo-transferencia-cierre T420, CT-18, CT-25). Para regenerarlos
// (solo si cambia `v3Fixtures`):
//   PULSE_REGENERATE_FIXTURES=1 npx vitest run src/modules/pmo/main/published-copy.fixture.test.ts

describe('ejemplos fixtures/copia-publicada-v3/', () => {
  it.runIf(process.env.PULSE_REGENERATE_FIXTURES === '1')('regenera los ejemplos', () => {
    mkdirSync(V3_DIR, { recursive: true });
    for (const [file, text] of Object.entries(v3Fixtures())) writeFileSync(path.join(V3_DIR, file), text);
  });

  it('son exactamente lo que genera `v3Fixtures`: ninguno desfasado ni a mano', () => {
    const expected = v3Fixtures();
    expect(readdirSync(V3_DIR).sort()).toEqual(Object.keys(expected).sort());
    for (const [file, text] of Object.entries(expected))
      expect(readFileSync(path.join(V3_DIR, file), 'utf8'), file).toBe(text);
  });

  it('la carpeta se lee como la lee la app: todas las copias, ninguna con problema de archivo', () => {
    const read = readTeamFolder(path.join(FIXTURES_ROOT, 'copia-publicada-v3'), {
      module: COPY_MODULE,
      schemas: COPY_SCHEMAS,
    });
    expect(read.problems).toEqual([]);
    expect(read.copies.map((c) => c.copy.meta.projectId)).toEqual([
      'P-001',
      ...BROKEN.map(([id]) => id),
      'P-007',
    ]);
    const issues = read.copies.map((c) => c.copy.transferIssue !== null);
    expect(issues).toEqual([false, true, true, true, true, true, false]);
  });
});
