import { useEffect, useState } from 'react';
import { getCrmLookups } from '../../../api/lookups.api';
import { useAuth } from '../../../hooks/useAuth';

/**
 * Opciones de los formularios del CRM (GET /lookups/crm, basta `clients.read`):
 * monedas activas (la base primero) y usuarios activos (id y nombre). Así el
 * rol Comercial elige moneda y responsable sin permisos de Configuración ni
 * de Usuarios.
 */
export function useCrmOptions() {
  const { user: me } = useAuth();
  const fallbackCurrency = me.company?.baseCurrency ?? 'COP';
  const [lookups, setLookups] = useState(null);

  useEffect(() => {
    let active = true;
    getCrmLookups()
      .then((data) => active && setLookups(data))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return {
    baseCurrency: lookups?.baseCurrency ?? fallbackCurrency,
    currencies: lookups ? lookups.currencies.map((c) => c.code) : [fallbackCurrency],
    users: lookups?.users ?? [],
  };
}

/** Opciones de responsable: sin asignar, yo, el actual (si existe) y los usuarios activos. */
export function ownerOptions(me, users, current) {
  const options = [{ value: '', label: 'Sin asignar' }];
  const seen = new Set();
  const add = (id, label) => {
    if (!id || seen.has(id)) return;
    seen.add(id);
    options.push({ value: id, label });
  };
  add(me.id, `${me.fullName} (tú)`);
  if (current) add(current.id, current.fullName);
  users.forEach((user) => add(user.id, user.fullName));
  return options;
}
