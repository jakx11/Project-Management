// jsdom llega sin tipos; solo lo usa `executive-print.test.ts` para dibujar el HTML ejecutivo con su guion.
declare module 'jsdom' {
  export class JSDOM {
    constructor(
      html: string,
      options?: {
        runScripts?: 'dangerously';
        pretendToBeVisual?: boolean;
        beforeParse?: (window: object) => void;
      },
    );
    window: { document: Document };
  }
}
