import { useCallback, useEffect, useState } from 'react';
import { NOTIFICATIONS_CHANGED, getUnreadCount } from '../../../api/notifications.api';

const INTERVAL_MS = 60_000;

/**
 * Avisos sin leer: se consulta al montar, cada 60 s mientras la pestaña está
 * visible, al volver a ella y cuando la campana o la página marcan avisos.
 * Sin WebSockets (decisión de la Fase 22).
 */
export function useUnreadCount() {
  const [count, setCount] = useState(null);

  const refresh = useCallback(() => {
    getUnreadCount()
      .then(setCount)
      .catch(() => {}); // sin red: se mantiene el último valor
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, INTERVAL_MS);
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener(NOTIFICATIONS_CHANGED, refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener(NOTIFICATIONS_CHANGED, refresh);
    };
  }, [refresh]);

  return { count, refresh };
}
