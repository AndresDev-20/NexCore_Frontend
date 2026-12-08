import { useCallback, useEffect, useState } from 'react';
import { getFinanceLookups } from '../../../api/lookups.api';

/**
 * Listas de los formularios de Finanzas (GET /lookups/finance).
 * `reload()` las vuelve a pedir (p. ej. después de crear una cuenta).
 */
export function useFinanceLookups() {
  const [lookups, setLookups] = useState(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    getFinanceLookups()
      .then((data) => active && setLookups(data))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { lookups, ready: Boolean(lookups), reload };
}
