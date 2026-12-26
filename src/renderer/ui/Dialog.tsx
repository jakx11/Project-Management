import { useEffect, useId, useRef, type ReactNode } from 'react';

/** Diálogo modal (DESIGN.md): lo único con sombra; foco en el primer campo, Escape cierra y el foco vuelve al botón. */
export function Dialog({
  title,
  onClose,
  children,
  foot,
  wide = false,
  className,
  describedBy,
}: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  foot: ReactNode;
  wide?: boolean;
  /** Clase extra del cuadro (p. ej. el editor ancho del cronograma). */
  className?: string;
  /** Id del texto que describe el diálogo (confirmaciones). */
  describedBy?: string;
}) {
  const titleId = useId();
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    // El primer campo aunque un botón vaya antes (la salida «Importar desde Excel» de «Nuevo proyecto», D1).
    const first =
      box.current?.querySelector<HTMLElement>('[autofocus]') ??
      box.current?.querySelector<HTMLElement>('input, select, textarea') ??
      box.current?.querySelector<HTMLElement>('button');
    first?.focus();
    return () => opener?.focus();
  }, []);

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      close.current();
      return;
    }
    if (event.key !== 'Tab' || box.current === null) return;
    const items = [
      ...box.current.querySelectorAll<HTMLElement>(
        'input, select, textarea, button, a[href], [tabindex="0"]',
      ),
    ].filter((el) => !el.hasAttribute('disabled'));
    const firstEl = items[0];
    const lastEl = items[items.length - 1];
    if (firstEl === undefined || lastEl === undefined) return;
    if (event.shiftKey && document.activeElement === firstEl) {
      event.preventDefault();
      lastEl.focus();
    } else if (!event.shiftKey && document.activeElement === lastEl) {
      event.preventDefault();
      firstEl.focus();
    }
  };

  return (
    <div className="scrim open" onKeyDown={onKeyDown}>
      <div
        className={className === undefined ? 'dialog' : `dialog ${className}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={describedBy}
        ref={box}
        style={wide ? { width: 'min(720px, 100%)' } : undefined}
      >
        <h2 id={titleId}>{title}</h2>
        {children}
        <div className="dialog-foot">{foot}</div>
      </div>
    </div>
  );
}
