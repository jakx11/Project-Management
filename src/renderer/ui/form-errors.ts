import { useCallback, useEffect, useId, useState } from 'react';

// Errores de captura por campo, comunes a las pantallas de los dos módulos (constitución 10).

export const SAVE_FAILED = 'No se pudo guardar. Lo escrito sigue como borrador.';

/** Errores por campo: se limpian al corregir el campo, y el foco va al primero inválido tras un intento fallido. */
export function useFormErrors() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [focusTick, setFocusTick] = useState(0);
  // El contenedor del formulario se marca con `data-capture={scope}` y se busca en el documento al fallar.
  const scope = useId();

  useEffect(() => {
    if (focusTick === 0) return;
    const box = [...document.querySelectorAll('[data-capture]')].find(
      (el) => el.getAttribute('data-capture') === scope,
    );
    const bad = box?.querySelector<HTMLElement>('[aria-invalid="true"]');
    // Una calificación 1-5 es un grupo de botones: el foco va al primero.
    (bad?.getAttribute('role') === 'radiogroup' ? bad.querySelector<HTMLElement>('button') : bad)?.focus();
  }, [focusTick, scope]);

  /** Muestra los errores y lleva el foco al primero. */
  const fail = useCallback((next: Record<string, string>) => {
    setErrors(next);
    setFocusTick((t) => t + 1);
  }, []);
  const clear = useCallback(
    (key: string) =>
      setErrors((prev) =>
        key in prev ? Object.fromEntries(Object.entries(prev).filter(([k]) => k !== key)) : prev,
      ),
    [],
  );
  const clearAll = useCallback(() => setErrors({}), []);
  return { errors, fail, clear, clearAll, scope };
}
