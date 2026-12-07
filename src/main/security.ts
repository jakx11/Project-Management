import type { WebPreferences } from 'electron';

/**
 * Política de contenido de la app empaquetada (constitución 17, CA-31): solo recursos propios, ninguna red,
 * nada de código evaluado ni en línea. Las fuentes y los estilos vienen del paquete.
 */
export const PRODUCTION_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "font-src 'self'",
  "img-src 'self' data:",
  "connect-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

/** Opciones de la ventana: la interfaz no toca Node ni disco; solo habla con el preload (constitución 16). */
export function secureWebPreferences(preloadPath: string): WebPreferences {
  return {
    preload: preloadPath,
    contextIsolation: true,
    sandbox: true,
    nodeIntegration: false,
    nodeIntegrationInWorker: false,
    nodeIntegrationInSubFrames: false,
    webSecurity: true,
    allowRunningInsecureContent: false,
    webviewTag: false,
    spellcheck: false,
  };
}

/** Inserta la CSP como `<meta>` al inicio del `<head>` (la app carga por `file://`, sin cabeceras HTTP). */
export function injectCspMeta(html: string): string {
  const meta = `<meta http-equiv="Content-Security-Policy" content="${PRODUCTION_CSP}" />`;
  const head = /<head(\s[^>]*)?>/i;
  if (!head.test(html)) {
    // Falla el build en vez de empaquetar una interfaz sin CSP.
    throw new Error('El HTML de la interfaz no tiene <head>: no se puede insertar la CSP.');
  }
  return html.replace(head, (tag) => `${tag}\n    ${meta}`);
}

const withoutHash = (url: string): string => url.split('#')[0] ?? url;

/** La ventana nunca navega fuera de su propia página; solo se permiten cambios de ancla. */
export function shouldBlockNavigation(targetUrl: string, currentUrl: string): boolean {
  return withoutHash(targetUrl) !== withoutHash(currentUrl);
}

/** Solo la página de la propia ventana puede llamar a `window.pulse` (constitución 16). */
export function isTrustedSender(senderUrl: string | undefined, appUrl: string): boolean {
  return senderUrl !== undefined && senderUrl !== '' && !shouldBlockNavigation(senderUrl, appUrl);
}
