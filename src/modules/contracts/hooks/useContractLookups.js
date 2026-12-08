import { useCallback, useEffect, useState } from 'react';
import { getContractLookups } from '../../../api/lookups.api';

/**
 * Listas de los formularios de Contratos (GET /lookups/contracts):
 * clientes, proyectos, responsables, categorías de ingreso y monedas.
 * `reload()` las vuelve a pedir (p. ej. después de crear un contrato).
 */
export function useContractLookups() {
  const [lookups, setLookups] = useState(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    getContractLookups()
      .then((data) => active && setLookups(data))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { lookups, ready: Boolean(lookups), reload };
}
