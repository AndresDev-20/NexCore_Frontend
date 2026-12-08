import { useEffect, useState } from 'react';
import { getContractLookups } from '../../../api/lookups.api';

/**
 * Listas de los formularios de Productos: proyectos (para vincular el
 * producto), categorías de ingreso y monedas activas (para los precios).
 * Vienen de /lookups/contracts; solo se piden si el usuario gestiona
 * productos (`enabled`). `lookups` queda en null si no se pudieron cargar.
 */
export function useProductLookups(enabled) {
  const [lookups, setLookups] = useState(null);

  useEffect(() => {
    if (!enabled) return undefined;
    let active = true;
    getContractLookups()
      .then((data) => active && setLookups(data))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [enabled]);

  return lookups;
}
