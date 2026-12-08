import { useEffect, useState } from 'react';

/**
 * Devuelve `value` solo cuando deja de cambiar durante `delay` ms.
 * Útil para buscadores: no se consulta la API en cada tecla.
 */
export function useDebouncedValue(value, delay = 350) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
