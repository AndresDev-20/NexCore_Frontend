import { useEffect, useState } from 'react';
import { getDocumentLookups } from '../../../api/lookups.api';

/** Listas del formulario de documentos (GET /lookups/documents). */
export function useDocumentLookups() {
  const [lookups, setLookups] = useState(null);
  useEffect(() => {
    let active = true;
    getDocumentLookups()
      .then((data) => active && setLookups(data))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  return { lookups, ready: Boolean(lookups) };
}
