import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { COPY_SCHEMA_VERSION, COPY_SCHEMAS, publishedCopyV1Schema, SECTION_SCHEMAS } from './published-copy';
import { validateSection } from './validation';

const FIXTURE = path.resolve(
  __dirname,
  '../../../../fixtures/copia-publicada-v1/ana/pmo-proyecto/P-001.json',
);
// Copia publicada antes de la lista de verificación: sin `techChecklist` ni `techForced`.
const LEGACY = JSON.parse(readFileSync(FIXTURE, 'utf8')) as {
  data: { classification: Record<string, unknown> };
};

const withClassification = (classification: unknown) => ({
  ...LEGACY,
  data: { ...LEGACY.data, classification },
});

describe('copia publicada — lista de verificación de Complejidad tecnológica', () => {
  it('una copia vieja (sin los campos nuevos) se lee con el valor manual en modo forzado y sin lista', () => {
    const parsed = publishedCopyV1Schema.safeParse(LEGACY);
    expect(parsed.success).toBe(true);
    const c = parsed.success ? parsed.data.data.classification : null;
    expect(c?.factors.techComplexity).toBe(4);
    expect(c?.techForced).toBe(true);
    expect(c?.techChecklist).toBeNull();
  });

  it('una copia vieja sin valor manual se lee en automático y sin evaluar', () => {
    const old = LEGACY.data.classification;
    const parsed = publishedCopyV1Schema.safeParse(
      withClassification({
        ...old,
        factors: { ...(old.factors as object), techComplexity: null },
      }),
    );
    const c = parsed.success ? parsed.data.data.classification : null;
    expect(c).toMatchObject({ techForced: false, techChecklist: null });
  });

  it('una copia nueva guarda y devuelve la lista y el modo tal cual', () => {
    const classification = {
      ...LEGACY.data.classification,
      techChecklist: [true, false, true, false, false, true],
      techForced: false,
    };
    const parsed = publishedCopyV1Schema.safeParse(withClassification(classification));
    expect(parsed.success && parsed.data.data.classification).toEqual(classification);
  });

  it('una copia con la lista de otra longitud no se acepta', () => {
    const bad = {
      ...LEGACY.data.classification,
      techChecklist: [true, false],
      techForced: false,
    };
    expect(publishedCopyV1Schema.safeParse(withClassification(bad)).success).toBe(false);
  });
});

describe('validación de la sección Clasificación — lista de verificación', () => {
  const ok = {
    ...LEGACY.data.classification,
    techChecklist: [false, false, false, false, false, false],
    techForced: false,
  };

  it('acepta una lista de seis casillas, vacía o sin evaluar', () => {
    expect(validateSection('classification', ok).ok).toBe(true);
    expect(validateSection('classification', { ...ok, techChecklist: null }).ok).toBe(true);
  });

  it.each([
    ['cinco casillas', [true, true, true, true, true]],
    ['siete casillas', [true, true, true, true, true, true, true]],
    ['lista vacía', []],
    ['un valor que no es sí/no', [1, 0, 1, 0, 1, 0]],
    ['un texto', '010110'],
  ])('rechaza %s con un mensaje en español, sin texto técnico', (_name, techChecklist) => {
    const result = validateSection('classification', { ...ok, techChecklist });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues).toHaveLength(1);
      expect(result.issues[0]?.field).toBe('classification.techChecklist');
      expect(result.issues[0]?.message).toBe(
        'Clasificación: la lista de verificación de Complejidad tecnológica debe tener las seis casillas, cada una en sí o no.',
      );
    }
  });

  it('rechaza un modo forzado que no es sí/no, y exige los dos campos nuevos', () => {
    expect(validateSection('classification', { ...ok, techForced: 'sí' }).ok).toBe(false);
    const withoutForced = { ...ok, techForced: undefined };
    expect(validateSection('classification', withoutForced).ok).toBe(false);
    expect(SECTION_SCHEMAS.classification.safeParse(ok).success).toBe(true);
  });
});

// T305 (pmo-cronograma): una sola tabla de versiones de la copia para todos los lectores; T326 la amplía a {1, 2}.
describe('COPY_SCHEMAS', () => {
  // Sin fijar la lista exacta de versiones (que T326 amplía): lee la versión que escribe, sigue leyendo la v1 y no
  // anuncia versiones futuras.
  it('lee la versión actual y la v1 (con el esquema v1), y ninguna posterior a la actual', () => {
    expect(COPY_SCHEMAS[COPY_SCHEMA_VERSION]).toBeDefined();
    expect(COPY_SCHEMAS[1]).toBe(publishedCopyV1Schema);
    for (const key of Object.keys(COPY_SCHEMAS)) {
      const version = Number(key);
      expect(Number.isInteger(version) && version >= 1 && version <= COPY_SCHEMA_VERSION).toBe(true);
    }
  });

  it('la tabla valida la copia de ejemplo v1 como el esquema v1', () => {
    expect(COPY_SCHEMAS[1]?.safeParse(JSON.parse(readFileSync(FIXTURE, 'utf8'))).success).toBe(true);
  });
});
