import { describe, expect, it } from 'vitest';
import type { ProjectContent } from '../portfolio/model';
import { createImportSession, SESSION_TTL_MS } from './session';

// Ranura de la importación (T216, plan pmo-importacion §2, §3.1 y §4.4): una sola, en memoria, con token aleatorio
// y caducidad de 15 min. Reloj y generador de tokens falsos.

const content = [{ projectId: 'P-001' }] as unknown as ProjectContent[];
const input = { mode: 'create' as const, fileName: 'libro.xlsx', content, revision: 3 };

function setup(start = 1_000_000) {
  let clock = start;
  let n = 0;
  const tokens: string[] = [];
  const session = createImportSession({
    now: () => clock,
    newToken: () => {
      const token = `tok-${String(++n)}-0123456789abcdef`;
      tokens.push(token);
      return token;
    },
  });
  return { session, tokens, advance: (ms: number) => (clock += ms), set: (ms: number) => (clock = ms) };
}

describe('ImportSession — ranura y token (T216)', () => {
  it('AC6: abrir guarda el contenido, la revisión, el modo y caduca a los 15 min; responde solo el token', () => {
    const { session, tokens } = setup();
    const token = session.open(input);
    expect(token).toBe(tokens[0]);
    expect(SESSION_TTL_MS).toBe(15 * 60 * 1000);
    expect(session.get(token)).toEqual({
      token,
      mode: 'create',
      fileName: 'libro.xlsx',
      content,
      revision: 3,
      expiresAt: 1_000_000 + SESSION_TTL_MS,
    });
  });

  it('AC12: leerla no la consume: dos get(token) seguidos devuelven la misma ranura («Importar los demás»)', () => {
    const { session } = setup();
    const token = session.open(input);
    const first = session.get(token);
    expect(first).not.toBeNull();
    expect(session.get(token)).toEqual(first);
  });

  it('AC11: un token ajeno, vacío o de otra forma no existe (null → PreviewExpired)', () => {
    const { session } = setup();
    const token = session.open(input);
    expect(session.get('tok-9-0123456789abcdef')).toBeNull();
    expect(session.get('')).toBeNull();
    expect(session.get(token.toUpperCase())).toBeNull();
    expect(session.get(`${token} `)).toBeNull();
    expect(session.get(token.slice(0, -1))).toBeNull();
    expect(session.get(token)).not.toBeNull();
  });

  it('caduca a los 15 min exactos y una ranura caducada no vuelve aunque el reloj retroceda', () => {
    const { session, advance, set } = setup();
    const token = session.open(input);
    advance(SESSION_TTL_MS - 1);
    expect(session.get(token)).not.toBeNull();
    advance(1);
    expect(session.get(token)).toBeNull();
    set(1_000_000);
    expect(session.get(token)).toBeNull();
  });

  it('un reloj que retrocede antes de la apertura invalida la ranura (no alarga la vida del token)', () => {
    const { session, set } = setup();
    const token = session.open(input);
    set(1_000_000 - 1);
    expect(session.get(token)).toBeNull();
  });

  it('un inspect nuevo reemplaza la ranura anterior: el token viejo ya no existe', () => {
    const { session } = setup();
    const old = session.open(input);
    const fresh = session.open({ ...input, fileName: 'otro.xlsx', revision: 4 });
    expect(fresh).not.toBe(old);
    expect(session.get(old)).toBeNull();
    expect(session.get(fresh)?.fileName).toBe('otro.xlsx');
    expect(session.get(fresh)?.revision).toBe(4);
  });

  it('tras clear() el token ya no existe; clear sin ranura no falla', () => {
    const { session } = setup();
    session.clear();
    const token = session.open(input);
    session.clear();
    expect(session.get(token)).toBeNull();
  });

  it('un generador que devuelve un token vacío no deja una ranura que se abra con él', () => {
    const empty = createImportSession({ now: () => 0, newToken: () => '' });
    expect(() => empty.open(input)).toThrow();
    expect(empty.get('')).toBeNull();
  });

  // Que nada de la ranura cruce el IPC (principios 16 y 4c) no se puede probar aquí: lo garantiza el contrato de T225
  // y T226 (ninguna respuesta lleva el contenido del libro). Aquí se fija que la ranura es una copia propia.
  it('open guarda una copia: cambiar después el contenido o el modo que se le pasó no cambia la ranura', () => {
    const { session } = setup();
    const mine = [{ projectId: 'P-001' }] as unknown as ProjectContent[];
    const mode = { complete: 'P-001' };
    const token = session.open({ ...input, mode, content: mine });
    (mine[0] as unknown as { projectId: string }).projectId = 'P-999';
    mode.complete = 'P-999';
    expect(session.get(token)?.content).toEqual([{ projectId: 'P-001' }]);
    expect(session.get(token)?.mode).toEqual({ complete: 'P-001' });
  });

  it('la ranura que se entrega no permite cambiar la guardada (el renderer nunca la toca, y el servicio tampoco por error)', () => {
    const { session } = setup();
    const token = session.open(input);
    const slot = session.get(token);
    expect(slot).not.toBeNull();
    expect(() => {
      (slot as { revision: number }).revision = 99;
    }).toThrow();
    expect(session.get(token)?.revision).toBe(3);
  });
});

describe('ImportSession genérica (T340, plan pmo-cronograma §3.5)', () => {
  it('CR-34: dos ranuras con contenido de otro tipo no se pisan; cada token solo abre la suya', () => {
    let n = 0;
    const deps = { now: () => 1_000_000, newToken: () => `tok-${String(++n)}-0123456789abcdef` };
    const portfolio = createImportSession<ProjectContent[]>(deps);
    const schedule = createImportSession<{ projectId: string }>(deps);
    const a = portfolio.open(input);
    const b = schedule.open({
      mode: { complete: 'P-001' },
      fileName: 'c.xlsx',
      content: { projectId: 'P-001' },
      revision: 7,
    });
    expect(portfolio.get(a)?.content).toEqual(content);
    expect(schedule.get(b)?.content).toEqual({ projectId: 'P-001' });
    expect(schedule.get(a)).toBeNull();
    expect(portfolio.get(b)).toBeNull();
    schedule.clear();
    expect(portfolio.get(a)).not.toBeNull();
  });
});
