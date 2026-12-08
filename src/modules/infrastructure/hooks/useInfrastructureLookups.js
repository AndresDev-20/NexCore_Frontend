import { useCallback, useEffect, useState } from 'react';
import { getInfrastructureLookups } from '../../../api/lookups.api';

/**
 * Listas de los formularios de Infraestructura (GET /lookups/infrastructure):
 * proveedores, clientes, proyectos, servidores, dominios y monedas.
 * `reload()` las vuelve a pedir (p. ej. después de crear un servidor).
 */
export function useInfrastructureLookups() {
  const [lookups, setLookups] = useState(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    getInfrastructureLookups()
      .then((data) => active && setLookups(data))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { lookups, ready: Boolean(lookups), reload };
}
