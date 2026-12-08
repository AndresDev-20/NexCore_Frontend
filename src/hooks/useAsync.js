import { useCallback, useEffect, useState } from 'react';

/**
 * Carga datos de la API al montar el componente.
 *
 *   const { data, error, loading, reload, setData } = useAsync(getCompany);
 *
 * - `reload()` vuelve a pedir los datos (p. ej. botón "Reintentar").
 * - `setData()` reemplaza los datos sin pedirlos (p. ej. tras guardar).
 * - Si el componente se desmonta antes de la respuesta, se ignora.
 */
export function useAsync(loader) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    loader()
      .then((data) => {
        if (active) setState({ data, error: null, loading: false });
      })
      .catch((error) => {
        if (active) setState((prev) => ({ ...prev, error, loading: false }));
      });
    return () => {
      active = false;
    };
  }, [loader, attempt]);

  const reload = useCallback(() => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    setAttempt((value) => value + 1);
  }, []);

  const setData = useCallback((data) => setState({ data, error: null, loading: false }), []);

  return { ...state, reload, setData };
}
