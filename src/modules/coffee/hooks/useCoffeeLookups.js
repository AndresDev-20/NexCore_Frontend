import { useCallback, useEffect, useState } from 'react';
import { getCoffeeLookups } from '../../../api/coffee.api';

/** Listas de los formularios de NexCoffe (GET /coffee/lookups); `reload()` las vuelve a pedir. */
export function useCoffeeLookups() {
  const [lookups, setLookups] = useState(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    getCoffeeLookups()
      .then((data) => active && setLookups(data))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { lookups, reload };
}
