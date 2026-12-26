// jsdom usa `@napi-rs/canvas` si está instalado (llega como dependencia opcional de `pdfjs-dist`)
// y eso cambia lo que mide axe. Las pruebas corren sin lienzo, como hasta la 2.3.
if (typeof HTMLCanvasElement !== 'undefined') {
  HTMLCanvasElement.prototype.getContext = () => null;
}
