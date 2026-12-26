/// <reference types="vite/client" />
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

// Dibuja las páginas de un PDF en la ventana (spec cambios-2-4, CR-09). `pdfjs-dist` corre bajo la política de
// contenido de siempre: el trabajador sale del paquete y el documento llega en memoria, sin red ni código evaluado.

/** Puntos de PDF por píxel: nítido al ancho del diálogo sin gastar memoria de más. */
const SCALE = 1.5;

/** Agrega un lienzo por página a `container`; devuelve cuántas son. `alive` corta si el diálogo se cerró. */
export async function renderPdfPages(
  data: Uint8Array,
  container: HTMLElement,
  alive: () => boolean,
): Promise<number> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  // Una copia: pdfjs se queda con el búfer que recibe.
  const task = pdfjs.getDocument({ data: data.slice() });
  try {
    const doc = await task.promise;
    for (let n = 1; n <= doc.numPages && alive(); n += 1) {
      const page = await doc.getPage(n);
      const viewport = page.getViewport({ scale: SCALE });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', `Página ${String(n)} de ${String(doc.numPages)}`);
      await page.render({ canvas, viewport }).promise;
      if (alive()) container.append(canvas);
    }
    return doc.numPages;
  } finally {
    await task.destroy();
  }
}
