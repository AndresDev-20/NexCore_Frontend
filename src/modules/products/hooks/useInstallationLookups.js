import { useEffect, useState } from 'react';
import { getContractLookups, getInfrastructureLookups } from '../../../api/lookups.api';
import { listProducts } from '../../../api/products.api';

/**
 * Listas del formulario de instalaciones (solo si el usuario gestiona
 * productos, `enabled`): productos activos, clientes (de /lookups/contracts)
 * y servidores (de /lookups/infrastructure). Si una lista no se puede cargar
 * (por permisos), queda vacía y ese campo no se ofrece.
 * → { products, clients, servers } o null mientras carga.
 */
export function useInstallationLookups(enabled) {
  const [lookups, setLookups] = useState(null);

  useEffect(() => {
    if (!enabled) return undefined;
    let active = true;
    Promise.all([
      listProducts({ limit: 100 }).then((r) => r.rows).catch(() => []),
      getContractLookups().then((d) => d.clients).catch(() => []),
      getInfrastructureLookups().then((d) => d.servers).catch(() => []),
    ]).then(([products, clients, servers]) => active && setLookups({ products, clients, servers }));
    return () => {
      active = false;
    };
  }, [enabled]);

  return lookups;
}
