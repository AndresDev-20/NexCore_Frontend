import { useEffect, useState } from 'react';
import { getProjectLookups } from '../../../api/projects.api';
import { useAuth } from '../../../hooks/useAuth';

/**
 * Listas para formularios y filtros de Proyectos (GET /lookups/projects).
 * Solo se piden si el usuario puede crear o editar proyectos; si no, quedan
 * vacías (y la pantalla oculta los filtros que las necesitan).
 */
export function useProjectLookups() {
  const { can } = useAuth();
  const allowed = can(['projects.create', 'projects.update']);
  const [lookups, setLookups] = useState(null);

  useEffect(() => {
    if (!allowed) return;
    let active = true;
    getProjectLookups()
      .then((data) => active && setLookups(data))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [allowed]);

  return {
    available: allowed && Boolean(lookups),
    baseCurrency: lookups?.baseCurrency,
    currencies: lookups?.currencies.map((c) => c.code) ?? [],
    employees: lookups?.employees ?? [],
    clients: lookups?.clients ?? [],
    wonOpportunities: lookups?.wonOpportunities ?? [],
  };
}
