import { useEffect, useId, useState } from 'react';

// Ayuda flotante accesible (WCAG 1.4.13): sale al pasar el mouse y al enfocar con teclado, no desaparece mientras el
// puntero esté sobre el texto flotante y se descarta con Esc. El disparador es un botón con un ícono «i».

export function Tip({ label, text }: { label: string; text: string }) {
  const id = useId();
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const open = (hover || focus) && !dismissed;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDismissed(true);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <span
      className="tip"
      onMouseEnter={() => {
        setHover(true);
      }}
      onMouseLeave={() => {
        setHover(false);
        setDismissed(false);
      }}
    >
      <button
        type="button"
        className="tip-btn"
        aria-label={label}
        aria-describedby={open ? id : undefined}
        onFocus={() => {
          setFocus(true);
        }}
        onBlur={() => {
          setFocus(false);
          setDismissed(false);
        }}
      >
        <span aria-hidden="true">i</span>
      </button>
      {open ? (
        <span className="tip-pop" role="tooltip" id={id}>
          {text}
        </span>
      ) : null}
    </span>
  );
}
