import { vi } from 'vitest';

// `pdfjs-dist` necesita lienzo y trabajador reales: en jsdom la vista previa se simula (el e2e dibuja la de verdad).
vi.mock('./src/renderer/ui/pdf-pages', () => ({ renderPdfPages: () => Promise.resolve(1) }));

// jsdom usa `@napi-rs/canvas` si está instalado (llega como dependencia opcional de `pdfjs-dist`)
// y eso cambia lo que mide axe. Las pruebas corren sin lienzo, como hasta la 2.3.
if (typeof HTMLCanvasElement !== 'undefined') {
  HTMLCanvasElement.prototype.getContext = () => null;
}
