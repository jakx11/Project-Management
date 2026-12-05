import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  injectCspMeta,
  isTrustedSender,
  PRODUCTION_CSP,
  secureWebPreferences,
  shouldBlockNavigation,
} from './security';

const directives = (csp: string): Map<string, string[]> =>
  new Map(
    csp
      .split(';')
      .map((d) => d.trim())
      .filter(Boolean)
      .map((d) => {
        const [name = '', ...values] = d.split(/\s+/);
        return [name, values];
      }),
  );

describe('ventana segura (constitución 16)', () => {
  it('aísla la interfaz: contextIsolation, sandbox, sin Node y con el preload indicado', () => {
    const prefs = secureWebPreferences('C:\\app\\preload.cjs');
    expect(prefs).toEqual({
      preload: 'C:\\app\\preload.cjs',
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      nodeIntegrationInWorker: false,
      nodeIntegrationInSubFrames: false,
      webSecurity: true,
      allowRunningInsecureContent: false,
      webviewTag: false,
      spellcheck: false,
    });
  });

  it('bloquea navegar fuera de la página de la app y permite recargarla', () => {
    const app = 'file:///C:/app/renderer/main_window/index.html';
    expect(shouldBlockNavigation('https://example.com/', app)).toBe(true);
    expect(shouldBlockNavigation('file:///C:/Windows/system.ini', app)).toBe(true);
    expect(shouldBlockNavigation('http://localhost:5173/otra', 'http://localhost:5173/')).toBe(true);
    expect(shouldBlockNavigation(app, app)).toBe(false);
    expect(shouldBlockNavigation(`${app}#seccion`, app)).toBe(false);
  });
});

describe('CSP sin orígenes remotos (constitución 17, CA-31)', () => {
  const csp = directives(PRODUCTION_CSP);

  it('solo permite recursos de la propia app', () => {
    expect(csp.get('default-src')).toEqual(["'self'"]);
    expect(csp.get('script-src')).toEqual(["'self'"]);
    expect(csp.get('style-src')).toEqual(["'self'"]);
    expect(csp.get('font-src')).toEqual(["'self'"]);
    expect(csp.get('img-src')).toEqual(["'self'", 'data:']);
    expect(csp.get('connect-src')).toEqual(["'none'"]);
    expect(csp.get('object-src')).toEqual(["'none'"]);
    expect(csp.get('base-uri')).toEqual(["'none'"]);
    expect(csp.get('form-action')).toEqual(["'none'"]);
  });

  it('no contiene comodines, esquemas de red ni evaluación de código', () => {
    expect(PRODUCTION_CSP).not.toMatch(/https?:|wss?:|\*|'unsafe-eval'|'unsafe-inline'/);
  });

  it('se inserta como meta en el <head> del HTML de la interfaz', () => {
    const html = '<!doctype html><html><head><meta charset="UTF-8" /></head><body></body></html>';
    const out = injectCspMeta(html);
    expect(out).toContain(`<meta http-equiv="Content-Security-Policy" content="${PRODUCTION_CSP}" />`);
    expect(out.indexOf('Content-Security-Policy')).toBeLessThan(out.indexOf('</head>'));
  });

  it('también inserta la CSP si el <head> lleva atributos', () => {
    const out = injectCspMeta('<html><HEAD data-x="1"><title>x</title></HEAD></html>');
    expect(out).toMatch(/<HEAD data-x="1">\s*<meta http-equiv="Content-Security-Policy"/);
  });

  it('falla en vez de devolver un HTML sin CSP si no hay <head>', () => {
    expect(() => injectCspMeta('<html><body></body></html>')).toThrow(/no tiene <head>/);
  });
});

describe('fuentes Plex dentro del paquete (CA-31, DESIGN.md)', () => {
  it('la interfaz importa Plex Sans 400/500/600 y Plex Mono 400 desde el paquete local', () => {
    const fonts = readFileSync(path.join(__dirname, '../renderer/fonts.ts'), 'utf8');
    for (const weight of [400, 500, 600]) {
      expect(fonts).toContain(`@fontsource/ibm-plex-sans/latin-${weight}.css`);
    }
    expect(fonts).toContain('@fontsource/ibm-plex-mono/latin-400.css');
    expect(fonts).not.toMatch(/https?:\/\//);
  });
});

describe('quién puede llamar a window.pulse (constitución 16)', () => {
  const app = 'file:///C:/app/renderer/main_window/index.html';

  it('la página de la ventana, con o sin ancla', () => {
    expect(isTrustedSender(app, app)).toBe(true);
    expect(isTrustedSender(app + '#/proyecto/P-001', app)).toBe(true);
  });

  it('otra página, un iframe sin URL o un remitente desconocido: no', () => {
    expect(isTrustedSender('https://example.com/', app)).toBe(false);
    expect(isTrustedSender('file:///C:/otra.html', app)).toBe(false);
    expect(isTrustedSender('', app)).toBe(false);
    expect(isTrustedSender(undefined, app)).toBe(false);
  });
});
