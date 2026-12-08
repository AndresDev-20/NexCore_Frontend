import { useEffect, useState } from 'react';
import { listReports } from '../../api/reports.api';
import { useAuth } from '../../hooks/useAuth';

/**
 * Claves de los reportes que el usuario puede abrir (el catálogo del servidor),
 * pedidas una vez por usuario y sesión. Sirve para mostrar accesos a Reportes
 * desde otros módulos sin repetir aquí las reglas de permisos.
 */
const cache = new Map(); // userId → Promise<Set<key>>

export function useReportCatalog() {
  const { user, can } = useAuth();
  const allowed = can(['reports.read', 'reports.financial']);
  const [keys, setKeys] = useState(null);

  useEffect(() => {
    if (!allowed || !user?.id) return undefined;
    let active = true;
    if (!cache.has(user.id)) {
      cache.set(
        user.id,
        listReports()
          .then((reports) => new Set(reports.map((r) => r.key)))
          .catch((error) => {
            cache.delete(user.id); // se reintenta la próxima vez
            throw error;
          })
      );
    }
    cache
      .get(user.id)
      .then((set) => active && setKeys(set))
      .catch(() => active && setKeys(new Set()));
    return () => {
      active = false;
    };
  }, [allowed, user?.id]);

  return allowed ? keys : new Set();
}
