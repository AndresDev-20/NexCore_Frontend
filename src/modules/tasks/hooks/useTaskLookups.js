import { useCallback, useEffect, useState } from 'react';
import { getTaskLookups } from '../../../api/lookups.api';

/**
 * Listas de los formularios de Tareas y Horas (GET /lookups/tasks): proyectos
 * visibles con su equipo, si el usuario registra horas de otros y su colaborador.
 */
export function useTaskLookups() {
  const [lookups, setLookups] = useState(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    getTaskLookups()
      .then((data) => active && setLookups(data))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { lookups, ready: Boolean(lookups), reload };
}
